const isNullLiteral = (node) => node?.type === "Literal" && node.value === null && node.raw === "null";

const isObjectCall = (node, method) =>
  node.callee.type === "MemberExpression" &&
  !node.callee.computed &&
  node.callee.object.type === "Identifier" &&
  node.callee.object.name === "Object" &&
  node.callee.property.name === method;

const noObjectCreateNull = {
  meta: {
    type: "problem",
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (isObjectCall(node, "create") && isNullLiteral(node.arguments[0])) {
          context.report({
            node,
            message:
              "Do not use Object.create(null). Use a plain object and call writeKey from @smithy/core/serde. " +
              "Large maps may disable this rule for the faster assignment of null-prototype objects.",
          });
        }
      },
    };
  },
};

const noSetPrototypeNull = {
  meta: {
    type: "problem",
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (isObjectCall(node, "setPrototypeOf") && isNullLiteral(node.arguments[1])) {
          context.report({
            node,
            message:
              "Do not set a prototype to null. Use a plain object and call writeKey from @smithy/core/serde " +
              "when assigning the __proto__ key.",
          });
        }
      },
    };
  },
};

module.exports = {
  meta: { name: "smithy" },
  rules: {
    "no-object-create-null": noObjectCreateNull,
    "no-set-prototype-null": noSetPrototypeNull,
  },
};
