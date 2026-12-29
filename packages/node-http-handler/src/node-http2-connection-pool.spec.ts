import type { ClientHttp2Session } from "node:http2";
import { describe, expect, it } from "vitest";

import { NodeHttp2ConnectionPool } from "./node-http2-connection-pool";

const session = (overrides: Record<string, unknown> = {}) =>
  ({
    destroyed: false,
    closed: false,
    unref() {},
    ref() {},
    socket: { destroyed: false, writable: true },
    ...overrides,
  }) as unknown as ClientHttp2Session;

describe(NodeHttp2ConnectionPool.name, () => {
  it("leases a healthy session", () => {
    const healthy = session();
    const pool = new NodeHttp2ConnectionPool([healthy]);
    expect(pool.poll()?.deref()).toBe(healthy);
  });

  it.each([
    ["closed", { closed: true }],
    ["socket destroyed", { socket: { destroyed: true, writable: false } }],
    ["socket not writable", { socket: { destroyed: false, writable: false } }],
  ])("does not lease a session with %s", (_, overrides) => {
    const healthy = session();
    const pool = new NodeHttp2ConnectionPool([session(overrides), healthy]);
    expect(pool.poll()?.deref()).toBe(healthy);
  });

  it("returns undefined when only unusable sessions remain", () => {
    const pool = new NodeHttp2ConnectionPool([session({ closed: true })]);
    expect(pool.poll()).toBeUndefined();
    expect([...pool]).toHaveLength(1);
  });
});
