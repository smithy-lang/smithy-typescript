/*
 * Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
 * SPDX-License-Identifier: Apache-2.0
 */
package software.amazon.smithy.typescript.codegen;

import static java.lang.String.format;

import java.io.UnsupportedEncodingException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Paths;
import java.util.Base64;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;
import java.util.logging.Logger;
import java.util.stream.Collectors;
import software.amazon.smithy.codegen.core.CodegenException;
import software.amazon.smithy.codegen.core.Symbol;
import software.amazon.smithy.codegen.core.SymbolProvider;
import software.amazon.smithy.model.Model;
import software.amazon.smithy.model.knowledge.EventStreamIndex;
import software.amazon.smithy.model.knowledge.EventStreamInfo;
import software.amazon.smithy.model.knowledge.HttpBinding;
import software.amazon.smithy.model.knowledge.HttpBinding.Location;
import software.amazon.smithy.model.knowledge.HttpBindingIndex;
import software.amazon.smithy.model.knowledge.OperationIndex;
import software.amazon.smithy.model.knowledge.TopDownIndex;
import software.amazon.smithy.model.node.ArrayNode;
import software.amazon.smithy.model.node.BooleanNode;
import software.amazon.smithy.model.node.Node;
import software.amazon.smithy.model.node.NodeVisitor;
import software.amazon.smithy.model.node.NullNode;
import software.amazon.smithy.model.node.NumberNode;
import software.amazon.smithy.model.node.ObjectNode;
import software.amazon.smithy.model.node.StringNode;
import software.amazon.smithy.model.shapes.CollectionShape;
import software.amazon.smithy.model.shapes.MemberShape;
import software.amazon.smithy.model.shapes.OperationShape;
import software.amazon.smithy.model.shapes.ServiceShape;
import software.amazon.smithy.model.shapes.Shape;
import software.amazon.smithy.model.shapes.ShapeId;
import software.amazon.smithy.model.shapes.StructureShape;
import software.amazon.smithy.model.traits.ErrorTrait;
import software.amazon.smithy.model.traits.EventHeaderTrait;
import software.amazon.smithy.model.traits.HttpLabelTrait;
import software.amazon.smithy.model.traits.HttpPrefixHeadersTrait;
import software.amazon.smithy.model.traits.IdempotencyTokenTrait;
import software.amazon.smithy.model.traits.StreamingTrait;
import software.amazon.smithy.protocoltests.traits.AppliesTo;
import software.amazon.smithy.protocoltests.traits.HttpMalformedRequestTestCase;
import software.amazon.smithy.protocoltests.traits.HttpMalformedRequestTestsTrait;
import software.amazon.smithy.protocoltests.traits.HttpMalformedResponseDefinition;
import software.amazon.smithy.protocoltests.traits.HttpMessageTestCase;
import software.amazon.smithy.protocoltests.traits.HttpRequestTestCase;
import software.amazon.smithy.protocoltests.traits.HttpRequestTestsTrait;
import software.amazon.smithy.protocoltests.traits.HttpResponseTestCase;
import software.amazon.smithy.protocoltests.traits.HttpResponseTestsTrait;
import software.amazon.smithy.protocoltests.traits.eventstream.Event;
import software.amazon.smithy.protocoltests.traits.eventstream.EventHeaderValue;
import software.amazon.smithy.protocoltests.traits.eventstream.EventStreamTestCase;
import software.amazon.smithy.protocoltests.traits.eventstream.EventStreamTestsTrait;
import software.amazon.smithy.protocoltests.traits.eventstream.EventType;
import software.amazon.smithy.typescript.codegen.integration.ProtocolGenerator;
import software.amazon.smithy.typescript.codegen.integration.ProtocolGenerator.GenerationContext;
import software.amazon.smithy.typescript.codegen.knowledge.ServiceClosure;
import software.amazon.smithy.typescript.codegen.util.PropertyAccessor;
import software.amazon.smithy.utils.IoUtils;
import software.amazon.smithy.utils.MapUtils;
import software.amazon.smithy.utils.Pair;
import software.amazon.smithy.utils.SmithyInternalApi;

/**
 * Generates HTTP protocol test cases to be run using Vitest.
 *
 * <p>Protocol tests are defined for HTTP protocols using the
 * {@code smithy.test#httpRequestTests}, {@code smithy.test#httpResponseTests}
 * and {@code smithy.test#httpMalformedRequestTests} traits. When found on
 * operations or errors attached to operations, a protocol test case will be
 * generated that asserts that the protocol serialization and deserialization
 * code creates the correct HTTP requests and responses for a specific set of
 * parameters.
 *
 * TODO: try/catch and if/else are still cumbersome with TypeScriptWriter.
 */
@SmithyInternalApi
public final class HttpProtocolTestGenerator implements Runnable {

    private static final Logger LOGGER = Logger.getLogger(HttpProtocolTestGenerator.class.getName());
    private static final String TEST_CASE_FILE_TEMPLATE = "test/functional/%s.spec.ts";
    private static final String SERDE_BENCHMARK_TAG = "serde-benchmark";
    private static final String WARMUP_ITERATIONS = "10_000";
    private static final String BENCHMARK_ITERATIONS = "10_000";
    private static final String BENCHMARK_TIMEOUT = "60_000";

    private final TypeScriptSettings settings;
    private final Model model;
    private final ShapeId protocol;
    private final ServiceShape service;
    private final SymbolProvider symbolProvider;
    private final Symbol serviceSymbol;
    private final Set<String> additionalStubs = new TreeSet<>();
    private final ProtocolGenerator protocolGenerator;
    private final TestFilter testFilter;
    private final MalformedRequestTestFilter malformedRequestTestFilter;
    private final EventStreamTestFilter eventStreamTestFilter;
    private final GenerationContext context;
    private final ServiceClosure closure;

    private TypeScriptWriter writer;
    private boolean eventStreamStubWritten = false;

    public HttpProtocolTestGenerator(
        GenerationContext context,
        ProtocolGenerator protocolGenerator,
        TestFilter testFilter,
        MalformedRequestTestFilter malformedRequestTestFilter
    ) {
        this(context, protocolGenerator, testFilter, malformedRequestTestFilter, (s, o, t, settings) -> false);
    }

    public HttpProtocolTestGenerator(
        GenerationContext context,
        ProtocolGenerator protocolGenerator,
        TestFilter testFilter,
        MalformedRequestTestFilter malformedRequestTestFilter,
        EventStreamTestFilter eventStreamTestFilter
    ) {
        this.eventStreamTestFilter = eventStreamTestFilter;
        this.settings = context.getSettings();
        this.model = context.getModel();
        this.protocol = protocolGenerator.getProtocol();
        this.service = settings.getService(model);
        this.symbolProvider = context.getSymbolProvider();
        this.protocolGenerator = protocolGenerator;
        serviceSymbol = symbolProvider.toSymbol(service).toBuilder().putProperty("typeOnly", false).build();
        this.testFilter = testFilter;
        this.malformedRequestTestFilter = malformedRequestTestFilter;
        this.context = context;
        this.closure = ServiceClosure.of(model, settings.getService(model));
    }

    @Override
    public void run() {
        OperationIndex operationIndex = OperationIndex.of(model);
        TopDownIndex topDownIndex = TopDownIndex.of(model);

        boolean hasSerdeBenchmarks = closure.getOperationShapes()
            .stream()
            .anyMatch(o -> {
                if (o.hasTag("server-only")) {
                    return false;
                }
                return o.getTrait(HttpRequestTestsTrait.class)
                    .map(
                        r -> r.getTestCases()
                            .stream()
                            .anyMatch(c -> c.hasTag(SERDE_BENCHMARK_TAG))
                    )
                    .orElse(false)
                    || o.getTrait(HttpRequestTestsTrait.class)
                        .map(r -> r.getTestCases().stream().anyMatch(c -> c.hasTag(SERDE_BENCHMARK_TAG)))
                        .orElse(false);
            });
        if (hasSerdeBenchmarks) {
            initializeWriterIfNeeded();
            writer.write(
                """
                const WARMUP_ITERATIONS = $L;
                const BENCHMARK_ITERATIONS = $L;
                const BENCHMARK_TIMEOUT = $L;

                /**
                 * Test name to benchmark data.
                 */
                const benchmarks = {} as Record<
                  string,
                  {
                    n: string;
                    p50: string;
                    p90: string;
                    p95: string;
                    p99: string;
                    mean: string;
                    stdDev: string;
                  }
                >;

                function logBenchmarks() {
                  console.table(benchmarks);
                }

                function logBenchmark(name: string, timings: number[]) {
                  const n = timings.length;
                  const p50 = timings[(n - 1) * 0.50 | 0] | 0;
                  const p90 = timings[(n - 1) * 0.90 | 0] | 0;
                  const p95 = timings[(n - 1) * 0.95 | 0] | 0;
                  const p99 = timings[(n - 1) * 0.99 | 0] | 0;
                  const mean = timings.reduce((a, b) => a + b, 0) / timings.length | 0;
                  const stdDev = Math.sqrt(timings.reduce((a, b) => a + (b - mean) ** 2, 0) / timings.length) | 0;

                  const fmt = (n: number) => String(n.toLocaleString()).padStart(10, ' ');
                  benchmarks[name] = {
                    n: fmt(n),
                    p50: fmt(p50),
                    p90: fmt(p90),
                    p95: fmt(p95),
                    p99: fmt(p99),
                    mean: fmt(mean),
                    stdDev: fmt(stdDev),
                  };
                  return {
                    name, p95, n, timings
                  };
                }

                function vizBenchmark({ name, p95, n, timings }: { name: string, p95: number, n: number, timings: number[] }) {
                  const decile = p95 / 10;
                  let d = 1;
                  const centIndex = (n / 100) | 0;
                  let line = "";

                  console.info(name);
                  console.info("=".repeat(31), "Distribution Viz", "=".repeat(31));
                  for (let i = 0; i < n; i += centIndex) {
                    const t = timings[i];
                    if (t < decile * d) {
                      line += ".";
                    } else {
                      line += ` <= $${(decile * d) | 0}`;
                      console.info(line);
                      d += 1;
                      line = ".";
                    }
                  }
                  console.info(line + ` > $${(decile * (d - 1)) | 0}`);
                  console.info("=".repeat(80));
                }
                """,
                WARMUP_ITERATIONS,
                BENCHMARK_ITERATIONS,
                BENCHMARK_TIMEOUT
            );
        }

        // Use a TreeSet to have a fixed ordering of tests.
        for (OperationShape operation : new TreeSet<>(topDownIndex.getContainedOperations(service))) {
            if (settings.generateClient()) {
                generateClientOperationTests(operation, operationIndex);
                generateClientEventStreamTests(operation);
            }
            if (settings.generateServerSdk()) {
                generateServerOperationTests(operation, operationIndex);
            }
        }

        // Include any additional stubs required.
        for (String additionalStub : additionalStubs) {
            writer.write(IoUtils.readUtf8Resource(getClass(), additionalStub));
        }

        if (hasSerdeBenchmarks) {
            writer.addImport("afterAll", null, TypeScriptDependency.VITEST);
            writer.write("""
                         afterAll(() => {
                           logBenchmarks();
                         });
                         """);
        }
    }

    private void generateClientOperationTests(OperationShape operation, OperationIndex operationIndex) {
        if (!operation.hasTag("server-only")) {
            // 1. Generate test cases for each request.
            operation
                .getTrait(HttpRequestTestsTrait.class)
                .ifPresent(trait -> {
                    for (HttpRequestTestCase testCase : trait.getTestCasesFor(AppliesTo.CLIENT)) {
                        onlyIfProtocolMatches(testCase, () -> {
                            if (testCase.hasTag(SERDE_BENCHMARK_TAG)) {
                                generateClientRequestBenchmark(operation, testCase);
                            } else {
                                generateClientRequestTest(operation, testCase);
                            }
                        });
                    }
                });
            // 2. Generate test cases for each response.
            operation
                .getTrait(HttpResponseTestsTrait.class)
                .ifPresent(trait -> {
                    for (HttpResponseTestCase testCase : trait.getTestCasesFor(AppliesTo.CLIENT)) {
                        onlyIfProtocolMatches(testCase, () -> {
                            if (testCase.hasTag(SERDE_BENCHMARK_TAG)) {
                                generateResponseBenchmark(operation, testCase);
                            } else {
                                generateResponseTest(operation, testCase);
                            }
                        });
                    }
                });
            // 3. Generate test cases for each error on each operation.
            for (StructureShape error : operationIndex.getErrors(operation, service)) {
                if (!error.hasTag("server-only")) {
                    error
                        .getTrait(HttpResponseTestsTrait.class)
                        .ifPresent(trait -> {
                            for (HttpResponseTestCase testCase : trait.getTestCasesFor(AppliesTo.CLIENT)) {
                                onlyIfProtocolMatches(
                                    testCase,
                                    () -> generateErrorResponseTest(operation, error, testCase)
                                );
                            }
                        });
                }
            }
        }
    }

    private void generateServerOperationTests(OperationShape operation, OperationIndex operationIndex) {
        if (!operation.hasTag("client-only")) {
            // 1. Generate test cases for each request.
            operation
                .getTrait(HttpRequestTestsTrait.class)
                .ifPresent(trait -> {
                    for (HttpRequestTestCase testCase : trait.getTestCasesFor(AppliesTo.SERVER)) {
                        onlyIfProtocolMatches(testCase, () -> generateServerRequestTest(operation, testCase));
                    }
                });
            // 2. Generate test cases for each response.
            operation
                .getTrait(HttpResponseTestsTrait.class)
                .ifPresent(trait -> {
                    for (HttpResponseTestCase testCase : trait.getTestCasesFor(AppliesTo.SERVER)) {
                        onlyIfProtocolMatches(testCase, () -> generateServerResponseTest(operation, testCase));
                    }
                });
            // 3. Generate malformed request test cases
            operation
                .getTrait(HttpMalformedRequestTestsTrait.class)
                .ifPresent(trait -> {
                    for (HttpMalformedRequestTestCase testCase : trait.getTestCases()) {
                        onlyIfProtocolMatches(testCase, () -> generateMalformedRequestTest(operation, testCase));
                    }
                });
            // 3. Generate test cases for each error on each operation.
            for (StructureShape error : operationIndex.getErrors(operation, service)) {
                if (!error.hasTag("client-only")) {
                    error
                        .getTrait(HttpResponseTestsTrait.class)
                        .ifPresent(trait -> {
                            for (HttpResponseTestCase testCase : trait.getTestCasesFor(AppliesTo.SERVER)) {
                                onlyIfProtocolMatches(
                                    testCase,
                                    () -> generateServerErrorResponseTest(operation, error, testCase)
                                );
                            }
                        });
                }
            }
        }
    }

    // Only generate test cases when its protocol matches the target protocol.
    private <T extends HttpMessageTestCase> void onlyIfProtocolMatches(T testCase, Runnable runnable) {
        if (testCase.getProtocol().equals(protocol)) {
            LOGGER.fine(() -> format("Generating protocol test case for %s.%s", service.getId(), testCase.getId()));
            initializeWriterIfNeeded();
            runnable.run();
        }
    }

    // Only generate test cases when its protocol matches the target protocol.
    private void onlyIfProtocolMatches(HttpMalformedRequestTestCase testCase, Runnable runnable) {
        if (testCase.getProtocol().equals(protocol)) {
            LOGGER.fine(
                () -> format(
                    "Generating malformed request test case for %s.%s",
                    service.getId(),
                    testCase.getId()
                )
            );
            initializeWriterIfNeeded();
            runnable.run();
        }
    }

    private void initializeWriterIfNeeded() {
        if (writer == null) {
            context.getWriterDelegator().useFileWriter(createTestCaseFilename(), writer -> this.writer = writer);
            writer.addDependency(TypeScriptDependency.SMITHY_TYPES);
            writer.addDependency(TypeScriptDependency.SMITHY_CORE);
            // Add the template to each generated test.
            writer.write(IoUtils.readUtf8Resource(getClass(), "protocol-test-stub.ts"));
            writer.addImport("test", "it", TypeScriptDependency.VITEST);
            writer.addImport("expect", null, TypeScriptDependency.VITEST);
        }
    }

    private String createTestCaseFilename() {
        String baseName = protocol.getName().toLowerCase(Locale.US).replace("-", "_").replace(".", "_");
        return TEST_CASE_FILE_TEMPLATE.replace("%s", baseName);
    }

    private void generateClientEventStreamTests(OperationShape operation) {
        if (operation.hasTag("server-only")) {
            return;
        }
        operation
            .getTrait(EventStreamTestsTrait.class)
            .ifPresent(trait -> {
                for (EventStreamTestCase testCase : trait.getTestCasesFor(AppliesTo.CLIENT)) {
                    if (testCase.getProtocol().equals(protocol)) {
                        LOGGER.fine(
                            () -> format(
                                "Generating event stream test case for %s.%s",
                                service.getId(),
                                testCase.getId()
                            )
                        );
                        initializeWriterIfNeeded();
                        writeEventStreamStubIfNeeded();
                        generateClientEventStreamTest(operation, testCase);
                    }
                }
            });
    }

    private void writeEventStreamStubIfNeeded() {
        if (!eventStreamStubWritten) {
            eventStreamStubWritten = true;
            writer.writeWithNoFormatting(IoUtils.readUtf8Resource(getClass(), "event-stream-protocol-test-stub.ts"));
        }
    }

    private void generateClientEventStreamTest(OperationShape operation, EventStreamTestCase testCase) {
        Symbol operationSymbol = symbolProvider.toSymbol(operation);
        EventStreamIndex eventStreamIndex = EventStreamIndex.of(model);
        Optional<EventStreamInfo> inputInfo = eventStreamIndex.getInputInfo(operation);
        Optional<EventStreamInfo> outputInfo = eventStreamIndex.getOutputInfo(operation);

        List<Event> requestEvents = testCase
            .getEvents()
            .stream()
            .filter(event -> event.getType() == EventType.REQUEST)
            .collect(Collectors.toList());
        List<Event> responseEvents = testCase
            .getEvents()
            .stream()
            .filter(event -> event.getType() == EventType.RESPONSE)
            .collect(Collectors.toList());
        List<Event> sentEvents = requestEvents
            .stream()
            .filter(event -> event.getParams().isPresent())
            .collect(Collectors.toList());
        List<Event> receivedEvents = responseEvents
            .stream()
            .filter(event -> event.getParams().isPresent() && "event".equals(messageType(event)))
            .collect(Collectors.toList());
        Optional<Event> exceptionEvent = responseEvents
            .stream()
            .filter(event -> event.getParams().isPresent() && "exception".equals(messageType(event)))
            .findFirst();

        ObjectNode initialResponse = testCase.getInitialResponse().orElse(Node.objectNode());
        int statusCode = initialResponse
            .getNumberMember("code")
            .map(n -> n.getValue().intValue())
            .orElse(200);
        Map<String, String> responseHeaders = new java.util.TreeMap<>();
        initialResponse
            .getObjectMember("headers")
            .ifPresent(
                headers -> headers
                    .getMembers()
                    .forEach(
                        (key, value) -> responseHeaders.put(
                            key.getValue().toLowerCase(Locale.US),
                            value.expectStringNode().getValue()
                        )
                    )
            );

        testCase.getDocumentation().ifPresent(writer::writeDocs);
        String itFunction = eventStreamTestFilter.skip(service, operation, testCase, settings) ? "it.skip" : "it";
        writer.openBlock("$L($S, async () => {", "});\n", itFunction, testCase.getId() + ":EventStream", () -> {
            writer.openBlock("const handler = new EventStreamTestHandler({", "});", () -> {
                writer.write("statusCode: $L,", statusCode);
                writer.write("headers: $L,", Node.printJson(ObjectNode.fromStringMap(responseHeaders)));
                initialResponse
                    .getStringMember("body")
                    .ifPresent(
                        body -> writer.write(
                            "body: $S,",
                            base64Body(body.getValue(), initialResponse.getStringMemberOrDefault("bodyMediaType", ""))
                        )
                    );
                if (!responseEvents.isEmpty()) {
                    writer.openBlock("messages: [", "],", () -> {
                        for (Event event : responseEvents) {
                            writeEventMessageSpec(event);
                        }
                    });
                }
                writer.write("decodeRequestEvents: $L,", !requestEvents.isEmpty());
            });
            writer.write("const client = new $T({ ...clientParams, requestHandler: handler });", serviceSymbol);

            // Request input.
            Shape inputShape = operation
                .getInput()
                .map(model::expectShape)
                .orElse(null);
            if (inputShape != null && !testCase.getInitialRequestParams().orElse(Node.objectNode()).isEmpty()) {
                writer
                    .write("const initialRequestParams: any = [")
                    .indent()
                    .call(
                        () -> testCase.getInitialRequestParams().get().accept(new CommandInputNodeVisitor(inputShape))
                    )
                    .dedent()
                    .write("][0];");
            } else {
                writer.write("const initialRequestParams: any = {};");
            }
            if (inputInfo.isPresent()) {
                Shape inputEventUnion = inputInfo.get().getEventStreamTarget();
                writer.openBlock("const requestEvents: any[] = [", "];", () -> {
                    for (Event event : sentEvents) {
                        writer.call(() -> event.getParams().get().accept(new CommandInputNodeVisitor(inputEventUnion)));
                    }
                });
                writer.write(
                    "const command = new $T({ ...initialRequestParams, "
                        + "$L: (async function* () { yield* requestEvents; })() });",
                    operationSymbol,
                    inputInfo.get().getEventStreamMember().getMemberName()
                );
            } else {
                writer.write("const command = new $T(initialRequestParams);", operationSymbol);
            }

            // Send and consume.
            writer.write("let output: any;");
            writer.write("let thrown: any;");
            writer.write("const received: any[] = [];");
            writer.openBlock("try {", "}", () -> {
                writer.write("output = await client.send(command);");
                outputInfo.ifPresent(
                    info -> writer.write(
                        "for await (const event of output.$L) { received.push(event); }",
                        info.getEventStreamMember().getMemberName()
                    )
                );
            });
            writer.openBlock(" catch (err) {", "}", () -> writer.write("thrown = err;"));

            // Assertions.
            if (testCase.getExpectation().isFailure()) {
                writer.write("expect(thrown, \"the operation should have failed\").toBeDefined();");
                testCase
                    .getExpectation()
                    .getFailure()
                    .flatMap(failure -> failure.getErrorId())
                    .ifPresent(errorId -> {
                        writer.write("expect(thrown.name).toBe($S);", errorId.getName());
                        exceptionEvent.ifPresent(event -> {
                            ObjectNode errorParams = event.getParams()
                                .get()
                                .getMembers()
                                .values()
                                .iterator()
                                .next()
                                .expectObjectNode();
                            Shape errorShape = model.expectShape(errorId);
                            writer
                                .write("const expectedError: any = [")
                                .indent()
                                .call(() -> errorParams.accept(new CommandOutputNodeVisitor(errorShape)))
                                .dedent()
                                .write("][0];");
                            writer.write(
                                "Object.keys(expectedError).forEach((key) => "
                                    + "expect(thrown[key]).toEqual(expectedError[key]));"
                            );
                        });
                    });
            } else {
                writer.write("if (thrown) { throw thrown; }");
            }

            if (outputInfo.isPresent()) {
                Shape outputEventUnion = outputInfo.get().getEventStreamTarget();
                writer.openBlock("const expectedEvents: any[] = [", "];", () -> {
                    for (Event event : receivedEvents) {
                        writer.call(
                            () -> event.getParams().get().accept(new CommandOutputNodeVisitor(outputEventUnion))
                        );
                    }
                });
                if (testCase.getExpectation().isFailure()) {
                    // A failure case's events can describe the malformed message, which the client must not yield.
                    writer.write("expect(received).toEqual(expectedEvents.slice(0, received.length));");
                } else {
                    writer.write("expect(received).toEqual(expectedEvents);");
                }
            }

            testCase
                .getInitialResponseParams()
                .filter(params -> !params.isEmpty())
                .ifPresent(params -> {
                    Shape outputShape = model.expectShape(operation.getOutputShape());
                    writer.write("expect(output).toBeDefined();");
                    writer
                        .write("const expectedInitialResponse: any = [")
                        .indent()
                        .call(() -> params.accept(new CommandOutputNodeVisitor(outputShape)))
                        .dedent()
                        .write("][0];");
                    writer.write(
                        "Object.keys(expectedInitialResponse).forEach((key) => "
                            + "expect(output[key]).toEqual(expectedInitialResponse[key]));"
                    );
                });

            if (!requestEvents.isEmpty() || testCase.getInitialRequest().isPresent()) {
                ObjectNode initialRequest = testCase.getInitialRequest().orElse(Node.objectNode());
                ObjectNode.Builder expectedRequest = Node.objectNodeBuilder();
                for (String key : List.of("method", "uri", "headers", "forbidHeaders", "requireHeaders")) {
                    initialRequest.getMember(key).ifPresent(value -> expectedRequest.withMember(key, value));
                }
                writer.write("assertInitialHttpRequest(handler.request, $L);", Node.printJson(expectedRequest.build()));
            }
            if (!requestEvents.isEmpty()) {
                writer.openBlock("assertEventStreamMessages(handler.requestMessages, [", "]);", () -> {
                    for (Event event : requestEvents) {
                        writeEventMessageSpec(event);
                    }
                });
            }
        });
    }

    private static String messageType(Event event) {
        EventHeaderValue<?> value = event.getHeaders().get(":message-type");
        return value == null ? "event" : value.asString();
    }

    private void writeEventMessageSpec(Event event) {
        writer.openBlock("{", "},", () -> {
            writer.openBlock("headers: {", "},", () -> {
                event.getHeaders().forEach((name, header) -> writer.write("$S: $L,", name, headerSpec(header)));
            });
            event.getBody()
                .ifPresent(
                    body -> writer.write("body: $S,", base64Body(body, event.getBodyMediaType().orElse("")))
                );
            event.getBodyMediaType().ifPresent(mediaType -> writer.write("bodyMediaType: $S,", mediaType));
            event.getBytes().ifPresent(bytes -> writer.write("bytes: $S,", Base64.getEncoder().encodeToString(bytes)));
            if (!event.getForbidHeaders().isEmpty()) {
                writer.write("forbidHeaders: $L,", Node.printJson(Node.fromStrings(event.getForbidHeaders())));
            }
            if (!event.getRequireHeaders().isEmpty()) {
                writer.write("requireHeaders: $L,", Node.printJson(Node.fromStrings(event.getRequireHeaders())));
            }
        });
    }

    private static String base64Body(String body, String mediaType) {
        byte[] bytes = "application/cbor".equals(mediaType)
            ? Base64.getDecoder().decode(body)
            : body.getBytes(StandardCharsets.UTF_8);
        return Base64.getEncoder().encodeToString(bytes);
    }

    private static String headerSpec(EventHeaderValue<?> header) {
        return switch (header.getType()) {
            case BOOLEAN -> format("{ type: \"boolean\", value: %s }", header.asBoolean());
            case BYTE -> format("{ type: \"byte\", value: %d }", header.asByte());
            case SHORT -> format("{ type: \"short\", value: %d }", header.asShort());
            case INTEGER -> format("{ type: \"integer\", value: %d }", header.asInteger());
            case LONG -> format("{ type: \"long\", value: %d }", header.asLong());
            case BLOB -> format(
                "{ type: \"binary\", value: \"%s\" }",
                Base64.getEncoder().encodeToString(header.asBlob())
            );
            case STRING -> format("{ type: \"string\", value: %s }", Node.printJson(Node.from(header.asString())));
            case TIMESTAMP -> format("{ type: \"timestamp\", value: %d }", header.asTimestamp().toEpochMilli());
        };
    }

    private void generateClientRequestTest(OperationShape operation, HttpRequestTestCase testCase) {
        Symbol operationSymbol = symbolProvider.toSymbol(operation);

        String testName = testCase.getId() + ":Request";
        testCase.getDocumentation().ifPresent(writer::writeDocs);
        openTestBlock(operation, testCase, testName, () -> {
            // Create a client with a custom request handler that intercepts requests.
            writer.openBlock("const client = new $T({", "});\n", serviceSymbol, () -> {
                writer.write("...clientParams,");
                testCase
                    .getHost()
                    .ifPresent(host -> {
                        writer.write("endpoint: \"https://$L\",", host);
                    });
                writer.write("requestHandler: new RequestSerializationTestHandler(),");
            });

            // Run the parameters through a visitor to adjust for TS specific inputs.
            ObjectNode params = testCase.getParams();
            Optional<ShapeId> inputOptional = operation.getInput();
            if (inputOptional.isPresent()) {
                StructureShape inputShape = model.expectShape(inputOptional.get(), StructureShape.class);
                writer
                    .write("const command = new $T(", operationSymbol)
                    .indent()
                    .call(() -> params.accept(new CommandInputNodeVisitor(inputShape)))
                    .dedent()
                    .write(");");
            } else {
                writer.write("const command = new $T({});", operationSymbol);
            }

            // Send the request and look for the expected exception to then perform assertions.
            writer
                .write(
                    """
                    try {
                      await client.send(command);
                      fail("Expected an EXPECTED_REQUEST_SERIALIZATION_ERROR to be thrown");
                      return;
                    } catch (err) {
                      if (!(err instanceof EXPECTED_REQUEST_SERIALIZATION_ERROR)) {
                        fail(err);
                        return;
                      }
                      const r = err.request;"""
                )
                .indent()
                .call(() -> writeHttpRequestAssertions(testCase))
                .dedent()
                .write("}");
        });
    }

    private void generateServerRequestTest(OperationShape operation, HttpRequestTestCase testCase) {
        Symbol operationSymbol = symbolProvider.toSymbol(operation);

        // Lowercase all the headers we're expecting as this is what we'll get.
        Map<String, String> headers = testCase
            .getHeaders()
            .entrySet()
            .stream()
            .map(entry -> new Pair<>(entry.getKey().toLowerCase(Locale.US), entry.getValue()))
            .collect(MapUtils.toUnmodifiableMap(Pair::getLeft, Pair::getRight));
        String queryParameters = Node.prettyPrintJson(buildQueryBag(testCase.getQueryParams()));
        String headerParameters = Node.prettyPrintJson(ObjectNode.fromStringMap(headers));
        String body = testCase.getBody().orElse(null);

        String testName = testCase.getId() + ":ServerRequest";
        testCase.getDocumentation().ifPresent(writer::writeDocs);
        openTestBlock(operation, testCase, testName, () -> {
            Symbol serviceSymbol = symbolProvider.toSymbol(service);
            Symbol handlerSymbol = serviceSymbol.expectProperty("handler", Symbol.class);

            // Create a mock function to set in place of the server operation function so we can capture
            // input and other information.
            writer.write("const testFunction = vi.fn();");
            writer.write("testFunction.mockReturnValue(Promise.resolve({}));");

            boolean usesDefaultValidation = !context.getSettings().isDisableDefaultValidation();
            setupStubService(operationSymbol, serviceSymbol, handlerSymbol, usesDefaultValidation);

            // Construct a new http request according to the test case definition.
            writer.openBlock("const request = new HttpRequest({", "});", () -> {
                writer.write("method: $S,", testCase.getMethod());
                writer.write("hostname: $S,", testCase.getHost().orElse("foo.example.com"));
                writer.write("path: $S,", testCase.getUri());
                writer.write("query: $L,", queryParameters);
                writer.write("headers: $L,", headerParameters);
                if (body != null) {
                    writer.write("body: Readable.from([$S]),", body);
                }
            });
            writer.write("await handler.handle(request, {});").write("");

            // Assert that the function has been called exactly once.
            writer.write("expect(testFunction.mock.calls.length).toBe(1);");

            // Capture the input. We need to cast this to any so we can index into it.
            writer.write("let r: any = testFunction.mock.calls[0][0];").write("");
            writeRequestParamAssertions(operation, testCase);
        });
    }

    private void generateMalformedRequestTest(OperationShape operation, HttpMalformedRequestTestCase testCase) {
        Symbol operationSymbol = symbolProvider.toSymbol(operation);

        Map<String, String> requestHeaders = testCase
            .getRequest()
            .getHeaders()
            .entrySet()
            .stream()
            .map(entry -> new Pair<>(entry.getKey().toLowerCase(Locale.US), entry.getValue()))
            .collect(MapUtils.toUnmodifiableMap(Pair::getLeft, Pair::getRight));
        String queryParameters = Node.prettyPrintJson(buildQueryBag(testCase.getRequest().getQueryParams()));
        String requestHeaderParameters = Node.prettyPrintJson(ObjectNode.fromStringMap(requestHeaders));
        String requestBody = testCase.getRequest().getBody().orElse(null);

        String testName = testCase.getId() + ":MalformedRequest";
        testCase.getDocumentation().ifPresent(writer::writeDocs);
        openTestBlock(operation, testCase, testName, () -> {
            Symbol serviceSymbol = symbolProvider.toSymbol(service);
            Symbol handlerSymbol = serviceSymbol.expectProperty("handler", Symbol.class);

            // Create a mock function to set in place of the server operation function so we can capture
            // input and other information.
            writer.write("const testFunction = vi.fn();");
            writer.openBlock("testFunction.mockImplementation(() => {", "});", () -> {
                writer.write("throw new Error($S);", "This request should have been rejected.");
            });

            boolean usesDefaultValidation = !context.getSettings().isDisableDefaultValidation();
            setupStubService(operationSymbol, serviceSymbol, handlerSymbol, usesDefaultValidation);

            // Construct a new http request according to the test case definition.
            writer.openBlock("const request = new HttpRequest({", "});", () -> {
                writer.write("method: $S,", testCase.getRequest().getMethod());
                writer.write("hostname: $S,", testCase.getRequest().getHost().orElse("foo.example.com"));
                writer.write("path: $S,", testCase.getRequest().getUri());
                writer.write("query: $L,", queryParameters);
                writer.write("headers: $L,", requestHeaderParameters);
                if (requestBody != null) {
                    writer.write("body: Readable.from([$S]),", requestBody);
                }
            });
            writer.write("const r = await handler.handle(request, {});").write("");

            writer.write("expect(testFunction.mock.calls.length).toBe(0);");

            writeHttpResponseAssertions(testCase.getResponse());
        });
    }

    private void setupStubService(
        Symbol operationSymbol,
        Symbol serviceSymbol,
        Symbol handlerSymbol,
        boolean usesDefaultValidation
    ) {
        // We use a partial here so that we don't have to define the entire service, but still get the advantages
        // the type checker, including excess property checking. Later on we'll use `as` to cast this to the
        // full service so that we can actually use it.
        writer.openBlock("const testService: Partial<$T<{}>> = {", "};", serviceSymbol, () -> {
            writer.write("$L: testFunction as $T<{}>,", operationSymbol.getName(), operationSymbol);
        });

        String getHandlerName = "get" + handlerSymbol.getName();
        writer.addRelativeImport(
            getHandlerName,
            null,
            Paths.get(".", CodegenUtils.SOURCE_FOLDER, ServerSymbolVisitor.SERVER_FOLDER)
        );

        if (!usesDefaultValidation) {
            writer.addImport("ValidationFailure", "__ValidationFailure", TypeScriptDependency.SERVER_COMMON);

            // Cast the service as any so TS will ignore the fact that the type being passed in is incomplete.
            writer.openBlock(
                "const handler = $L(testService as $T<{}>, (ctx: {}, failures: __ValidationFailure[]) => {",
                "});",
                getHandlerName,
                serviceSymbol,
                () -> writer.write("if (failures) { throw failures; } return undefined;")
            );
        } else {
            writer.write("const handler = $L(testService as $T<{}>);", getHandlerName, serviceSymbol);
        }
    }

    private ObjectNode buildQueryBag(List<String> queryParams) {
        // The query params in the test definition is a list of strings that looks like
        // "Foo=Bar", so we need to split the keys from the values.
        Map<String, List<String>> query = queryParams
            .stream()
            .map(pair -> {
                String[] split = pair.split("=");
                String key;
                String value = "";
                try {
                    // The strings we're given are url encoded, so we need to decode them. In an actual implementation
                    // the request we're given will have already decoded these.
                    key = URLDecoder.decode(split[0], StandardCharsets.UTF_8.toString());
                    if (split.length > 1) {
                        value = URLDecoder.decode(split[1], StandardCharsets.UTF_8.toString());
                    }
                } catch (UnsupportedEncodingException e) {
                    throw new RuntimeException(e);
                }
                return Pair.of(key, value);
            })
            // Query lists/sets will just use the same key repeatedly, so here we collect all the values that
            // share a key.
            .collect(Collectors.groupingBy(Pair::getKey, Collectors.mapping(Pair::getValue, Collectors.toList())));

        ObjectNode.Builder nodeBuilder = ObjectNode.objectNodeBuilder();
        for (Map.Entry<String, List<String>> entry : query.entrySet()) {
            nodeBuilder.withMember(entry.getKey(), ArrayNode.fromStrings(entry.getValue()));
        }
        return nodeBuilder.build();
    }

    // Ensure that the serialized request matches the expected request.
    private void writeHttpRequestAssertions(HttpRequestTestCase testCase) {
        writer.write("expect(r.method).toBe($S);", testCase.getMethod());
        writer.write("expect(r.path).toBe($S);", testCase.getUri());

        writeHttpHeaderAssertions(testCase);
        writeHttpQueryAssertions(testCase);
        writeHttpHostAssertion(testCase);
        testCase
            .getBody()
            .ifPresent(body -> {
                writeHttpBodyAssertions(body, testCase.getBodyMediaType().orElse("UNKNOWN"), true);
            });
    }

    private void writeHttpResponseAssertions(HttpResponseTestCase testCase) {
        writer.write("expect(r.statusCode).toBe($L);", testCase.getCode());
        writeHttpHeaderAssertions(testCase);
        testCase
            .getBody()
            .ifPresent(body -> {
                writeHttpBodyAssertions(body, testCase.getBodyMediaType().orElse("UNKNOWN"), false);
            });
    }

    private void writeHttpResponseAssertions(HttpMalformedResponseDefinition responseDefinition) {
        writer.write("expect(r.statusCode).toBe($L);", responseDefinition.getCode());
        responseDefinition
            .getHeaders()
            .forEach((header, value) -> {
                header = header.toLowerCase();
                writer.write("expect(r.headers[$S]).toBe($S);", header, value);
            });
        writer.write("");
        responseDefinition
            .getBody()
            .ifPresent(body -> {
                // only one of messageRegex or contents can be present, as it's modeled as a union
                // so only one of these will execute in practice
                body
                    .getMessageRegex()
                    .ifPresent(regex -> {
                        writeHttpBodyMessageAssertion(regex, body.getMediaType());
                    });
                body
                    .getContents()
                    .ifPresent(contents -> {
                        writeHttpBodyAssertions(contents, body.getMediaType(), false);
                    });
            });
    }

    private void writeHttpQueryAssertions(HttpRequestTestCase testCase) {
        testCase
            .getRequireQueryParams()
            .forEach(
                requiredQueryParam -> writer.write(
                    """
                    expect(
                      r.query[$1S],
                      `Query key $1S should have been defined in $${JSON.stringify(r.query)}`
                    ).toBeDefined();""",
                    requiredQueryParam
                )
            );
        writer.write("");

        testCase
            .getForbidQueryParams()
            .forEach(
                forbidQueryParam -> writer.write(
                    """
                    expect(
                      r.query[$1S],
                      `Query key $1S should have been undefined in $${JSON.stringify(r.query)}`
                    ).toBeUndefined();""",
                    forbidQueryParam
                )
            );
        writer.write("");

        List<String> explicitQueryValues = testCase.getQueryParams();
        if (!explicitQueryValues.isEmpty()) {
            // Use buildQueryString like the fetch handler will.
            writer.addDependency(TypeScriptDependency.SMITHY_CORE);
            writer.addImportSubmodule(
                "buildQueryString",
                null,
                TypeScriptDependency.SMITHY_CORE,
                SmithyCoreSubmodules.PROTOCOLS
            );

            writer.write("const queryString = buildQueryString(r.query);");
            explicitQueryValues.forEach(
                explicitQueryValue -> writer.write("expect(queryString).toContain($S);", explicitQueryValue)
            );
        }
        writer.write("");
    }

    private void writeHttpHeaderAssertions(HttpMessageTestCase testCase) {
        testCase
            .getRequireHeaders()
            .forEach(requiredHeader -> {
                writer.write(
                    """
                    expect(
                      r.headers[$1S],
                      `Header key $1S should have been defined in $${JSON.stringify(r.headers)}`
                    ).toBeDefined();""",
                    requiredHeader.toLowerCase()
                );
            });
        writer.write("");

        testCase
            .getForbidHeaders()
            .forEach(
                forbidHeader -> writer.write(
                    """
                    expect(
                      r.headers[$1S],
                      `Header key $1S should have been undefined in $${JSON.stringify(r.headers)}`
                    ).toBeUndefined();""",
                    forbidHeader.toLowerCase()
                )
            );
        writer.write("");

        testCase
            .getHeaders()
            .forEach((header, value) -> {
                header = header.toLowerCase();
                writer.write("expect(r.headers[$S]).toBe($S);", header, value);
            });
        writer.write("");
    }

    private void writeHttpHostAssertion(HttpRequestTestCase testCase) {
        testCase
            .getResolvedHost()
            .ifPresent(resolvedHost -> {
                writer.write("expect(r.headers[\"host\"]).toBe($S);", resolvedHost);
                writer.write("");
            });
    }

    private void writeHttpBodyAssertions(String body, String mediaType, boolean isClientTest) {
        if (body.isEmpty()) {
            // If we expect an empty body, expect it to be falsy.
            // Or, for JSON an empty object represents an empty body.
            // mediaType is often UNKNOWN here.
            writer.write("expect(!r.body || r.body === `{}`).toBeTruthy();");
            return;
        }

        // Fast fail if we don't have a body.
        writer.write("expect(r.body, `Body was undefined.`).toBeDefined();");

        // Otherwise load a media type specific comparator and do a comparison.
        String comparatorInvoke = registerBodyComparatorStub(mediaType);

        // If this is a request case then we know we're generating a client test,
        // because a request case for servers would be comparing parsed objects. We
        // need to know which is which here to be able to grab the utf8Encoder from
        // the right place.
        if (!mediaType.equals("application/cbor")) {
            if (isClientTest) {
                writer.write("const utf8Encoder = client.config.utf8Encoder;");
            } else {
                writer.addImportSubmodule(
                    "toUtf8",
                    "__utf8Encoder",
                    TypeScriptDependency.SMITHY_CORE,
                    SmithyCoreSubmodules.SERDE
                );
                writer.write("const utf8Encoder = __utf8Encoder;");
            }
        }

        writer.write("const bodyString = $S;", body);
        writer.write("const unequalParts: any = $L;", comparatorInvoke);
        writer.write("expect(unequalParts).toBeUndefined();");
    }

    private void writeHttpBodyMessageAssertion(String messageRegex, String mediaType) {
        // Fast fail if we don't have a body.
        writer.write("expect(r.body, `Body was undefined`).toBeDefined();");

        // Otherwise load a media type specific matcher
        String comparatorInvoke = registerMessageRegexStub(mediaType);

        writer.writeInline("expect(").writeInline(comparatorInvoke, messageRegex).write(").toEqual(true);");
    }

    private String registerBodyComparatorStub(String mediaType) {
        // Load an additional stub to handle body comparisons for the
        // set of bodyMediaType values we know of.
        switch (mediaType) {
            case "application/x-www-form-urlencoded":
                additionalStubs.add("protocol-test-form-urlencoded-stub.ts");
                return "compareEquivalentFormUrlencodedBodies(bodyString, r.body.toString())";
            case "application/json":
                additionalStubs.add("protocol-test-json-stub.ts");
                return "compareEquivalentJsonBodies(bodyString, r.body.toString())";
            case "application/xml":
                writer.addDependency(TypeScriptDependency.XML_PARSER);
                writer.addDependency(TypeScriptDependency.HTML_ENTITIES);
                writer.addImport("XMLParser", null, TypeScriptDependency.XML_PARSER);
                writer.addImport("decodeHTML", null, TypeScriptDependency.HTML_ENTITIES);
                additionalStubs.add("protocol-test-xml-stub.ts");
                return "compareEquivalentXmlBodies(bodyString, r.body.toString())";
            case "application/octet-stream":
                writer.addTypeImport("Encoder", "__Encoder", TypeScriptDependency.SMITHY_TYPES);
                additionalStubs.add("protocol-test-octet-stream-stub.ts");
                return "compareEquivalentOctetStreamBodies(utf8Encoder, bodyString, r.body)";
            case "text/plain":
                additionalStubs.add("protocol-test-text-stub.ts");
                return "compareEquivalentTextBodies(bodyString, r.body)";
            case "application/cbor":
                writer.addImportSubmodule("cbor", null, TypeScriptDependency.SMITHY_CORE, SmithyCoreSubmodules.CBOR);
                additionalStubs.add("protocol-test-cbor-stub.ts");
                return "compareEquivalentCborBodies(bodyString, r.body)";
            default:
                LOGGER.warning(
                    "Unable to compare bodies with unknown media type `" +
                        mediaType +
                        "`, defaulting to direct comparison."
                );
                writer.addTypeImport("Encoder", "__Encoder", TypeScriptDependency.SMITHY_TYPES);
                additionalStubs.add("protocol-test-unknown-type-stub.ts");
                return "compareEquivalentUnknownTypeBodies(utf8Encoder, bodyString, r.body)";
        }
    }

    private String registerMessageRegexStub(String mediaType) {
        // Load an additional stub to handle body comparisons for the
        // set of bodyMediaType values we know of.
        switch (mediaType) {
            case "application/json":
                additionalStubs.add("malformed-request-test-regex-json-stub.ts");
                return "matchMessageInJsonBody(r.body.toString(), $S)";
            default:
                throw new IllegalArgumentException("Unsupported media type for message body regex check: " + mediaType);
        }
    }

    public void generateServerResponseTest(OperationShape operation, HttpResponseTestCase testCase) {
        Symbol serviceSymbol = symbolProvider.toSymbol(service);
        Symbol operationSymbol = symbolProvider.toSymbol(operation);
        testCase.getDocumentation().ifPresent(writer::writeDocs);
        String testName = testCase.getId() + ":ServerResponse";
        openTestBlock(operation, testCase, testName, () -> {
            Symbol outputType = operationSymbol.expectProperty("outputType", Symbol.class);
            writer.openBlock("class TestService implements Partial<$T<{}>> {", "}", serviceSymbol, () -> {
                writer.openBlock(
                    "$L(input: any, ctx: {}): Promise<$T> {",
                    "}",
                    operationSymbol.getName(),
                    outputType,
                    () -> {
                        Optional<ShapeId> outputOptional = operation.getOutput();
                        if (outputOptional.isPresent()) {
                            StructureShape outputShape =
                                model.expectShape(outputOptional.get(), StructureShape.class);
                            writer.writeInline("let response = ");
                            testCase.getParams().accept(new CommandInputNodeVisitor(outputShape, true));
                            writer.write("return Promise.resolve({ ...response, '$$metadata': {} });");
                        } else {
                            writer.write("return Promise.resolve({ '$$metadata': {} });");
                        }
                    }
                );
            });
            writeServerResponseTest(operation, testCase);
        });
    }

    private void generateResponseTest(OperationShape operation, HttpResponseTestCase testCase) {
        testCase.getDocumentation().ifPresent(writer::writeDocs);
        String testName = testCase.getId() + ":Response";
        openTestBlock(operation, testCase, testName, () -> {
            writeResponseTestSetup(operation, testCase, true);

            // Invoke the handler and look for the expected response to then perform assertions.
            writer.write("let r: any;");
            writer.write(
                """
                try {
                  r = await client.send(command);
                } catch (err) {
                  fail("Expected a valid response to be returned, got " + err);
                  return;
                }"""
            );
            writeResponseAssertions(operation, testCase);
        });
    }

    private void generateClientRequestBenchmark(OperationShape operation, HttpRequestTestCase testCase) {
        Symbol operationSymbol = symbolProvider.toSymbol(operation);

        String testName = testCase.getId() + ":SerdeBenchmark:Request";
        testCase.getDocumentation().ifPresent(writer::writeDocs);

        openTestBlock(operation, testCase, testName, () -> {
            writer.openBlock("const client = new $T({", "});\n", serviceSymbol, () -> {
                writer.write("...clientParams,");
                testCase
                    .getHost()
                    .ifPresent(host -> {
                        writer.write("endpoint: \"https://$L\",", host);
                    });
            });

            ObjectNode params = testCase.getParams();
            Optional<ShapeId> inputOptional = operation.getInput();
            if (inputOptional.isPresent()) {
                StructureShape inputShape = model.expectShape(inputOptional.get(), StructureShape.class);
                writer
                    .write("const command = new $T(", operationSymbol)
                    .indent()
                    .call(() -> params.accept(new CommandInputNodeVisitor(inputShape)))
                    .dedent()
                    .write(");");
            } else {
                writer.write("const command = new $T({});", operationSymbol);
            }

            writer
                .write(
                    """
                    if (!command.schema) {
                      return;
                    }
                    const protocol = client.config.protocol;
                    const [, namespace, _name, traits, input, output] = command.schema as any;
                    const $$schema = {namespace, name: _name, traits, input, output} as any;
                    const $$input = command.input as any;
                    const $$context = client.config as any;

                    const name = $S;
                    const timings = [] as number[];
                    const testStart = performance.now();
                    const numeric = (a: number, b: number) => a - b;
                    let i = 0;

                    while (++i) {
                      const preSerialize = performance.now();
                      await (protocol.serializeRequest as any)($$schema, $$input, $$context);
                      const postSerialize = performance.now();
                      if (i >= WARMUP_ITERATIONS) {
                        // allow warmup
                        timings.push(postSerialize * 1_000_000 - preSerialize * 1_000_000);
                      }

                      if (timings.length >= BENCHMARK_ITERATIONS) {
                        timings.length = BENCHMARK_ITERATIONS;
                        break;
                      } else if (testStart + 30_000 < preSerialize) {
                        break;
                      }
                    }

                    timings.sort(numeric);

                    vizBenchmark(logBenchmark(name, timings));
                    """,
                    testName
                );
        });
    }

    private void generateResponseBenchmark(OperationShape operation, HttpResponseTestCase testCase) {
        Symbol operationSymbol = symbolProvider.toSymbol(operation);
        testCase.getDocumentation().ifPresent(writer::writeDocs);

        String testName = testCase.getId() + ":SerdeBenchmark:Response";

        openTestBlock(operation, testCase, testName, () -> {
            Collection<MemberShape> httpLabelMembers = model.expectShape(operation.getInputShape())
                .getAllMembers()
                .values()
                .stream()
                .filter(m -> m.hasTrait(HttpLabelTrait.ID))
                .toList();

            writer.openCollapsibleBlock("const params: any = {", "};", !httpLabelMembers.isEmpty(), () -> {
                for (MemberShape httpLabelMember : httpLabelMembers) {
                    writer.write(
                        """
                        $L: "placeholder",""",
                        PropertyAccessor.inlineKey(httpLabelMember.getMemberName())
                    );
                }
            });
            writer.write("const command = new $T(params);\n", operationSymbol);

            // Lowercase all the headers we're expecting as this is what we'll get.
            Map<String, String> headers = testCase
                .getHeaders()
                .entrySet()
                .stream()
                .map(entry -> new Pair<>(entry.getKey().toLowerCase(Locale.US), entry.getValue()))
                .collect(MapUtils.toUnmodifiableMap(Pair::getLeft, Pair::getRight));
            String body = testCase.getBody().orElse(null);

            writer.openBlock("const client = new $T({", "});\n", serviceSymbol, () -> {
                writer.write("...clientParams,");
            });

            writer.write(
                """
                if (!command.schema) {
                  return;
                }
                const [, namespace, _name, traits, input, output] = command.schema as any;
                const $$schema = {namespace, name: _name, traits, input, output} as any;
                const $$context = client.config as any;
                const protocol = client.config.protocol as any;
                """
            );

            if (body != null) {
                writer.write("const bodyBuffer = Buffer.from($S);", body);
            }

            writer.write(
                """
                const name = $S;
                const timings = [] as number[];
                const numeric = (a: number, b: number) => a - b;
                let i = 0;

                const benchmarkStart = performance.now();
                """,
                testName
            );

            writer.openBlock("while (++i) {", "}", () -> {
                writer.openBlock("const $$httpResponse = new HttpResponse({", "});", () -> {
                    writer.write("statusCode: $L,", testCase.getCode());
                    if (headers.isEmpty()) {
                        writer.write("headers: {},");
                    } else {
                        writer.openBlock("headers: {", "},", () -> {
                            for (Map.Entry<String, String> entry : headers.entrySet()) {
                                writer.write("$S: $S,", entry.getKey(), entry.getValue());
                            }
                        });
                    }
                    if (body != null) {
                        writer.write("body: Readable.from(bodyBuffer),");
                    } else {
                        writer.write("body: undefined,");
                    }
                });
                writer.write(
                    """
                    const preDeserialize = performance.now();
                    await (protocol.deserializeResponse as any)($$schema, $$context, $$httpResponse);
                    const postDeserialize = performance.now();
                    if (i >= WARMUP_ITERATIONS) {
                      timings.push(postDeserialize * 1_000_000 - preDeserialize * 1_000_000);
                    }

                    if (timings.length >= BENCHMARK_ITERATIONS) {
                      timings.length = BENCHMARK_ITERATIONS;
                      break;
                    } else if (benchmarkStart + 30_000 < performance.now()) {
                      break;
                    }"""
                );
            });

            writer.write(
                """

                timings.sort(numeric);
                timings.length = Math.min(timings.length, BENCHMARK_ITERATIONS);

                vizBenchmark(logBenchmark(name, timings));
                """
            );
        });
    }

    private void generateServerErrorResponseTest(
        OperationShape operation,
        StructureShape error,
        HttpResponseTestCase testCase
    ) {
        Symbol serviceSymbol = symbolProvider.toSymbol(service);
        Symbol operationSymbol = symbolProvider.toSymbol(operation);
        Symbol outputType = operationSymbol.expectProperty("outputType", Symbol.class);
        Symbol errorSymbol = symbolProvider.toSymbol(error);
        ErrorTrait errorTrait = error.expectTrait(ErrorTrait.class);

        testCase.getDocumentation().ifPresent(writer::writeDocs);
        String testName = testCase.getId() + ":ServerErrorResponse";
        openTestBlock(operation, testCase, testName, () -> {
            // Generates a Partial implementation of the service type that only includes
            // the specific operation under test. Later we'll have to "cast" this with an "as",
            // but using the partial in the meantime will give us proper type checking on the
            // operation we want.
            writer.openBlock("class TestService implements Partial<$T<{}>> {", "}", serviceSymbol, () -> {
                writer.openBlock(
                    "$L(input: any, ctx: {}): Promise<$T> {",
                    "}",
                    operationSymbol.getName(),
                    outputType,
                    () -> {
                        // Write out an object according to what's defined in the test case.
                        writer.writeInline("const response = ");
                        testCase.getParams().accept(new CommandInputNodeVisitor(error, true));

                        // Add in the necessary wrapping information to make the error satisfy its interface.
                        // TODO: having proper constructors for these errors would be really nice so we don't
                        // have to do this.
                        writer.openBlock("const error: $T = {", "};", errorSymbol, () -> {
                            writer.write("...response,");
                            writer.write("name: $S,", error.getId().getName());
                            writer.write("$$fault: $S,", errorTrait.isClientError() ? "client" : "server");
                            writer.write("$$metadata: {},");
                        });
                        writer.write("throw error;");
                    }
                );
            });
            writeServerResponseTest(operation, testCase);
        });
    }

    private void writeServerResponseTest(OperationShape operation, HttpResponseTestCase testCase) {
        Symbol serviceSymbol = symbolProvider.toSymbol(service);
        Symbol operationSymbol = symbolProvider.toSymbol(operation);
        Symbol handlerSymbol = serviceSymbol.expectProperty("handler", Symbol.class);
        Symbol serializerSymbol = operationSymbol.expectProperty("serializerType", Symbol.class);
        Symbol serviceOperationsSymbol = serviceSymbol.expectProperty("operations", Symbol.class);
        writer.write("const service: any = new TestService()");

        // There's a lot of setup here, including creating our own mux, serializers list, and ultimately
        // our own service handler. This is largely in service of avoiding having to go through the
        // request deserializer
        writer.addImport("httpbinding", null, TypeScriptDependency.SERVER_COMMON);
        writer.openBlock(
            "const testMux = new httpbinding.HttpBindingMux<$S, keyof $T<{}>>([",
            "]);",
            service.getId().getName(),
            serviceSymbol,
            () -> {
                writer.openBlock(
                    "new httpbinding.UriSpec<$S, $S>('POST', [], [], {",
                    "}),",
                    service.getId().getName(),
                    operation.getId().getName(),
                    () -> {
                        writer.write("service: $S,", service.getId().getName());
                        writer.write("operation: $S,", operation.getId().getName());
                    }
                );
            }
        );

        // Extend the existing serializer and replace the deserialize with a noop so we don't have to
        // worry about trying to construct something that matches.
        writer.openBlock("class TestSerializer extends $T {", "}", serializerSymbol, () -> {
            writer.openBlock("deserialize = (output: any, context: any): Promise<any> => {", "};", () -> {
                writer.write("return Promise.resolve({});");
            });
        });

        // Since we aren't going through the deserializer, we don't have to put much in the fake request.
        // Just enough to get it through our test mux.
        writer.write("const request = new HttpRequest({method: 'POST', hostname: 'example.com'});");

        // Create a new serializer factory that always returns our test serializer.
        writer.addImport("ServiceException", "__ServiceException", TypeScriptDependency.SERVER_COMMON);
        writer.addImport("OperationSerializer", "__OperationSerializer", TypeScriptDependency.SERVER_COMMON);
        writer.openBlock(
            "const serFn: (op: $1T) => __OperationSerializer<$2T<{}>, $1T, __ServiceException> = (op) =>" +
                " { return new TestSerializer(); };",
            serviceOperationsSymbol,
            serviceSymbol
        );

        writer.addRelativeImport(
            "serializeFrameworkException",
            null,
            Paths.get(
                ".",
                CodegenUtils.SOURCE_FOLDER,
                ProtocolGenerator.PROTOCOLS_FOLDER,
                ProtocolGenerator.getSanitizedName(protocolGenerator.getName())
            )
        );
        writer.addImport("ValidationFailure", "__ValidationFailure", TypeScriptDependency.SERVER_COMMON);
        writer.write(
            "const handler = new $T(service, testMux, serFn, serializeFrameworkException, " +
                "(ctx: {}, f: __ValidationFailure[]) => { if (f) { throw f; } return undefined;});",
            handlerSymbol
        );
        writer.write("let r = await handler.handle(request, {})").write("");
        writeHttpResponseAssertions(testCase);
    }

    private void generateErrorResponseTest(
        OperationShape operation,
        StructureShape error,
        HttpResponseTestCase testCase
    ) {
        // Use a compound test_case name so we generate unique tests
        // for each error on each operation safely. This is useful in validating
        // that operation parsers are all correctly identifying errors and that
        // we can test for any operation specific values properly.
        String testName = testCase.getId() + ":Error:" + operation.getId().getName();
        testCase.getDocumentation().ifPresent(writer::writeDocs);
        openTestBlock(operation, testCase, testName, () -> {
            writeResponseTestSetup(operation, testCase, false);

            // Invoke the handler and look for the expected exception to then perform assertions.
            writer
                .write(
                    """
                    try {
                      await client.send(command);
                    } catch (err) {
                      if (err.name !== "$1L") {
                        console.log(err);
                        fail(`Expected a $1L to be thrown, got $${err.name} instead`);
                        return;
                      }
                      const r: any = err;""",
                    error.getId().getName()
                )
                .indent()
                .call(() -> writeResponseAssertions(error, testCase))
                .write("return;")
                .dedent()
                .write("}");
            writer.write("fail(\"Expected an exception to be thrown from response\");");
        });
    }

    private void writeResponseTestSetup(OperationShape operation, HttpResponseTestCase testCase, boolean isSuccess) {
        Symbol operationSymbol = symbolProvider.toSymbol(operation);

        // Lowercase all the headers we're expecting as this is what we'll get.
        Map<String, String> headers = testCase
            .getHeaders()
            .entrySet()
            .stream()
            .map(entry -> new Pair<>(entry.getKey().toLowerCase(Locale.US), entry.getValue()))
            .collect(MapUtils.toUnmodifiableMap(Pair::getLeft, Pair::getRight));
        String body = testCase.getBody().orElse(null);

        // Create a client with a custom request handler that intercepts requests.
        writer.openBlock("const client = new $T({", "});\n", serviceSymbol, () -> {
            writer.write("...clientParams,");
            writer.openBlock("requestHandler: new ResponseDeserializationTestHandler(", "),", () -> {
                writer.write("$L,", isSuccess);
                writer.write("$L,", testCase.getCode());
                if (headers.isEmpty()) {
                    writer.write("undefined,");
                } else {
                    writer.openBlock("{", "},", () -> {
                        for (Map.Entry<String, String> entry : headers.entrySet()) {
                            String key = entry.getKey().toLowerCase(Locale.US);
                            String value = entry.getValue();
                            writer.write("$L: $S,", PropertyAccessor.inlineKey(key), value);
                        }
                    });
                }
                if (body != null) {
                    writer.write("$S,", body);
                }
                writer.unwrite(",\n").write("");
            });
        });

        Collection<MemberShape> httpLabelMembers = model.expectShape(operation.getInputShape())
            .getAllMembers()
            .values()
            .stream()
            .filter(m -> m.hasTrait(HttpLabelTrait.ID))
            .toList();

        // HTTP bindings are validated client-side in HttpBindingProtocol, but not RpcProtocol.
        // They do not apply for non-http binding protocols, but it doesn't harm
        // anything to generate the placeholder.
        writer.openCollapsibleBlock("const params: any = {", "};", !httpLabelMembers.isEmpty(), () -> {
            for (MemberShape httpLabelMember : httpLabelMembers) {
                writer.write(
                    """
                    $L: "placeholder",""",
                    PropertyAccessor.inlineKey(httpLabelMember.getMemberName())
                );
            }
        });
        writer.write("const command = new $T(params);\n", operationSymbol);
    }

    // Ensure that the serialized response matches the expected response.
    private void writeResponseAssertions(Shape operationOrError, HttpResponseTestCase testCase) {
        writer.write("expect(r.$$metadata.httpStatusCode).toBe($L);", testCase.getCode());

        writeResponseParamAssertions(operationOrError, testCase);
    }

    private void writeRequestParamAssertions(OperationShape operation, HttpRequestTestCase testCase) {
        ObjectNode params = testCase.getParams();
        if (!params.isEmpty()) {
            StructureShape testInputShape = model.expectShape(
                operation.getInput().orElseThrow(() -> new CodegenException("Foo")),
                StructureShape.class
            );

            // Use this trick wrapper to not need more complex trailing comma handling.
            writer
                .write("const paramsToValidate: any = [")
                .indent()
                .call(() -> params.accept(new CommandOutputNodeVisitor(testInputShape)))
                .dedent()
                .write("][0];");

            // Extract a payload binding if present.
            Optional<HttpBinding> pb = Optional.empty();
            HttpBindingIndex index = HttpBindingIndex.of(model);
            List<HttpBinding> payloadBindings = index.getRequestBindings(operation, Location.PAYLOAD);
            if (!payloadBindings.isEmpty()) {
                pb = Optional.of(payloadBindings.get(0));
            }
            final Optional<HttpBinding> payloadBinding = pb;

            writeParamAssertions(writer, payloadBinding, () -> {
                // TODO: replace this with a collector from the server config once it's available
                writer.addImport(
                    "streamCollector",
                    "__streamCollector",
                    TypeScriptDependency.AWS_SDK_NODE_HTTP_HANDLER
                );
                writer.write(
                    "const comparableBlob = await __streamCollector(r[$S]);",
                    payloadBinding.get().getMemberName()
                );
            });
        }
    }

    private void writeResponseParamAssertions(Shape operationOrError, HttpResponseTestCase testCase) {
        ObjectNode params = testCase.getParams();
        if (!params.isEmpty()) {
            StructureShape testOutputShape;
            if (operationOrError.isStructureShape()) {
                testOutputShape = operationOrError.asStructureShape().get();
            } else {
                testOutputShape = model.expectShape(
                    operationOrError
                        .asOperationShape()
                        .get()
                        .getOutput()
                        .orElseThrow(() -> new CodegenException("Foo")),
                    StructureShape.class
                );
            }

            // Use this trick wrapper to not need more complex trailing comma handling.
            writer
                .write("const paramsToValidate: any = [")
                .indent()
                .call(() -> params.accept(new CommandOutputNodeVisitor(testOutputShape)))
                .dedent()
                .write("][0];");

            // Extract a payload binding if present.
            Optional<HttpBinding> payloadBinding = operationOrError
                .asOperationShape()
                .map(operationShape -> {
                    HttpBindingIndex index = HttpBindingIndex.of(model);
                    List<HttpBinding> payloadBindings =
                        index.getResponseBindings(operationOrError, Location.PAYLOAD);
                    if (!payloadBindings.isEmpty()) {
                        return payloadBindings.get(0);
                    }
                    return null;
                });

            writeParamAssertions(writer, payloadBinding, () -> {
                writer.write(
                    "const comparableBlob = await client.config.streamCollector(r[$S]);",
                    payloadBinding.get().getMemberName()
                );
            });
        }
    }

    private void writeParamAssertions(
        TypeScriptWriter writer,
        Optional<HttpBinding> payloadBinding,
        Runnable writeComparableBlob
    ) {
        // If we have a streaming payload blob, we need to collect it to something that
        // can be compared with the test contents. This emulates the customer experience.
        boolean hasStreamingPayloadBlob = payloadBinding
            .map(
                binding -> model
                    .getShape(binding.getMember().getTarget())
                    .filter(Shape::isBlobShape)
                    .filter(s -> s.hasTrait(StreamingTrait.ID))
                    .isPresent()
            )
            .orElse(false);

        if (hasStreamingPayloadBlob) {
            writeComparableBlob.run();
        }

        // Perform parameter comparisons.
        writer.openBlock("Object.keys(paramsToValidate).forEach((param) => {", "});", () -> {
            writer.write(
                """
                expect(
                  r[param],
                  `The output field $${param} should have been defined in $${JSON.stringify(
                    r,
                    (_, v) => (typeof v === "bigint" ? v.toString() : v),
                    2
                  )}`
                ).toBeDefined();"""
            );
            if (hasStreamingPayloadBlob) {
                writer.openBlock(
                    "if (param === $S) {",
                    "} else {",
                    payloadBinding.get().getMemberName(),
                    () -> writer.write(
                        """
                        expect(equivalentContents(paramsToValidate[param], \
                        comparableBlob)).toBe(true);
                        """
                    )
                );
                writer.indent();
            }

            writer.write("expect(equivalentContents(paramsToValidate[param], r[param])).toBe(true);");

            if (hasStreamingPayloadBlob) {
                writer.dedent();
                writer.write("}");
            }
        });
    }

    private void openTestBlock(OperationShape operation, HttpMessageTestCase testCase, String testName, Runnable f) {
        String timeout = testCase.hasTag(SERDE_BENCHMARK_TAG) ? ", BENCHMARK_TIMEOUT" : "";

        // Skipped tests are still generated, just not run.
        if (testFilter.skip(service, operation, testCase, settings)) {
            writer.openBlock("it.skip($S, async () => {", testName);
        } else {
            writer.openBlock("it($S, async () => {", testName);
        }
        f.run();
        writer.closeBlock("}$L);\n", timeout);
    }

    private void openTestBlock(
        OperationShape operation,
        HttpMalformedRequestTestCase testCase,
        String testName,
        Runnable f
    ) {
        String timeout = testCase.hasTag(SERDE_BENCHMARK_TAG) ? ", BENCHMARK_TIMEOUT" : "";

        // Skipped tests are still generated, just not run.
        if (malformedRequestTestFilter.skip(service, operation, testCase, settings)) {
            writer.openBlock("it.skip($S, async () => {", testName);
        } else {
            writer.openBlock("it($S, async () => {", testName);
        }
        f.run();
        writer.closeBlock("}$L);\n", timeout);
    }

    /**
     * Supports writing out TS specific input types in the generated code
     * through visiting the target shape at the same time as the node. If
     * instead we just printed out the node, many values would not match on
     * type signatures.
     *
     * This handles properly generating Set types for Set shapes, Date types
     * for numbers that are Timestamp shapes, "undefined" for nulls, boolean
     * values, and auto-filling idempotency token Structure members.
     */
    private final class CommandInputNodeVisitor implements NodeVisitor<Void> {

        private final Shape inputShape;
        private Shape workingShape;
        private boolean appendSemicolon;

        private CommandInputNodeVisitor(Shape inputShape) {
            this(inputShape, false);
        }

        private CommandInputNodeVisitor(Shape inputShape, boolean appendSemicolon) {
            this.inputShape = inputShape;
            this.workingShape = inputShape;
            this.appendSemicolon = appendSemicolon;
        }

        @Override
        public Void arrayNode(ArrayNode node) {
            String openElement = "[";
            String closeElement = "]";

            // Write the value out directly.
            writer.openBlock("$L", closeElement + ",", openElement, () -> {
                Shape wrapperShape = this.workingShape;
                node
                    .getElements()
                    .forEach(element -> {
                        // Swap the working shape to the member of the collection.
                        // This isn't necessary if the shape is a document.
                        if (wrapperShape instanceof CollectionShape) {
                            this.workingShape = model.expectShape(
                                ((CollectionShape) wrapperShape).getMember().getTarget()
                            );
                        }
                        writer.call(() -> element.accept(this));
                    });
                this.workingShape = wrapperShape;
            });
            return null;
        }

        @Override
        public Void booleanNode(BooleanNode node) {
            // Handle needing to write the boolean's value properly.
            writer.write(node.getValue() ? "true," : "false,");
            return null;
        }

        @Override
        public Void nullNode(NullNode node) {
            writer.write("null,");
            return null;
        }

        @Override
        public Void numberNode(NumberNode node) {
            // Handle timestamps needing to be converted from numbers to their input type of Date.
            // Also handle that a Date in TS takes milliseconds, so add 000 to the end.
            if (workingShape.isTimestampShape()) {
                writer.write("new Date($L000),", node.getValue());
            } else if (workingShape.isBigIntegerShape()) {
                // Preserve arbitrary precision: emit a BigInt from the exact digit
                // string rather than a bare JS number literal, which would round.
                writer.write("BigInt($S),", node.getValue().toString());
            } else if (workingShape.isBigDecimalShape()) {
                // Preserve arbitrary precision: emit a NumericValue from the exact
                // digit string rather than a bare JS number literal, which would round.
                writer.addImportSubmodule("nv", null, TypeScriptDependency.SMITHY_CORE, SmithyCoreSubmodules.SERDE);
                writer.write("nv($S),", node.getValue().toString());
            } else {
                writer.write("$L,", node.getValue().toString());
            }
            return null;
        }

        @Override
        public Void objectNode(ObjectNode node) {
            // Short circuit document types, as the direct value is what we want.
            if (workingShape.isDocumentShape()) {
                writer.writeInline(Node.prettyPrintJson(node)).writeInline(",");
                return null;
            }

            // Both objects and maps can use a majority of the same logic.
            // Use "as any" to have TS complain less about undefined entries.
            String suffix = "} as any";

            // When generating a server response test, we need the top level structure to have a semicolon
            // rather than a comma.
            if (appendSemicolon) {
                suffix += ";";
                appendSemicolon = false;
            } else {
                suffix += ",";
            }

            writer.openBlock("{", suffix, () -> {
                Shape wrapperShape = this.workingShape;
                node
                    .getMembers()
                    .forEach((keyNode, valueNode) -> {
                        writer.writeInline("$L: ", PropertyAccessor.inlineKey(keyNode.getValue()));

                        // Grab the correct member related to the node member we have.
                        MemberShape memberShape;
                        if (wrapperShape.isStructureShape()) {
                            memberShape = wrapperShape.asStructureShape().get().getMember(keyNode.getValue()).get();
                        } else if (wrapperShape.isUnionShape()) {
                            memberShape = wrapperShape.asUnionShape().get().getMember(keyNode.getValue()).get();
                        } else if (wrapperShape.isMapShape()) {
                            memberShape = wrapperShape.asMapShape().get().getValue();
                        } else {
                            throw new CodegenException(
                                "Unknown shape type for object node when " +
                                    "generating protocol test input: " +
                                    wrapperShape.getType()
                            );
                        }

                        // Handle auto-filling idempotency token values to the explicit value.
                        if (isIdempotencyTokenWithoutValue(memberShape, valueNode)) {
                            writer.write("\"00000000-0000-4000-8000-000000000000\",");
                        } else {
                            this.workingShape = model.expectShape(memberShape.getTarget());
                            writer.call(() -> valueNode.accept(this));
                        }
                    });
                // Check for setting a potentially unspecified member value for the
                // idempotency token.
                if (node.getMembers().isEmpty() && wrapperShape.isStructureShape()) {
                    StructureShape structureShape = wrapperShape.asStructureShape().get();
                    for (Map.Entry<String, MemberShape> entry : structureShape.getAllMembers().entrySet()) {
                        if (entry.getValue().hasTrait(IdempotencyTokenTrait.class)) {
                            writer.write("$L: \"00000000-0000-4000-8000-000000000000\",", entry.getKey());
                        }
                    }
                }
                this.workingShape = wrapperShape;
            });
            return null;
        }

        private boolean isIdempotencyTokenWithoutValue(MemberShape memberShape, Node valueNode) {
            // Short circuit non-tokens.
            if (!memberShape.hasTrait(IdempotencyTokenTrait.class)) {
                return false;
            }

            // Return if the token has a test-specific value.
            return valueNode.expectStringNode().getValue().isEmpty();
        }

        @Override
        public Void stringNode(StringNode node) {
            // Handle blobs needing to be converted from strings to their input type of UInt8Array.
            if (workingShape.isBlobShape()) {
                writer.write("Uint8Array.from($S, (c) => c.charCodeAt(0)),", node.getValue());
            } else if (workingShape.isTimestampShape()) {
                writer.write("new Date($S),", node.getValue());
            } else if (workingShape.isFloatShape() || workingShape.isDoubleShape()) {
                switch (node.getValue()) {
                    case "NaN":
                        writer.write("NaN,");
                        break;
                    case "Infinity":
                        writer.write("Infinity,");
                        break;
                    case "-Infinity":
                        writer.write("-Infinity,");
                        break;
                    default:
                        throw new CodegenException(
                            String.format(
                                "Unexpected string value for `%s`: \"%s\"",
                                workingShape.getId(),
                                node.getValue()
                            )
                        );
                }
            } else {
                writer.write("$S,", node.getValue());
            }
            return null;
        }
    }

    /**
     * Functional interface for skipping tests.
     */
    @FunctionalInterface
    public interface TestFilter {
        /**
         * A function that determines whether or not to skip a test.
         *
         * <p>A test might be temporarily skipped if it's a known failure that
         * will be addressed later, or if the test in question asserts a
         * serialized message that can have multiple valid forms.
         *
         * @param service The service for which tests are being generated.
         * @param operation The operation for which tests are being generated.
         * @param testCase The test case in question.
         * @param settings The settings being used to generate the test service.
         * @return True if the test should be skipped, false otherwise.
         */
        boolean skip(
            ServiceShape service,
            OperationShape operation,
            HttpMessageTestCase testCase,
            TypeScriptSettings settings
        );
    }

    /**
     * Functional interface for skipping event stream tests.
     */
    @FunctionalInterface
    public interface EventStreamTestFilter {
        /**
         * A function that determines whether or not to skip an event stream test.
         *
         * @param service The service for which tests are being generated.
         * @param operation The operation for which tests are being generated.
         * @param testCase The event stream test case in question.
         * @param settings The settings being used to generate the test service.
         * @return True if the test should be skipped, false otherwise.
         */
        boolean skip(
            ServiceShape service,
            OperationShape operation,
            EventStreamTestCase testCase,
            TypeScriptSettings settings
        );
    }

    /**
     * Functional interface for skipping malformed request tests.
     */
    @FunctionalInterface
    public interface MalformedRequestTestFilter {
        /**
         * A function that determines whether or not to skip a malformed request test.
         *
         * <p>A test might be temporarily skipped if it's a known failure that
         * will be addressed later, or if the test in question asserts a
         * serialized message that can have multiple valid forms.
         *
         * @param service The service for which tests are being generated.
         * @param operation The operation for which tests are being generated.
         * @param testCase The malformed request test case in question.
         * @param settings The settings being used to generate the test service.
         * @return True if the test should be skipped, false otherwise.
         */
        boolean skip(
            ServiceShape service,
            OperationShape operation,
            HttpMalformedRequestTestCase testCase,
            TypeScriptSettings settings
        );
    }

    /**
     * Supports writing out TS specific output types in the generated code
     * through visiting the target shape at the same time as the node. If
     * instead we just printed out the node, many values would not match on
     * type signatures.
     *
     * This handles properly generating Date types for numbers that are
     * Timestamp shapes, downcasing prefix headers, boolean values, Uint8Array
     * types for blobs, and error Message field standardization.
     */
    private final class CommandOutputNodeVisitor implements NodeVisitor<Void> {

        private final Shape outputShape;
        private Shape workingShape;
        private boolean workingMemberIsEventHeader;

        private CommandOutputNodeVisitor(Shape outputShape) {
            this.outputShape = outputShape;
            this.workingShape = outputShape;
        }

        @Override
        public Void arrayNode(ArrayNode node) {
            String openElement = "[";
            String closeElement = "]";

            // Write the value out directly.
            writer.openBlock("$L", closeElement + ",", openElement, () -> {
                Shape wrapperShape = this.workingShape;
                node
                    .getElements()
                    .forEach(element -> {
                        // Swap the working shape to the member of the collection.
                        // This isn't necessary if the shape is a document.
                        if (wrapperShape instanceof CollectionShape) {
                            this.workingShape = model.expectShape(
                                ((CollectionShape) wrapperShape).getMember().getTarget()
                            );
                        }
                        writer.call(() -> element.accept(this));
                    });
                this.workingShape = wrapperShape;
            });
            return null;
        }

        @Override
        public Void booleanNode(BooleanNode node) {
            // Handle needing to write the boolean's value properly.
            writer.write(node.getValue() ? "true," : "false,");
            return null;
        }

        @Override
        public Void nullNode(NullNode node) {
            // Nulls on the wire are nulls in parsed content.
            writer.write("null,");
            return null;
        }

        @Override
        public Void numberNode(NumberNode node) {
            // Handle timestamps needing to be converted from numbers to their input type of Date.
            // Also handle that a Date in TS takes milliseconds, so add * 1000 to the end.
            if (workingShape.isTimestampShape()) {
                writer.write("new Date($L * 1000),", node.getValue());
            } else if (workingShape.isLongShape() && workingMemberIsEventHeader) {
                // Event header longs are deserialized as bigint.
                writer.write("BigInt($S),", node.getValue().toString());
            } else if (workingShape.isBigIntegerShape()) {
                // Preserve arbitrary precision: emit a BigInt from the exact digit
                // string rather than a bare JS number literal, which would round.
                writer.write("BigInt($S),", node.getValue().toString());
            } else if (workingShape.isBigDecimalShape()) {
                // Preserve arbitrary precision: emit a NumericValue from the exact
                // digit string rather than a bare JS number literal, which would round.
                writer.addImportSubmodule("nv", null, TypeScriptDependency.SMITHY_CORE, SmithyCoreSubmodules.SERDE);
                writer.write("nv($S),", node.getValue().toString());
            } else {
                writer.write("$L,", node.getValue().toString());
            }
            return null;
        }

        @Override
        public Void objectNode(ObjectNode node) {
            // Short circuit document types, as the direct value is what we want.
            if (workingShape.isDocumentShape()) {
                writer.writeInline(Node.prettyPrintJson(node)).writeInline(",");
                return null;
            }

            // Both objects and maps can use a majority of the same logic.
            // Use "as any" to have TS complain less about undefined entries.
            writer.openBlock("{", "},", () -> {
                Shape wrapperShape = this.workingShape;
                node
                    .getMembers()
                    .forEach((keyNode, valueNode) -> {
                        // Grab the correct member related to the node member we have.
                        MemberShape memberShape;
                        if (wrapperShape.isStructureShape()) {
                            memberShape = wrapperShape.asStructureShape().get().getMember(keyNode.getValue()).get();
                        } else if (wrapperShape.isUnionShape()) {
                            memberShape = wrapperShape.asUnionShape().get().getMember(keyNode.getValue()).get();
                        } else if (wrapperShape.isMapShape()) {
                            memberShape = wrapperShape.asMapShape().get().getValue();
                        } else {
                            throw new CodegenException(
                                "Unknown shape type for object node when " +
                                    "generating protocol test output: " +
                                    wrapperShape.getType()
                            );
                        }

                        // Handle error standardization to the down-cased "message".
                        String validationName = keyNode.getValue();
                        if (wrapperShape.hasTrait(ErrorTrait.class) && validationName.equals("Message")) {
                            validationName = "message";
                        }
                        writer.writeInline("$L: ", PropertyAccessor.inlineKey(validationName));

                        this.workingShape = model.expectShape(memberShape.getTarget());
                        this.workingMemberIsEventHeader = memberShape.hasTrait(EventHeaderTrait.ID);
                        // Alter valueNode to downcase keys if it's a map for prefixHeaders.
                        // This is an enforced behavior of the fetch handler.
                        Node renderNode = memberShape.hasTrait(HttpPrefixHeadersTrait.class)
                            ? downcaseNodeKeys(valueNode.expectObjectNode())
                            : valueNode;
                        writer.call(() -> renderNode.accept(this));
                    });
                this.workingShape = wrapperShape;
            });
            return null;
        }

        private ObjectNode downcaseNodeKeys(ObjectNode startingNode) {
            ObjectNode downcasedNode = Node.objectNode();
            for (Map.Entry<StringNode, Node> entry : startingNode.getMembers().entrySet()) {
                downcasedNode = downcasedNode.withMember(
                    entry.getKey().getValue().toLowerCase(Locale.US),
                    entry.getValue()
                );
            }
            return downcasedNode;
        }

        @Override
        public Void stringNode(StringNode node) {
            // Handle blobs needing to be converted from strings to their input type of UInt8Array.
            if (workingShape.isBlobShape()) {
                writer.write("Uint8Array.from($S, (c) => c.charCodeAt(0)),", node.getValue());
            } else if (workingShape.isTimestampShape()) {
                writer.write("new Date($S),", node.getValue());
            } else if (workingShape.isFloatShape() || workingShape.isDoubleShape()) {
                switch (node.getValue()) {
                    case "NaN":
                        writer.write("NaN,");
                        break;
                    case "Infinity":
                        writer.write("Infinity,");
                        break;
                    case "-Infinity":
                        writer.write("-Infinity,");
                        break;
                    default:
                        throw new CodegenException(
                            String.format(
                                "Unexpected string value for `%s`: \"%s\"",
                                workingShape.getId(),
                                node.getValue()
                            )
                        );
                }
            } else {
                writer.write("$S,", node.getValue());
            }
            return null;
        }
    }
}
