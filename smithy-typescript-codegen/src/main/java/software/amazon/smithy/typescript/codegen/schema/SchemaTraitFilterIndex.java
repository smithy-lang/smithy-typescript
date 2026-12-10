/*
 * Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
 * SPDX-License-Identifier: Apache-2.0
 */
package software.amazon.smithy.typescript.codegen.schema;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import software.amazon.smithy.model.Model;
import software.amazon.smithy.model.knowledge.KnowledgeIndex;
import software.amazon.smithy.model.shapes.Shape;
import software.amazon.smithy.model.shapes.ShapeId;
import software.amazon.smithy.model.traits.AuthDefinitionTrait;
import software.amazon.smithy.model.traits.EndpointTrait;
import software.amazon.smithy.model.traits.EnumTrait;
import software.amazon.smithy.model.traits.ErrorTrait;
import software.amazon.smithy.model.traits.EventHeaderTrait;
import software.amazon.smithy.model.traits.EventPayloadTrait;
import software.amazon.smithy.model.traits.HostLabelTrait;
import software.amazon.smithy.model.traits.HttpErrorTrait;
import software.amazon.smithy.model.traits.HttpHeaderTrait;
import software.amazon.smithy.model.traits.HttpLabelTrait;
import software.amazon.smithy.model.traits.HttpPayloadTrait;
import software.amazon.smithy.model.traits.HttpPrefixHeadersTrait;
import software.amazon.smithy.model.traits.HttpQueryParamsTrait;
import software.amazon.smithy.model.traits.HttpQueryTrait;
import software.amazon.smithy.model.traits.HttpResponseCodeTrait;
import software.amazon.smithy.model.traits.HttpTrait;
import software.amazon.smithy.model.traits.IdempotencyTokenTrait;
import software.amazon.smithy.model.traits.JsonNameTrait;
import software.amazon.smithy.model.traits.LengthTrait;
import software.amazon.smithy.model.traits.MediaTypeTrait;
import software.amazon.smithy.model.traits.PatternTrait;
import software.amazon.smithy.model.traits.ProtocolDefinitionTrait;
import software.amazon.smithy.model.traits.RangeTrait;
import software.amazon.smithy.model.traits.RequestCompressionTrait;
import software.amazon.smithy.model.traits.RequiresLengthTrait;
import software.amazon.smithy.model.traits.SensitiveTrait;
import software.amazon.smithy.model.traits.SparseTrait;
import software.amazon.smithy.model.traits.StreamingTrait;
import software.amazon.smithy.model.traits.TimestampFormatTrait;
import software.amazon.smithy.model.traits.UniqueItemsTrait;
import software.amazon.smithy.model.traits.XmlAttributeTrait;
import software.amazon.smithy.model.traits.XmlFlattenedTrait;
import software.amazon.smithy.model.traits.XmlNameTrait;
import software.amazon.smithy.model.traits.XmlNamespaceTrait;
import software.amazon.smithy.utils.SetUtils;
import software.amazon.smithy.utils.SmithyInternalApi;

@SmithyInternalApi
public final class SchemaTraitFilterIndex implements KnowledgeIndex {

    private static final Set<ShapeId> EXCLUDED_TRAITS = SetUtils.of(
        // excluded due to special schema handling.
        TimestampFormatTrait.ID,
        // excluded because AddCompressionDependency handles it via middleware plugin.
        RequestCompressionTrait.ID
    );

    /**
     * Constraint traits used for server-side input validation.
     * Only included when explicitly enabled via {@link #enableConstraintTraits()}.
     */
    private static final Set<ShapeId> CONSTRAINT_TRAITS = SetUtils.of(
        LengthTrait.ID,
        RangeTrait.ID,
        PatternTrait.ID,
        UniqueItemsTrait.ID
    );

    /**
     * All of these are added by scanning the ProtocolDefinition and AuthDefinition meta traits.
     * The hard coded initial list is shown as an example of what this set contains.
     */
    private final Set<ShapeId> includedTraits = new HashSet<>(
        // (wrapped for mutability)
        SetUtils.of(
            SparseTrait.ID, // Shape serde
            SensitiveTrait.ID,
            IdempotencyTokenTrait.ID,
            JsonNameTrait.ID, // Shape serde
            MediaTypeTrait.ID, // JSON shape serde
            XmlAttributeTrait.ID, // XML shape serde
            XmlFlattenedTrait.ID, // XML shape serde
            XmlNameTrait.ID, // XML shape serde
            XmlNamespaceTrait.ID, // XML shape serde
            StreamingTrait.ID, // HttpBindingProtocol handles streaming + payload members.
            EndpointTrait.ID, // HttpProtocol
            ErrorTrait.ID, // set by the ServiceException runtime classes.
            RequiresLengthTrait.ID, // unhandled
            EventHeaderTrait.ID, // @smithy/core/event-streams::EventStreamSerde
            EventPayloadTrait.ID, // @smithy/core/event-streams::EventStreamSerde
            // afaict, HttpErrorTrait is ignored by the client. The discriminator selects the error structure
            // but the actual HTTP response status code is used with no particular comparison
            // with the trait's error code.
            HttpErrorTrait.ID,
            // the following HTTP traits are handled by HTTP binding protocol base class.
            HttpTrait.ID,
            HttpHeaderTrait.ID,
            HttpQueryTrait.ID,
            HttpLabelTrait.ID,
            HttpPayloadTrait.ID,
            HttpPrefixHeadersTrait.ID,
            HttpQueryParamsTrait.ID,
            HttpResponseCodeTrait.ID,
            HostLabelTrait.ID
        )
    );
    private final Map<Shape, Boolean> cache = new HashMap<>();
    private final Model model;
    private boolean constraintTraitsEnabled;

    SchemaTraitFilterIndex(Model model) {
        Set<Shape> protocolDefinitionTraits = model.getShapesWithTrait(ProtocolDefinitionTrait.class);
        Set<Shape> authDefinitionTraits = model.getShapesWithTrait(AuthDefinitionTrait.class);
        Set<Shape> definitionTraits = new TreeSet<>();
        definitionTraits.addAll(protocolDefinitionTraits);
        definitionTraits.addAll(authDefinitionTraits);

        for (Shape shape : definitionTraits) {
            shape
                .getTrait(ProtocolDefinitionTrait.class)
                .ifPresent(protocolDefinitionTrait -> {
                    protocolDefinitionTrait
                        .getTraits()
                        .forEach(traitShapeId -> {
                            if (!EXCLUDED_TRAITS.contains(traitShapeId)) {
                                includedTraits.add(traitShapeId);
                            }
                        });
                });
        }

        this.model = model;
        rebuildCache();
    }

    public static SchemaTraitFilterIndex of(Model model) {
        return model.getKnowledge(SchemaTraitFilterIndex.class, SchemaTraitFilterIndex::new);
    }

    /**
     * Enables constraint traits (length, range, pattern, uniqueItems) for schema emission.
     * Call this in SSDK mode to include validation constraints in generated schemas.
     */
    public void enableConstraintTraits() {
        constraintTraitsEnabled = true;
        includedTraits.addAll(CONSTRAINT_TRAITS);
        rebuildCache();
    }

    /**
     * @param traitShapeId - query.
     * @return whether trait should be included in schema generation.
     */
    public boolean includeTrait(ShapeId traitShapeId) {
        return includedTraits.contains(traitShapeId) || SchemaTraitExtension.INSTANCE.contains(traitShapeId);
    }

    /**
     * Queries the cached graph of shapes that need runtime schema traits.
     *
     * @param shape - a shape from this model.
     * @return whether it has at least 1 trait that is needed in a schema.
     */
    public boolean hasSchemaTraits(Shape shape) {
        return cache.getOrDefault(shape, false);
    }

    boolean hasServerValidationType(Shape shape) {
        return constraintTraitsEnabled && (shape.isByteShape() || shape.isShortShape()
            || shape.isIntegerShape()
            || shape.isLongShape()
            || shape.isIntEnumShape()
            || shape.isEnumShape()
            || shape.hasTrait(EnumTrait.class));
    }

    /**
     * Propagates trait requirements to containing shapes without a depth limit.
     * Each shape enters the queue at most once, including shapes in cycles.
     */
    private void rebuildCache() {
        cache.clear();
        Set<Shape> shapes = new HashSet<>(model.toSet());
        for (Shape shape : model.toSet()) {
            shapes.addAll(shape.getAllMembers().values());
        }
        Map<Shape, List<Shape>> parents = new HashMap<>();
        ArrayDeque<Shape> pending = new ArrayDeque<>();
        for (Shape shape : shapes) {
            boolean direct = hasServerValidationType(shape) || shape.getAllTraits()
                .keySet()
                .stream()
                .anyMatch(this::includeTrait);
            cache.put(shape, direct);
            if (direct) {
                pending.add(shape);
            }
            for (Shape member : shape.getAllMembers().values()) {
                parents.computeIfAbsent(member, ignored -> new ArrayList<>()).add(shape);
            }
            shape.asMemberShape().ifPresent(member -> {
                Shape target = model.expectShape(member.getTarget());
                parents.computeIfAbsent(target, ignored -> new ArrayList<>()).add(shape);
            });
        }
        while (!pending.isEmpty()) {
            for (Shape parent : parents.getOrDefault(pending.removeFirst(), List.of())) {
                if (!cache.get(parent)) {
                    cache.put(parent, true);
                    pending.add(parent);
                }
            }
        }
    }
}
