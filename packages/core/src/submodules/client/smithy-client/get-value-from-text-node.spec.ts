import { describe, expect, test as it } from "vitest";

import { getValueFromTextNode } from "./get-value-from-text-node";

describe("getValueFromTextNode", () => {
  const valueInsideTextNode = "valueInsideTextNode";

  it("doesn't modify object if #text is absent", () => {
    const input = {
      key: "value",
      keyObj: {
        keyInsideObj: "valueInsideObj",
      },
    };
    const output = getValueFromTextNode(input);
    expect(output).toBe(input);
  });

  it("populates key with value in #text at first level", () => {
    const input = {
      key: "value",
      keyWithoutTextNode: {
        key: "value",
      },
      keyWithTextNode: {
        "#text": valueInsideTextNode,
      },
    };
    const output = getValueFromTextNode(input);
    expect(output.key).toBe(input.key);
    expect(output.keyWithoutTextNode).toBe(input.keyWithoutTextNode);
    expect(output.keyWithTextNode).toBe(valueInsideTextNode);
  });

  it("populates key with value in #text at second level", () => {
    const input = {
      key: "value",
      keyWithoutTextNodeAtAnyLevel: {
        keyObj: {
          key: "value",
        },
      },
      keyWithTextNodeAtLevel2: {
        keyWithTextNode: {
          "#text": valueInsideTextNode,
        },
      },
    };
    const output = getValueFromTextNode(input);
    expect(output.key).toBe(input.key);
    expect(output.keyWithoutTextNodeAtAnyLevel).toBe(input.keyWithoutTextNodeAtAnyLevel);
    expect(output.keyWithTextNodeAtLevel2.keyWithTextNode).toBe(valueInsideTextNode);
  });

  it("can be called on null proto objects", () => {
    const nullObject = Object.create(null);

    const keyWithTextNode = Object.create(null);
    keyWithTextNode["#text"] = valueInsideTextNode;

    const keyWithoutTextNode = Object.create(null);
    keyWithoutTextNode.key = "value";

    nullObject.key = "value";
    nullObject.keyWithoutTextNode = keyWithoutTextNode;
    nullObject.keyWithTextNode = keyWithTextNode;

    expect(getValueFromTextNode(nullObject)).toEqual({
      key: "value",
      keyWithTextNode: "valueInsideTextNode",
      keyWithoutTextNode: {
        key: "value",
      },
    });
  });

  it("populates values inside arrays", () => {
    const input = { list: ["a", { "#text": "b", attr: "x" }, { key: { "#text": "c" } }, ""] };
    expect(getValueFromTextNode(input)).toEqual({ list: ["a", "b", { key: "c" }, ""] });
  });

  it("preserves nested null and undefined values and unwraps later siblings", () => {
    const input = { missing: null, list: [undefined, { "#text": "ok" }] };
    expect(getValueFromTextNode(input)).toStrictEqual({ missing: null, list: [undefined, "ok"] });
  });

  it("populates key with an empty #text", () => {
    expect(getValueFromTextNode({ key: { "#text": "", attr: "x" } })).toEqual({ key: "" });
  });

  it("modifies nested objects in place", () => {
    const nested = { key: { "#text": valueInsideTextNode } };
    const input = { nested };
    expect(getValueFromTextNode(input)).toBe(input);
    expect(input.nested).toBe(nested);
    expect(nested.key).toBe(valueInsideTextNode);
  });

  it("does not replace the given object itself", () => {
    const input = { "#text": valueInsideTextNode, attr: "x" };
    expect(getValueFromTextNode(input)).toEqual({ "#text": valueInsideTextNode, attr: "x" });
  });

  it.each(["", "text", 1, null, undefined])("returns %j as is", (value) => {
    expect(getValueFromTextNode(value)).toBe(value);
  });
});
