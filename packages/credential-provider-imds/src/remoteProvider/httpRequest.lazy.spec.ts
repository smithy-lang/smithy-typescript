import { expect, test as it, vi } from "vitest";

const loadHttp = vi.hoisted(() => vi.fn());

vi.mock("node:http", () => {
  loadHttp();
  const request = () => {
    throw new Error("request called");
  };
  return { request, default: { request } };
});

it("does not load node:http until a request is made", async () => {
  const { httpRequest } = await import("../index");
  expect(loadHttp).not.toHaveBeenCalled();

  await expect(httpRequest({ hostname: "localhost" })).rejects.toThrow("request called");
  expect(loadHttp).toHaveBeenCalledTimes(1);
});
