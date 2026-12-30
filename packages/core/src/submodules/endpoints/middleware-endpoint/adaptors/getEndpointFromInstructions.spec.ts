import { afterAll, afterEach, beforeEach, describe, expect, test as it, vi } from "vitest";

import { getEndpointFromInstructions } from "../../index";

describe(getEndpointFromInstructions.name, () => {
  afterAll(async () => {
    delete process.env.AWS_ENDPOINT_URL;
  });

  it("should use an externally configured endpoint without mutating the caller's config", async () => {
    process.env.AWS_ENDPOINT_URL = "https://localhost";

    const config = {
      serviceId: "service id",
      isCustomEndpoint: false,
      endpointProvider: vi.fn().mockReturnValue({ url: new URL("https://localhost") }),
    };

    await getEndpointFromInstructions(
      {},
      {
        getEndpointParameterInstructions() {
          return {};
        },
      },
      config
    );

    expect(config.endpointProvider).toHaveBeenCalledWith(
      expect.objectContaining({ isCustomEndpoint: true, serviceId: "service id" }),
      undefined
    );
    expect(config.isCustomEndpoint).toBe(false);
  });

  it("should not use externally configured endpoint if code-level endpoint was set", async () => {
    process.env.AWS_ENDPOINT_URL = "https://localhost";

    const config = {
      serviceId: "service id",
      isCustomEndpoint: true,
      endpointProvider: vi.fn().mockReturnValue(Symbol.for("endpoint")),
    };

    const endpoint = await getEndpointFromInstructions(
      {},
      {
        getEndpointParameterInstructions() {
          return {};
        },
      },
      config
    );

    expect(config.isCustomEndpoint).toBe(true);
    expect(endpoint).toBe(Symbol.for("endpoint"));
  });

  describe("logging", () => {
    beforeEach(() => {
      process.env.AWS_ENDPOINT_URL = "https://localhost";
    });

    afterEach(() => {
      delete process.env.AWS_ENDPOINT_URL;
    });

    it("should log the resolved configured endpoint", async () => {
      const debug = vi.fn();
      const config = {
        serviceId: "service id",
        isCustomEndpoint: false,
        endpointProvider: vi.fn(),
      };
      const context = { logger: { debug } };

      await getEndpointFromInstructions(
        {},
        {
          getEndpointParameterInstructions() {
            return {};
          },
        },
        config,
        context as any
      );

      expect(debug).toHaveBeenCalledWith(expect.stringContaining("resolved endpoint from config: https://localhost"));
    });
  });

  describe("stored operation parameters", () => {
    const instructions = {
      getEndpointParameterInstructions: () => instructionSet,
    };
    const instructionSet = {
      UseFIPS: { type: "builtInParams", name: "useFipsEndpoint" },
      Region: { type: "builtInParams", name: "region" },
      Mode: { type: "staticContextParams", value: "static" },
      Bucket: { type: "contextParams", name: "Bucket" },
      Items: { type: "operationContextParams", get: (input: any) => input.list?.length },
    } as const;

    const createConfig = () => {
      const useFipsEndpoint = vi.fn(async () => false);
      const region = vi.fn(async () => "us-west-2");
      const endpointProvider = vi.fn((params: any) => ({ url: new URL("https://x"), properties: { params } }));
      return {
        useFipsEndpoint,
        region,
        endpointProvider,
        isCustomEndpoint: false,
        serviceId: "svc",
        cacheEndpoints: true,
      };
    };
    const context = { commandName: "TestCommand" } as any;
    const params = (config: ReturnType<typeof createConfig>) => (config.endpointProvider.mock.calls.at(-1) as any)[0];

    it("reads client values once per operation and input values on each request", async () => {
      const config = createConfig();

      await getEndpointFromInstructions({ Bucket: "a", list: [1] }, instructions, config, context);
      await getEndpointFromInstructions({ Bucket: "b", list: [1, 2] }, instructions, config, context);

      expect(config.useFipsEndpoint).toHaveBeenCalledTimes(1);
      expect(params(config)).toMatchObject({
        UseFIPS: false,
        Region: "us-west-2",
        Mode: "static",
        Bucket: "b",
        Items: 2,
      });
    });

    it("reads the region again on each request", async () => {
      const config = createConfig();

      await getEndpointFromInstructions({ Bucket: "a" }, instructions, config, context);
      config.region.mockResolvedValue("eu-west-1");
      await getEndpointFromInstructions({ Bucket: "a" }, instructions, config, context);

      expect(params(config).Region).toEqual("eu-west-1");
    });

    it.each([
      ["reassigned", (config: any) => (config.region = async () => "eu-west-1")],
      [
        "redefined, as by the S3 region redirect",
        (config: any) => Object.defineProperty(config, "region", { value: async () => "eu-west-1" }),
      ],
    ])("reads the live region with a configured endpoint when the region is %s", async (_, change) => {
      const config = { ...createConfig(), serviceConfiguredEndpoint: async () => "https://localhost:9000" };

      await getEndpointFromInstructions({ Bucket: "a" }, instructions, config, context);
      await getEndpointFromInstructions({ Bucket: "a" }, instructions, config, context);
      change(config);
      await getEndpointFromInstructions({ Bucket: "a" }, instructions, config, context);

      expect(params(config).Region).toEqual("eu-west-1");
      expect(config.isCustomEndpoint).toBe(false);
    });

    it("keeps operations of one client apart", async () => {
      const config = createConfig();
      const other = {
        getEndpointParameterInstructions: () => ({ Bucket: { type: "contextParams", name: "B" } }) as const,
      };

      await getEndpointFromInstructions({ Bucket: "a" }, instructions, config, context);
      await getEndpointFromInstructions({ B: "x" }, other, config, { commandName: "OtherCommand" } as any);

      expect(params(config)).toMatchObject({ Bucket: "x" });
      expect(params(config).UseFIPS).toBeUndefined();
    });

    it("resolves again when the client's endpoint is replaced", async () => {
      const config: any = createConfig();
      await getEndpointFromInstructions({ Bucket: "a" }, instructions, config, context);
      config.useFipsEndpoint.mockResolvedValue(true);
      config.endpoint = async () => ({ hostname: "h", protocol: "https:", path: "/" });
      config.isCustomEndpoint = true;

      await getEndpointFromInstructions({ Bucket: "a" }, instructions, config, context);

      expect(params(config).UseFIPS).toEqual(true);
    });

    it("does not store unless cacheEndpoints is true", async () => {
      const config = { ...createConfig(), cacheEndpoints: undefined };

      await getEndpointFromInstructions({ Bucket: "a" }, instructions, config, context);
      await getEndpointFromInstructions({ Bucket: "a" }, instructions, config, context);

      expect(config.useFipsEndpoint).toHaveBeenCalledTimes(2);
      expect(Object.getOwnPropertySymbols(params(config as any))).toEqual([]);
    });

    it("does not store without a command name", async () => {
      const config = createConfig();

      await getEndpointFromInstructions({ Bucket: "a" }, instructions, config);
      await getEndpointFromInstructions({ Bucket: "a" }, instructions, config);

      expect(config.useFipsEndpoint).toHaveBeenCalledTimes(2);
    });
  });

  describe("custom endpoint headers", () => {
    const create = (cacheEndpoints: boolean | undefined = true) => {
      const endpoint = vi.fn(async () => ({
        protocol: "https:",
        hostname: "h",
        path: "/",
        headers: { "x-test": "1" },
      }));
      return {
        endpoint,
        isCustomEndpoint: true,
        cacheEndpoints,
        endpointProvider: vi.fn(() => ({ url: new URL("https://h") }) as any),
      };
    };
    const noInstructions = { getEndpointParameterInstructions: () => ({}) };

    it("merges the headers of the custom endpoint and reads the endpoint once", async () => {
      const config = create();

      const first = await getEndpointFromInstructions({}, noInstructions, config);
      await getEndpointFromInstructions({}, noInstructions, config);

      expect(first.headers).toEqual({ "x-test": ["1"] });
      expect(config.endpoint).toHaveBeenCalledTimes(1);
    });

    it("reads the endpoint on each request unless cacheEndpoints is true", async () => {
      const config = create(false);

      await getEndpointFromInstructions({}, noInstructions, config);
      await getEndpointFromInstructions({}, noInstructions, config);

      expect(config.endpoint).toHaveBeenCalledTimes(2);
    });

    it("reads the headers again when the endpoint provider is replaced", async () => {
      const config = create();
      await getEndpointFromInstructions({}, noInstructions, config);
      config.endpoint = vi.fn(async () => ({
        protocol: "https:",
        hostname: "h",
        path: "/",
        headers: { "x-test": "2" },
      }));

      const result = await getEndpointFromInstructions({}, noInstructions, config);

      expect(result.headers).toEqual({ "x-test": ["2"] });
    });
  });
});
