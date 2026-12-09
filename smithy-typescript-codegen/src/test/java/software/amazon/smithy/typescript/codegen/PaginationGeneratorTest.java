/*
 * Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
 * SPDX-License-Identifier: Apache-2.0
 */
package software.amazon.smithy.typescript.codegen;

import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;

import org.junit.jupiter.api.Test;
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
    public void generatesItemsPaginatorForList() {
        String out = generate("ListThings");
        assertThat(out, containsString("export const paginateListThingsItems: ("));
        assertThat(out, containsString("Paginator<NonNullable<ListThingsCommandOutput[\"things\"]>[number]>"));
        assertThat(out, containsString("(paginateListThings, \"things\")"));
        assertThat(out, containsString("createItemsPaginator"));
    }

    @Test
    public void generatesKeyValueTupleForMap() {
        String out = generate("ListMap");
        assertThat(out, containsString("Paginator<[string, NonNullable<ListMapCommandOutput[\"entries\"]>[string]]>"));
        assertThat(out, containsString("(paginateListMap, \"entries\")"));
    }

    @Test
    public void generatesNestedItemsPath() {
        String out = generate("ListNested");
        assertThat(
            out,
            containsString("NonNullable<NonNullable<ListNestedCommandOutput[\"result\"]>[\"things\"]>[number]")
        );
        assertThat(out, containsString("(paginateListNested, \"result.things\")"));
    }

    @Test
    public void skipsItemsPaginatorWithoutItemsMember() {
        String out = generate("ListNoItems");
        assertThat(out, containsString("export const paginateListNoItems:"));
        assertThat(out, not(containsString("paginateListNoItemsItems")));
        assertThat(out, not(containsString("createItemsPaginator")));
    }
}
