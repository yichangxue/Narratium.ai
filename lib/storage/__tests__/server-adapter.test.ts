// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ServerStorageAdapter,
  ServerStorageError,
  checkServerHealth,
  loginToServer,
  registerOnServer,
} from "@/lib/storage/server-adapter";

/**
 * 服务器适配器测试：用假 fetch 断言「发什么请求、怎么解读响应、失败怎么报」。
 * 真机行为（CORS、鉴权、落盘）由 server/test/api.test.mjs 负责，两者互补。
 */

const config = { baseUrl: "http://server.test", token: "tok", username: "alice" };

function mockFetch(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const spy = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) =>
    handler(String(input), init),
  );
  vi.stubGlobal("fetch", spy);
  return spy;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ServerStorageAdapter", () => {
  it("读集合发 GET 并带上 Bearer 令牌", async () => {
    const spy = mockFetch(() => new Response(JSON.stringify({ rows: [{ id: "a" }] }), { status: 200 }));

    const adapter = new ServerStorageAdapter(config);
    await expect(adapter.readCollection("characters_record")).resolves.toEqual([{ id: "a" }]);

    const [url, init] = spy.mock.calls[0]!;
    expect(String(url)).toBe("http://server.test/api/collections/characters_record");
    expect((init!.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });

  it("空响应体时把 rows 兜成空数组", async () => {
    mockFetch(() => new Response(JSON.stringify({}), { status: 200 }));
    const adapter = new ServerStorageAdapter(config);
    await expect(adapter.readCollection("world_book")).resolves.toEqual([]);
  });

  it("写集合发 PUT 且 body 是 {rows}", async () => {
    const spy = mockFetch(() => new Response(null, { status: 204 }));

    const adapter = new ServerStorageAdapter(config);
    await adapter.writeCollection("characters_record", [{ id: "x" }]);

    const [url, init] = spy.mock.calls[0]!;
    expect(String(url)).toContain("/api/collections/characters_record");
    expect(init!.method).toBe("PUT");
    expect(JSON.parse(String(init!.body))).toEqual({ rows: [{ id: "x" }] });
    expect((init!.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
  });

  it("401 报成「会话已过期」，而不是笼统的失败", async () => {
    mockFetch(() => new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }));
    const adapter = new ServerStorageAdapter(config);
    await expect(adapter.readCollection("characters_record")).rejects.toThrow(/会话已过期/);
  });

  it("网络失败报成「连不上服务器」并带上地址", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }));
    const adapter = new ServerStorageAdapter(config);
    await expect(adapter.readCollection("characters_record")).rejects.toThrow(/连不上服务器：http:\/\/server\.test/);
  });

  it("blob 404 视为不存在（null）而不是异常", async () => {
    mockFetch(() => new Response(JSON.stringify({ error: "not found" }), { status: 404 }));
    const adapter = new ServerStorageAdapter(config);
    await expect(adapter.getBlob("missing.png")).resolves.toBeNull();
  });

  it("缺配置时构造即失败", () => {
    expect(() => new ServerStorageAdapter({ baseUrl: "", token: "", username: "" })).toThrow(ServerStorageError);
  });
});

describe("auth helpers", () => {
  it("登录成功返回 token", async () => {
    mockFetch(() => new Response(JSON.stringify({ username: "alice", token: "t1" }), { status: 200 }));
    await expect(loginToServer("http://server.test", "alice", "pw")).resolves.toEqual({
      username: "alice",
      token: "t1",
    });
  });

  it("服务端错误信息透传（比如用户名已存在）", async () => {
    mockFetch(() => new Response(JSON.stringify({ error: "用户名已存在" }), { status: 409 }));
    await expect(registerOnServer("http://server.test", "alice", "pw")).rejects.toThrow("用户名已存在");
  });

  it("healthz 不可达时返回 false 而不是抛错", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }));
    await expect(checkServerHealth("http://server.test")).resolves.toBe(false);
  });
});
