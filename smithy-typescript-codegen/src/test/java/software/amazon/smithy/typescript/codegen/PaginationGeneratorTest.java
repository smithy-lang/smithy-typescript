/*
 * Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
 * SPDX-License-Identifier: Apache-2.0
 */
package software.amazon.smithy.typescript.codegen;

import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;
import software.amazon.smithy.codegen.core.CodegenException;
import software.amazon.smithy.codegen.core.SymbolProvider;
import software.amazon.smithy.model.Model;
import software.amazon.smithy.model.node.Node;
import software.amazon.smithy.model.shapes.OperationShape;
import software.amazon.smithy.model.shapes.ServiceShape;
import software.amazon.smithy.model.shapes.ShapeId;

public class PaginationGeneratorTest {

    private String generate(String operation) {
        Model model = Model.assembler()
            .addImport(getClass().getResource("paginated-items.smithy"))
            .assemble()
            .unwrap();
        return generate(model, operation);
    }

    private String generate(Model model, String operation) {
        TypeScriptSettings settings = TypeScriptSettings.from(
            model,
            Node.objectNodeBuilder()
                .withMember("service", Node.from("smithy.example#Example"))
                .withMember("package", Node.from("example"))
                .withMember("packageVersion", Node.from("1.0.0"))
                .build()
        );
        SymbolProvider symbolProvider = new SymbolVisitor(model, settings);
        ServiceShape service = model.expectShape(ShapeId.from("smithy.example#Example"), ServiceShape.class);
        OperationShape op = model.expectShape(ShapeId.from("smithy.example#" + operation), OperationShape.class);
        TypeScriptWriter writer = new TypeScriptWriter("./foo");
        new PaginationGenerator(model, service, op, symbolProvider, writer, "Example").run();
        return writer.toString();
    }

    @Test
    public void addsItemsToPaginatorForList() {
        String out = generate("ListThings");
        assertThat(
            out,
            containsString(
                ") => ItemsPaginator<ListThingsCommandOutput, NonNullable<ListThingsCommandOutput[\"things\"]>[number]>"
            )
        );
        assertThat(out, containsString("\"nextToken\", \"nextToken\", \"maxResults\", \"things\");"));
        assertThat(out, containsString("import type { ItemsPaginator } from \"@smithy/types\";"));
    }

    @Test
    public void usesKeyValueTupleForMap() {
        String out = generate("ListMap");
        assertThat(
            out,
            containsString(
                "ItemsPaginator<ListMapCommandOutput, [string, Exclude<NonNullable<ListMapCommandOutput[\"entries\"]>[string], undefined>]>"
            )
        );
        assertThat(out, containsString("\"nextToken\", \"nextToken\", \"\", \"entries\");"));
    }

    @Test
    public void usesEnumKeyTypeForEnumKeyedMap() {
        String out = generate("ListEnumMap");
        assertThat(
            out,
            containsString(
                "[FacetName, Exclude<NonNullable<ListEnumMapCommandOutput[\"facets\"]>[FacetName], undefined>]"
            )
        );
    }

    @Test
    public void usesNestedItemsPath() {
        String out = generate("ListNested");
        assertThat(
            out,
            containsString("NonNullable<NonNullable<ListNestedCommandOutput[\"result\"]>[\"things\"]>[number]")
        );
        assertThat(out, containsString("\"result.things\");"));
    }

    @Test
    public void keepsPlainPaginatorWithoutItemsMember() {
        String out = generate("ListNoItems");
        assertThat(out, containsString(") => Paginator<ListNoItemsCommandOutput> = createPaginator<"));
        assertThat(out, containsString("\"nextToken\", \"nextToken\", \"\");"));
        assertThat(out, not(containsString("ItemsPaginator")));
    }

    @Test
    public void throwsWhenItemsIsNotListOrMap() {
        Model model = Model.assembler()
            .addImport(getClass().getResource("paginated-items-invalid.smithy"))
            .disableValidation()
            .assemble()
            .unwrap();
        assertThrows(CodegenException.class, () -> generate(model, "ListScalar"));
    }
}
