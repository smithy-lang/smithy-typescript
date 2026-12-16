/*
 * Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
 * SPDX-License-Identifier: Apache-2.0
 */
package software.amazon.smithy.typescript.codegen.schema;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import software.amazon.smithy.build.MockManifest;
import software.amazon.smithy.codegen.core.Symbol;
import software.amazon.smithy.model.Model;
import software.amazon.smithy.model.node.Node;
import software.amazon.smithy.model.shapes.ByteShape;
import software.amazon.smithy.model.shapes.DoubleShape;
import software.amazon.smithy.model.shapes.EnumShape;
import software.amazon.smithy.model.shapes.FloatShape;
import software.amazon.smithy.model.shapes.IntEnumShape;
import software.amazon.smithy.model.shapes.IntegerShape;
import software.amazon.smithy.model.shapes.ListShape;
import software.amazon.smithy.model.shapes.LongShape;
import software.amazon.smithy.model.shapes.MapShape;
import software.amazon.smithy.model.shapes.OperationShape;
import software.amazon.smithy.model.shapes.ServiceShape;
import software.amazon.smithy.model.shapes.Shape;
import software.amazon.smithy.model.shapes.ShapeId;
import software.amazon.smithy.model.shapes.ShortShape;
import software.amazon.smithy.model.shapes.StringShape;
import software.amazon.smithy.model.shapes.StructureShape;
import software.amazon.smithy.model.traits.EnumDefinition;
import software.amazon.smithy.model.traits.EnumTrait;
import software.amazon.smithy.model.traits.InternalTrait;
import software.amazon.smithy.model.traits.TagsTrait;
import software.amazon.smithy.typescript.codegen.TypeScriptSettings;
import software.amazon.smithy.typescript.codegen.util.StringStore;

class SchemaValidationMetadataTest {
    @Test
    void retainsIntegerIdentityOnlyForServerValidation() {
        List<Shape> integers = List.of(
            ByteShape.builder().id("test#Byte").build(),
            ShortShape.builder().id("test#Short").build(),
            IntegerShape.builder().id("test#Integer").build(),
            LongShape.builder().id("test#Long").build()
        );
        for (Shape shape : integers) {
            Model model = Model.assembler().addShape(shape).assemble().unwrap();
            SchemaReferenceIndex index = new SchemaReferenceIndex(model);
            assertFalse(index.traits.hasSchemaTraits(shape));
            assertEquals("0", new SchemaTraitWriter(shape, index, new StringStore()).toString());
            index.traits.enableConstraintTraits();
            assertTrue(index.traits.hasSchemaTraits(shape));
            assertEquals("{ integer: 1 }", new SchemaTraitWriter(shape, index, new StringStore()).toString());
        }
        for (
            Shape shape : List.of(
                FloatShape.builder().id("test#Float").build(),
                DoubleShape.builder().id("test#Double").build()
            )
        ) {
            SchemaReferenceIndex index =
                new SchemaReferenceIndex(Model.assembler().addShape(shape).assemble().unwrap());
            index.traits.enableConstraintTraits();
            assertFalse(index.traits.hasSchemaTraits(shape));
            assertEquals("0", new SchemaTraitWriter(shape, index, new StringStore()).toString());
        }
    }

    @Test
    void retainsStringEnumValuesAndHidesOnlyInternalMembers() {
        EnumShape shape = EnumShape.builder()
            .id("test#Choice")
            .addMember("PUBLIC", "public")
            .addMember("SECRET", "secret", member -> member.addTrait(new InternalTrait()))
            .addMember("TAGGED", "tagged", member -> member.addTrait(TagsTrait.builder().addValue("internal").build()))
            .build();
        SchemaReferenceIndex index = new SchemaReferenceIndex(Model.assembler().addShape(shape).assemble().unwrap());
        StringStore store = new StringStore();
        assertEquals("0", new SchemaTraitWriter(shape, index, store).toString());
        index.traits.enableConstraintTraits();
        String expected = "{ enum: [[" + store.var("public") + ", " + store.var("secret") + ", "
            + store.var("tagged") + "], [" + store.var("public") + ", " + store.var("tagged") + "]] }";
        assertEquals(expected, new SchemaTraitWriter(shape, index, store).toString());
    }

    @Test
    void retainsDeprecatedEnumTraitAndItsInternalTags() {
        StringShape shape = StringShape.builder()
            .id("test#Legacy")
            .addTrait(
                EnumTrait.builder()
                    .addEnum(EnumDefinition.builder().value("visible").build())
                    .addEnum(EnumDefinition.builder().value("hidden").tags(List.of("internal")).build())
                    .build()
            )
            .build();
        SchemaReferenceIndex index = new SchemaReferenceIndex(Model.assembler().addShape(shape).assemble().unwrap());
        index.traits.enableConstraintTraits();
        StringStore store = new StringStore();
        String visible = store.var("visible");
        String hidden = store.var("hidden");
        assertEquals(
            "{ enum: [[" + visible + ", " + hidden + "], [" + visible + "]] }",
            new SchemaTraitWriter(shape, index, store).toString()
        );
    }

    @Test
    void retainsIntEnumValuesAndIntegerIdentity() {
        IntEnumShape shape = IntEnumShape.builder()
            .id("test#IntEnum")
            .addMember("THREE", 3)
            .addMember("NEGATIVE", -2)
            .addMember("ZERO", 0)
            .build();
        SchemaReferenceIndex index = new SchemaReferenceIndex(Model.assembler().addShape(shape).assemble().unwrap());
        assertFalse(index.traits.hasSchemaTraits(shape));
        index.traits.enableConstraintTraits();
        assertEquals(
            "{ integer: 1, intEnum: [3, -2, 0] }",
            new SchemaTraitWriter(shape, index, new StringStore()).toString()
        );
    }

    @Test
    void retainsMetadataThroughDeepCollections() {
        for (
            Shape leaf : List.of(
                IntegerShape.builder().id("test#ZValue").build(),
                EnumShape.builder().id("test#ZValue").addMember("YES", "yes").build(),
                IntEnumShape.builder().id("test#ZValue").addMember("ONE", 1).build()
            )
        ) {
            List<Shape> shapes = new ArrayList<>();
            shapes.add(leaf);
            Shape target = leaf;
            for (int depth = 20; depth >= 1; depth--) {
                target = ListShape.builder()
                    .id("test#List" + String.format("%02d", depth))
                    .member(target.getId())
                    .build();
                shapes.add(target);
            }
            Model model = Model.assembler().addShapes(shapes.toArray(Shape[]::new)).assemble().unwrap();
            SchemaTraitFilterIndex index = SchemaTraitFilterIndex.of(model);
            index.enableConstraintTraits();
            for (Shape shape : shapes) {
                assertTrue(index.hasSchemaTraits(shape), shape.getId().toString());
            }
        }
    }

    @Test
    void propagatesMetadataThroughCyclesAndLeavesUnconstrainedCyclesEmpty() {
        for (
            Shape leaf : List.of(
                IntegerShape.builder().id("test#Value").build(),
                StringShape.builder().id("test#Value").build()
            )
        ) {
            StructureShape first = StructureShape.builder()
                .id("test#First")
                .addMember("next", ShapeId.from("test#Second"))
                .build();
            StructureShape second = StructureShape.builder()
                .id("test#Second")
                .addMember("next", first.getId())
                .addMember("value", leaf.getId())
                .build();
            ListShape list = ListShape.builder().id("test#List").member(first.getId()).build();
            Model model = Model.assembler().addShapes(first, second, list, leaf).assemble().unwrap();
            SchemaTraitFilterIndex index = SchemaTraitFilterIndex.of(model);
            index.enableConstraintTraits();
            for (Shape shape : List.of(first, second, list)) {
                assertEquals(leaf.isIntegerShape(), index.hasSchemaTraits(shape), shape.getId().toString());
            }
        }
    }

    @Test
    void keepsMetadataInGeneratedCollectionAndMapSchemas() {
        IntegerShape count = IntegerShape.builder().id("test#Count").build();
        EnumShape choice = EnumShape.builder().id("test#Choice").addMember("YES", "yes").build();
        ListShape counts = ListShape.builder().id("test#Counts").member(count.getId()).build();
        MapShape map = MapShape.builder().id("test#Choices").key(choice.getId()).value(count.getId()).build();
        StructureShape input = StructureShape.builder()
            .id("test#Input")
            .addMember("counts", counts.getId())
            .addMember("map", map.getId())
            .build();
        OperationShape operation = OperationShape.builder()
            .id("test#Check")
            .input(input.getId())
            .output(ShapeId.from("smithy.api#Unit"))
            .build();
        ServiceShape service = ServiceShape.builder()
            .id("test#Service")
            .version("1")
            .addOperation(operation.getId())
            .build();
        Model model = Model.assembler()
            .addShapes(count, choice, counts, map, input, operation, service)
            .assemble()
            .unwrap();
        TypeScriptSettings settings = TypeScriptSettings.from(
            model,
            Node.objectNodeBuilder()
                .withMember("service", Node.from("test#Service"))
                .withMember("package", Node.from("test-server"))
                .withMember("packageVersion", Node.from("1.0.0"))
                .build(),
            TypeScriptSettings.ArtifactType.SSDK
        );
        settings.setGenerateServerSchema(true);
        SchemaTraitFilterIndex.of(model).enableConstraintTraits();
        MockManifest manifest = new MockManifest();
        new SchemaGenerator(model, manifest, settings, shape -> Symbol.builder().name(shape.getId().getName()).build())
            .run();
        String code = manifest.getFileString("src/schemas/schemas_0.ts").orElseThrow();
        assertTrue(code.contains("integer: 1"));
        assertTrue(code.contains("enum: [["));
        assertTrue(code.contains("StaticListSchema"));
        assertTrue(code.contains("StaticMapSchema"));
        assertTrue(code.contains("() => Count"));
        assertTrue(code.contains("() => Choice"));
    }
}
