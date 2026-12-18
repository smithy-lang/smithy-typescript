import type { PaginationConfiguration } from "@smithy/types";
import { afterEach, describe, expect, test as it, vi } from "vitest";

import { createPaginator } from "./createPaginator";

describe(createPaginator.name, () => {
  class Client {
    private pages = 5;
    async send() {
      if (--this.pages > 0) {
        return {
          outToken: {
            outToken2: {
              outToken3: "TOKEN_VALUE",
            },
          },
        };
      }
      return {};
    }
  }
  class CommandObjectToken {
    public middlewareStack = {
      add: vi.fn(),
      addRelativeTo: vi.fn(),
    };
    public constructor(public input: any) {
      expect(input).toEqual({
        sizeToken: 100,
        inToken: {
          outToken2: {
            outToken3: "TOKEN_VALUE",
          },
        },
      });
    }
  }

  class ClientStringToken {
    private pages = 5;
    async send(command: any) {
      if (--this.pages > 0) {
        return {
          outToken: command.input.inToken,
        };
      }
      return {};
    }
  }
  class CommandStringToken {
    public middlewareStack = {
      add: vi.fn(),
      addRelativeTo: vi.fn(),
    };
    public constructor(public input: any) {
      expect(input).toEqual({
        sizeToken: 100,
        inToken: "TOKEN_VALUE",
      });
    }
  }

  afterEach(() => {
    vi.resetAllMocks();
  });

  it("should create a paginator", async () => {
    const paginate = createPaginator<PaginationConfiguration, { inToken?: string }, { outToken: string }>(
      Client,
      CommandObjectToken,
      "inToken",
      "outToken",
      "sizeToken"
    );

    let pages = 0;

    for await (const page of paginate(
      {
        client: new Client() as any,
        pageSize: 100,
        startingToken: {
          outToken2: {
            outToken3: "TOKEN_VALUE",
          },
        },
      },
      {}
    )) {
      pages += 1;
      if (pages === 5) {
        expect(page.outToken).toBeUndefined();
      } else {
        expect(page.outToken).toEqual({
          outToken2: {
            outToken3: "TOKEN_VALUE",
          },
        });
      }
    }

    expect(pages).toEqual(5);
  });

  it("should prioritize token set in paginator config, fallback to token set in input parameters", async () => {
    class CommandExpectPaginatorConfigToken {
      public constructor(public input: any) {
        expect(input).toMatchObject({
          inToken: "abc",
        });
      }
    }
    class CommandExpectOperationInputToken {
      public constructor(public input: any) {
        expect(input).toMatchObject({
          inToken: "xyz",
        });
      }
    }
    {
      const paginate = createPaginator<
        PaginationConfiguration,
        { inToken?: string; sizeToken?: number },
        { outToken: string }
      >(ClientStringToken, CommandExpectPaginatorConfigToken, "inToken", "outToken", "sizeToken");

      let pages = 0;
      const client = new ClientStringToken() as any;

      for await (const page of paginate(
        {
          client,
          startingToken: "abc",
        },
        {
          inToken: "xyz",
        }
      )) {
        pages += 1;
        expect(page).toBeDefined();
      }

      expect(pages).toEqual(5);
    }
    {
      const paginate = createPaginator<
        PaginationConfiguration,
        { inToken?: string; sizeToken?: number },
        { outToken: string }
      >(ClientStringToken, CommandExpectOperationInputToken, "inToken", "outToken", "sizeToken");

      let pages = 0;
      const client = new ClientStringToken() as any;

      for await (const page of paginate(
        {
          client,
        },
        {
          inToken: "xyz",
        }
      )) {
        pages += 1;
        expect(page).toBeDefined();
      }

      expect(pages).toEqual(5);
    }
  });

  it("should prioritize page size set in operation input, fallback to page size set in paginator config (inverted from token priority)", async () => {
    class CommandExpectPaginatorPageSize {
      public constructor(public input: any) {
        expect(input).toMatchObject({
          sizeToken: 100,
        });
      }
    }
    class CommandExpectOperationInputPageSize {
      public constructor(public input: any) {
        expect(input).toMatchObject({
          sizeToken: 99,
        });
      }
    }
    {
      const paginate = createPaginator<
        PaginationConfiguration,
        { inToken?: string; sizeToken?: number },
        { outToken: string }
      >(ClientStringToken, CommandExpectPaginatorPageSize, "inToken", "outToken", "sizeToken");

      let pages = 0;
      const client = new ClientStringToken() as any;

      for await (const page of paginate(
        {
          client,
          pageSize: 100,
        },
        {
          inToken: "abc",
        }
      )) {
        pages += 1;
        expect(page).toBeDefined();
      }

      expect(pages).toEqual(5);
    }
    {
      const paginate = createPaginator<
        PaginationConfiguration,
        { inToken?: string; sizeToken?: number },
        { outToken: string }
      >(ClientStringToken, CommandExpectOperationInputPageSize, "inToken", "outToken", "sizeToken");

      let pages = 0;
      const client = new ClientStringToken() as any;

      for await (const page of paginate(
        {
          client,
          pageSize: 100,
        },
        {
          sizeToken: 99,
          inToken: "abc",
        }
      )) {
        pages += 1;
        expect(page).toBeDefined();
      }

      expect(pages).toEqual(5);
    }
  });

  it("should have the correct AsyncGenerator.TNext type", async () => {
    const paginate = createPaginator<
      PaginationConfiguration,
      { inToken?: string; sizeToken: number },
      {
        outToken: string;
      }
    >(ClientStringToken, CommandStringToken, "inToken", "outToken.outToken2.outToken3", "sizeToken");
    const asyncGenerator = paginate(
      { client: new ClientStringToken() as any },
      { inToken: "TOKEN_VALUE", sizeToken: 100 }
    );

    const { value, done } = await asyncGenerator.next();
    expect(value?.outToken).toBeTypeOf("string");
    expect(done).toBe(false);
  });

  it("should handle deep paths", async () => {
    const paginate = createPaginator<
      PaginationConfiguration,
      { inToken?: string },
      {
        outToken: {
          outToken2: {
            outToken3: string;
          };
        };
      }
    >(Client, CommandStringToken, "inToken", "outToken.outToken2.outToken3", "sizeToken");

    let pages = 0;

    for await (const page of paginate(
      {
        client: new Client() as any,
        pageSize: 100,
        startingToken: "TOKEN_VALUE",
      },
      {}
    )) {
      pages += 1;
      if (pages === 5) {
        expect(page.outToken).toBeUndefined();
      } else {
        expect(page.outToken.outToken2.outToken3).toEqual("TOKEN_VALUE");
      }
    }

    expect(pages).toEqual(5);
  });

  it("should allow modification of the instantiated command", async () => {
    const paginate = createPaginator<PaginationConfiguration, { inToken?: string }, { outToken: string }>(
      Client,
      CommandObjectToken,
      "inToken",
      "outToken",
      "sizeToken"
    );

    let pages = 0;
    const client: any = new Client();
    vi.spyOn(client, "send");
    const config = {
      client,
      pageSize: 100,
      startingToken: {
        outToken2: {
          outToken3: "TOKEN_VALUE",
        },
      },
      withCommand(command) {
        command.middlewareStack.add((next) => (args) => next(args));
        command.middlewareStack.addRelativeTo((next: any) => (args: any) => next(args), {
          toMiddleware: "",
          relation: "before",
        });
        expect(command.middlewareStack.add).toHaveBeenCalledTimes(1);
        expect(command.middlewareStack.addRelativeTo).toHaveBeenCalledTimes(1);
        return command;
      },
    } as Parameters<typeof paginate>[0];
    vi.spyOn(config, "withCommand");

    for await (const page of paginate(config, {})) {
      pages += 1;
      if (pages === 5) {
        expect(page.outToken).toBeUndefined();
      } else {
        expect(page.outToken).toEqual({
          outToken2: {
            outToken3: "TOKEN_VALUE",
          },
        });
      }
    }

    expect(pages).toEqual(5);
    expect(client.send).toHaveBeenCalledTimes(5);
    expect(config.withCommand).toHaveBeenCalledTimes(5);
    expect(config.withCommand).toHaveBeenCalledWith(expect.any(CommandObjectToken));
  });
});

describe("createPaginator items()", () => {
  class ItemsCommand {
    public constructor(public input: any) {}
  }
  const clientOf = (...pages: any[]): any => {
    class ItemsClient {
      public calls = 0;
      async send() {
        return pages[this.calls++];
      }
    }
    return new ItemsClient();
  };
  const paginatorFor = (client: any, itemsPath: string) =>
    createPaginator<PaginationConfiguration, { inToken?: string }, any, any>(
      client.constructor,
      ItemsCommand,
      "inToken",
      "outToken",
      undefined,
      itemsPath
    );
  const collect = async <T>(gen: AsyncIterable<T>): Promise<T[]> => {
    const out: T[] = [];
    for await (const item of gen) {
      out.push(item);
    }
    return out;
  };

  it("yields list elements across pages", async () => {
    const client = clientOf({ items: [1, 2], outToken: "a" }, { items: [3] });
    expect(await collect(paginatorFor(client, "items")({ client }, {}).items())).toEqual([1, 2, 3]);
  });

  it("resolves a nested path", async () => {
    const client = clientOf({ a: { b: ["x"] }, outToken: "t" }, { a: { b: ["y"] } });
    expect(await collect(paginatorFor(client, "a.b")({ client }, {}).items())).toEqual(["x", "y"]);
  });

  it("skips pages with a missing, null or empty items member", async () => {
    const client = clientOf(
      { items: [1], outToken: "a" },
      { outToken: "b" },
      { items: null, outToken: "c" },
      { items: [], outToken: "d" },
      { items: [2] }
    );
    expect(await collect(paginatorFor(client, "items")({ client }, {}).items())).toEqual([1, 2]);
  });

  it("yields [key, value] entries for a map", async () => {
    const client = clientOf({ items: { a: 1, b: null }, outToken: "t" }, { items: { c: 3 } });
    expect(await collect(paginatorFor(client, "items")({ client }, {}).items())).toEqual([
      ["a", 1],
      ["b", null],
      ["c", 3],
    ]);
  });

  it("stops requesting pages when the consumer breaks", async () => {
    const client = clientOf({ items: [1, 2], outToken: "a" }, { items: [3] });
    for await (const _ of paginatorFor(client, "items")({ client }, {}).items()) {
      break;
    }
    expect(client.calls).toBe(1);
  });

  it("continues from the current page when pages were already read", async () => {
    const client = clientOf({ items: [1], outToken: "a" }, { items: [2], outToken: "b" }, { items: [3] });
    const paginator = paginatorFor(client, "items")({ client }, {});
    await paginator.next();
    expect(await collect(paginator.items())).toEqual([2, 3]);
  });

  it("still yields pages", async () => {
    const client = clientOf({ items: [1], outToken: "a" }, { items: [2] });
    const pages = await collect(paginatorFor(client, "items")({ client }, {}));
    expect(pages.map((p: any) => p.items)).toEqual([[1], [2]]);
  });

  it("has no items() without an items path", async () => {
    const client = clientOf({});
    const paginate = createPaginator(client.constructor, ItemsCommand, "inToken", "outToken");
    expect("items" in paginate({ client } as any, {})).toBe(false);
  });
});
