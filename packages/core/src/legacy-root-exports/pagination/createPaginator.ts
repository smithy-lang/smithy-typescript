import type { Client, Command, ItemsPaginator, PaginationConfiguration, Paginator } from "@smithy/types";

/**
 * @internal
 */
const makePagedClientRequest = async <ClientType extends Client<any, any, any>, InputType, OutputType>(
  CommandCtor: any,
  client: ClientType,
  input: InputType,
  withCommand: (command: Command<any, any, any, any, any>) => typeof command | undefined = (_) => _,
  ...args: any[]
): Promise<OutputType> => {
  let command = new CommandCtor(input);
  command = withCommand(command) ?? command;
  return await client.send(command, ...args);
};

/**
 * Creates a paginator.
 *
 * @internal
 */
export function createPaginator<
  PaginationConfigType extends PaginationConfiguration,
  InputType extends object,
  OutputType extends object,
>(
  ClientCtor: any,
  CommandCtor: any,
  inputTokenName: string,
  outputTokenName: string,
  pageSizeTokenName?: string
): (config: PaginationConfigType, input: InputType, ...additionalArguments: any[]) => Paginator<OutputType>;
/**
 * Creates a paginator with an `items()` method that yields the items at `itemsPath`.
 *
 * @internal
 */
export function createPaginator<
  PaginationConfigType extends PaginationConfiguration,
  InputType extends object,
  OutputType extends object,
  ItemType,
>(
  ClientCtor: any,
  CommandCtor: any,
  inputTokenName: string,
  outputTokenName: string,
  pageSizeTokenName: string | undefined,
  itemsPath: string
): (
  config: PaginationConfigType,
  input: InputType,
  ...additionalArguments: any[]
) => ItemsPaginator<OutputType, ItemType>;
export function createPaginator<
  PaginationConfigType extends PaginationConfiguration,
  InputType extends object,
  OutputType extends object,
  ItemType,
>(
  ClientCtor: any,
  CommandCtor: any,
  inputTokenName: string,
  outputTokenName: string,
  pageSizeTokenName?: string,
  itemsPath?: string
):
  | ((config: PaginationConfigType, input: InputType, ...additionalArguments: any[]) => Paginator<OutputType>)
  | ((
      config: PaginationConfigType,
      input: InputType,
      ...additionalArguments: any[]
    ) => ItemsPaginator<OutputType, ItemType>) {
  const paginatePages = async function* paginateOperation(
    config: PaginationConfigType,
    input: InputType,
    ...additionalArguments: any[]
  ): Paginator<OutputType> {
    const _input = input as any;
    // for legacy reasons this coalescing order is inverted from that of pageSize.
    let token: any = config.startingToken ?? _input[inputTokenName];
    let hasNext = true;
    let page: OutputType;

    while (hasNext) {
      _input[inputTokenName] = token;
      if (pageSizeTokenName) {
        _input[pageSizeTokenName] = _input[pageSizeTokenName] ?? config.pageSize;
      }
      if (config.client instanceof ClientCtor) {
        page = await makePagedClientRequest(
          CommandCtor,
          config.client,
          input,
          config.withCommand,
          ...additionalArguments
        );
      } else {
        throw new Error(`Invalid client, expected instance of ${ClientCtor.name}`);
      }
      yield page;
      const prevToken = token;
      token = get(page, outputTokenName);
      hasNext = !!(token && (!config.stopOnSameToken || token !== prevToken));
    }
    return undefined;
  };
  if (!itemsPath) {
    return paginatePages;
  }
  return function paginateOperation(
    config: PaginationConfigType,
    input: InputType,
    ...additionalArguments: any[]
  ): ItemsPaginator<OutputType, ItemType> {
    const pages = paginatePages(config, input, ...additionalArguments);
    return Object.assign(pages, {
      items: () => paginateItems(pages, itemsPath),
    });
  };
}

/**
 * @internal
 */
async function* paginateItems(pages: Paginator<any>, itemsPath: string): Paginator<any> {
  for await (const page of pages) {
    const items = get(page, itemsPath);
    if (Array.isArray(items)) {
      yield* items;
    } else if (items && typeof items === "object") {
      yield* Object.entries(items);
    }
  }
  return undefined;
}

/**
 * @internal
 */
const get = (fromObject: any, path: string): any => {
  let cursor = fromObject;
  const pathComponents = path.split(".");
  for (const step of pathComponents) {
    if (!cursor || typeof cursor !== "object") {
      return undefined;
    }
    cursor = cursor[step];
  }
  return cursor;
};
