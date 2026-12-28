/*
 * Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
 * SPDX-License-Identifier: Apache-2.0
 */
package software.amazon.smithy.typescript.codegen.integration;

import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.not;

import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import software.amazon.smithy.model.Model;
import software.amazon.smithy.model.knowledge.HttpBinding;
import software.amazon.smithy.model.node.Node;
import software.amazon.smithy.model.shapes.OperationShape;
import software.amazon.smithy.model.shapes.ServiceShape;
import software.amazon.smithy.model.shapes.Shape;
import software.amazon.smithy.model.shapes.ShapeId;
import software.amazon.smithy.model.shapes.StructureShape;
import software.amazon.smithy.model.traits.TimestampFormatTrait.Format;
import software.amazon.smithy.typescript.codegen.TypeScriptSettings;
import software.amazon.smithy.typescript.codegen.TypeScriptSettings.ArtifactType;
import software.amazon.smithy.typescript.codegen.TypeScriptWriter;

public class HttpBindingProtocolGeneratorTest {

    private static final String NO_CONTENT_GUARD =
        "if (statusCode < 200 || statusCode === 204 || statusCode === 205 || statusCode === 304) {";

    @ParameterizedTest
    @ValueSource(ints = {204, 205, 304})
    public void dropsResponseBodyBeforeContentLengthForNoContentStatus(int code) {
        assertGuardBeforeContentLength(generateResponseSerializers(code, "output := {}"));
    }

    @Test
    public void dropsResponseBodyBeforeContentLengthWhenStatusCodeIsBoundToOutput() {
        String output = "output := { @httpResponseCode status: Integer }";
        assertGuardBeforeContentLength(generateResponseSerializers(200, output));
    }

    @Test
    public void doesNotGuardResponseBodyForStatusWithContent() {
        String serializer = generateResponseSerializers(200, "output := {}");

        assertThat(serializer, containsString("body = \"{}\";"));
        assertThat(serializer, not(containsString(NO_CONTENT_GUARD)));
    }

    private static void assertGuardBeforeContentLength(String serializer) {
        int guard = serializer.indexOf(NO_CONTENT_GUARD);
        assertThat(guard, greaterThan(serializer.indexOf("body = \"{}\";")));
        assertThat(serializer.indexOf("body = undefined;"), greaterThan(guard));
        assertThat(serializer.indexOf("'content-length'"), greaterThan(serializer.indexOf("body = undefined;")));
    }

    private static String generateResponseSerializers(int code, String output) {
        Model model = Model.assembler()
            .addUnparsedModel(
                "test.smithy",
                """
                $version: "2"
                namespace example
                service Widgets { version: "1", operations: [UpdateWidget] }
                @suppress(["HttpResponseCodeSemantics"])
                @http(method: "PUT", uri: "/widgets", code: %d)
                operation UpdateWidget { %s }
                """.formatted(code, output)
            )
            .assemble()
            .unwrap();
        TypeScriptSettings settings = TypeScriptSettings.from(
            model,
            Node.objectNodeBuilder()
                .withMember("service", Node.from("example#Widgets"))
                .withMember("package", Node.from("widgets"))
                .withMember("packageVersion", Node.from("1.0.0"))
                .build(),
            ArtifactType.SSDK
        );
        ProtocolGenerator.GenerationContext context = new ProtocolGenerator.GenerationContext();
        context.setSettings(settings);
        context.setModel(model);
        context.setService(model.expectShape(ShapeId.from("example#Widgets"), ServiceShape.class));
        context.setSymbolProvider(ArtifactType.SSDK.createSymbolProvider(model, settings));
        context.setWriter(new TypeScriptWriter("test"));

        new EmptyJsonObjectProtocolGenerator().generateResponseSerializers(context);
        return context.getWriter().toString();
    }

    /**
     * Writes "{}" for an output with no body members, as restJson1 does.
     */
    private static final class EmptyJsonObjectProtocolGenerator extends HttpBindingProtocolGenerator {

        EmptyJsonObjectProtocolGenerator() {
            super(true);
        }

        @Override
        public ShapeId getProtocol() {
            return ShapeId.from("example#testProtocol");
        }

        @Override
        protected Format getDocumentTimestampFormat() {
            return Format.EPOCH_SECONDS;
        }

        @Override
        protected String getDocumentContentType() {
            return "application/json";
        }

        @Override
        protected boolean shouldWriteDefaultOutputBody(GenerationContext c, OperationShape o) {
            return true;
        }

        @Override
        protected void serializeOutputDocumentBody(GenerationContext c, OperationShape o, List<HttpBinding> b) {
            c.getWriter().write("body = \"{}\";");
        }

        @Override
        protected boolean requiresNumericEpochSecondsInPayload() {
            return false;
        }

        @Override
        protected void generateDocumentBodyShapeSerializers(GenerationContext c, Set<Shape> s) {}

        @Override
        protected void generateDocumentBodyShapeDeserializers(GenerationContext c, Set<Shape> s) {}

        @Override
        protected void serializeInputDocumentBody(GenerationContext c, OperationShape o, List<HttpBinding> b) {}

        @Override
        protected void serializeInputEventDocumentPayload(GenerationContext c) {}

        @Override
        protected void serializeErrorDocumentBody(GenerationContext c, StructureShape e, List<HttpBinding> b) {}

        @Override
        protected void writeErrorCodeParser(GenerationContext c) {}

        @Override
        protected void deserializeInputDocumentBody(GenerationContext c, OperationShape o, List<HttpBinding> b) {}

        @Override
        protected void deserializeOutputDocumentBody(GenerationContext c, OperationShape o, List<HttpBinding> b) {}

        @Override
        protected void deserializeErrorDocumentBody(GenerationContext c, StructureShape e, List<HttpBinding> b) {}

        @Override
        public void generateProtocolTests(GenerationContext c) {}
    }
}
