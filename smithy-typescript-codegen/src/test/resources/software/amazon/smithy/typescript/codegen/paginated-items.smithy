$version: "2.0"

namespace smithy.example

service Example {
    version: "1.0.0"
    operations: [ListThings, ListMap, ListEnumMap, ListNested, ListNoItems]
}

@paginated(inputToken: "nextToken", outputToken: "nextToken", pageSize: "maxResults", items: "things")
operation ListThings {
    input: ListInput
    output: ListThingsOutput
}

@paginated(inputToken: "nextToken", outputToken: "nextToken", items: "entries")
operation ListMap {
    input: ListInput
    output: ListMapOutput
}

@paginated(inputToken: "nextToken", outputToken: "nextToken", items: "facets")
operation ListEnumMap {
    input: ListInput
    output: ListEnumMapOutput
}

@paginated(inputToken: "nextToken", outputToken: "nextToken", items: "result.things")
operation ListNested {
    input: ListInput
    output: ListNestedOutput
}

@paginated(inputToken: "nextToken", outputToken: "nextToken")
operation ListNoItems {
    input: ListInput
    output: ListNoItemsOutput
}

structure ListInput {
    nextToken: String
    maxResults: Integer
}

structure ListThingsOutput {
    nextToken: String
    things: StringList
}

structure ListMapOutput {
    nextToken: String
    entries: StringMap
}

structure ListEnumMapOutput {
    nextToken: String
    facets: FacetMap
}

structure ListNestedOutput {
    nextToken: String
    result: Inner
}

structure Inner {
    things: StringList
}

structure ListNoItemsOutput {
    nextToken: String
}

list StringList {
    member: String
}

map StringMap {
    key: String
    value: String
}

@sparse
map FacetMap {
    key: FacetName
    value: Integer
}

enum FacetName {
    COLOR
    SIZE
}
