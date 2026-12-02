import { TypeRegistry } from "@smithy/core/schema";
import type { StaticErrorSchema, StaticOperationSchema } from "@smithy/types";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createDefaultSerdeContext } from "../service-handler/serdeContext";
import { AwsJsonRpcServerProtocol } from "./layer-2-protocols/AwsJsonRpcServerProtocol";
import { AwsRestJsonServerProtocol } from "./layer-2-protocols/AwsRestJsonServerProtocol";

const namespace = "smithy.test.errorRegistry";
const name = "ItemUnavailable";
const message = "Item unavailable";
const operation = [9, namespace, "OrderItem", 0, "unit", "unit"] satisfies StaticOperationSchema;

function makeItemErrorClass() {
  return class ItemUnavailable extends Error {
    static readonly shapeId = `${namespace}#${name}`;
    override readonly name = name;
    readonly $fault = "client";
    readonly itemName = "notebook";
    readonly quantity = 3;
  };
}

const CatalogError = makeItemErrorClass();
const InventoryError = makeItemErrorClass();
const sharedRegistry = TypeRegistry.for(namespace);
const catalogRegistry = new TypeRegistry(namespace);
const inventoryRegistry = new TypeRegistry(namespace);
const catalogSchema = [
  -3,
  namespace,
  name,
  { error: "client", httpError: 409 },
  ["message", "itemName"],
  [0, 0],
] satisfies StaticErrorSchema;
const inventorySchema = [
  -3,
  namespace,
  name,
  { error: "client", httpError: 422 },
  ["message", "quantity"],
  [0, 1],
] satisfies StaticErrorSchema;

const registerCatalog = () => catalogRegistry.registerError(catalogSchema, CatalogError);
const registerInventory = () => inventoryRegistry.registerError(inventorySchema, InventoryError);
const decodeBody = (body: Uint8Array) => JSON.parse(new TextDecoder().decode(body));

describe("server error registry selection", () => {
  const context = createDefaultSerdeContext();
  let protocol: AwsRestJsonServerProtocol;

  beforeEach(() => {
    protocol = new AwsRestJsonServerProtocol({ defaultNamespace: namespace });
    protocol.setSerdeContext(context);
  });

  afterEach(() => {
    catalogRegistry.clear();
    inventoryRegistry.clear();
    sharedRegistry.clear();
  });

  it.each([
    ["catalog", registerCatalog, registerInventory],
    ["inventory", registerInventory, registerCatalog],
  ] as const)("uses the serving registry when %s registers first", async (_, registerFirst, registerSecond) => {
    registerFirst();
    registerSecond();

    const catalog = await protocol.serializeResponse(operation, context, new InventoryError(message), [
      catalogRegistry,
    ]);
    expect(catalog.statusCode).toBe(409);
    expect(decodeBody(catalog.body)).toEqual({ message, itemName: "notebook" });

    const inventory = await protocol.serializeResponse(operation, context, new CatalogError(message), [
      inventoryRegistry,
    ]);
    expect(inventory.statusCode).toBe(422);
    expect(decodeBody(inventory.body)).toEqual({ message, quantity: 3 });
  });

  it("uses the modeled name for REST and AWS JSON errors declared outside the service namespace", async () => {
    registerCatalog();
    const error = Object.assign(new CatalogError(message), { name: "Unavailable" });
    const defaultNamespace = "smithy.example.store";

    const rest = await protocol.serializeResponse(operation, context, error, [catalogRegistry]);
    expect(rest.headers["x-amzn-errortype"]).toBe(name);
    for (const isVersion1_1 of [false, true]) {
      const aws = new AwsJsonRpcServerProtocol({ defaultNamespace, isVersion1_1 });
      aws.setSerdeContext(context);
      const response = await aws.serializeResponse(operation, context, error, [catalogRegistry]);
      expect(decodeBody(response.body).__type).toBe(isVersion1_1 ? name : CatalogError.shapeId);
    }
  });

  it("ignores a shape registered only by another package in the same namespace", async () => {
    class OutOfStock extends Error {
      static readonly shapeId = `${namespace}#OutOfStock`;
      override readonly name = "OutOfStock";
      readonly $fault = "client";
      readonly quantity = 3;
    }
    inventoryRegistry.registerError([-3, namespace, "OutOfStock", { httpError: 409 }, ["quantity"], [1]], OutOfStock);
    // The shared registry also receives the inventory package's registration.
    expect(sharedRegistry.getSchema(OutOfStock.shapeId)).toBe(inventoryRegistry.getSchema(OutOfStock.shapeId));

    const response = await protocol.serializeResponse(operation, context, new OutOfStock(message), [catalogRegistry]);
    expect(response.statusCode).toBe(400);
    expect(decodeBody(response.body)).toEqual({ message });
  });

  it("uses the generic response when the service supplies an empty registry list", async () => {
    registerInventory();

    const response = await protocol.serializeResponse(operation, context, new InventoryError(message), []);
    expect(response.statusCode).toBe(400);
    expect(decodeBody(response.body)).toEqual({ message });
  });

  it("uses the registered error class when the caller omits the registry list", async () => {
    registerCatalog();
    registerInventory();

    const catalog = await protocol.serializeResponse(operation, context, new CatalogError(message));
    expect(catalog.statusCode).toBe(409);
    expect(decodeBody(catalog.body)).toEqual({ message, itemName: "notebook" });

    const inventory = await protocol.serializeResponse(operation, context, new InventoryError(message));
    expect(inventory.statusCode).toBe(422);
    expect(decodeBody(inventory.body)).toEqual({ message, quantity: 3 });
  });
});
