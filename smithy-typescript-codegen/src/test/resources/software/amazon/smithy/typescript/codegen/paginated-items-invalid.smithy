$version: "2.0"

namespace smithy.example

service Example {
    version: "1.0.0"
    operations: [ListScalar]
}

@paginated(inputToken: "nextToken", outputToken: "nextToken", items: "thing")
operation ListScalar {
    input: ListScalarInput
    output: ListScalarOutput
}

structure ListScalarInput {
    nextToken: String
}

structure ListScalarOutput {
    nextToken: String
    thing: String
}
