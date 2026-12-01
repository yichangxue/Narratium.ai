import type { CollectionName, StorageAdapter } from "@/lib/storage/types";

/**
 * 服务器存储适配器 —— 把 M2 定义的接缝接到 `server/` 那套 REST 上。
 *
 * 与本地适配器**语义完全一致**（整集合读写 + blob 按 key），所以上层 6 个 operation
 * 模块一行都不用改：换的只是 `getStorage()` 返回哪个实现。
 *
 * 配置放在 localStorage：地址与会话令牌是"这台设备连哪台服务器"的事，不该进业务数据库。
 */

export const SERVER_BASE_URL_KEY = "serverBaseUrl";
export const SERVER_TOKEN_KEY = "serverToken";
export const SERVER_USERNAME_KEY = "serverUsername";

export function getServerConfig(): { baseUrl: string; token: string; username: string } {
  if (typeof window === "undefined") return { baseUrl: "", token: "", username: "" };
  return {
    baseUrl: (localStorage.getItem(SERVER_BASE_URL_KEY) || "").replace(/\/+$/, ""),
    token: localStorage.getItem(SERVER_TOKEN_KEY) || "",
    username: localStorage.getItem(SERVER_USERNAME_KEY) || "",
  };
}

export function saveServerConfig({ baseUrl, token, username }: { baseUrl: string; token: string; username: string }): void {
  localStorage.setItem(SERVER_BASE_URL_KEY, baseUrl.replace(/\/+$/, ""));
  localStorage.setItem(SERVER_TOKEN_KEY, token);
  localStorage.setItem(SERVER_USERNAME_KEY, username);
}

export function clearServerConfig(): void {
  localStorage.removeItem(SERVER_TOKEN_KEY);
  localStorage.removeItem(SERVER_USERNAME_KEY);
  // 保留 baseUrl：下次重新登录时不用再输一遍地址
}

export class ServerStorageError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ServerStorageError";
    this.status = status;
  }
}

export class ServerStorageAdapter implements StorageAdapter {
  readonly mode = "server" as const;

  private readonly baseUrl: string;
  private readonly token: string;

  constructor(config = getServerConfig()) {
    if (!config.baseUrl || !config.token) {
      throw new ServerStorageError("还没有连接服务器（缺地址或登录令牌）", 401);
    }
    this.baseUrl = config.baseUrl;
    this.token = config.token;
  }

  private async request(path: string, init: RequestInit = {}): Promise<Response> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          ...(init.body && typeof init.body === "string" ? { "Content-Type": "application/json" } : {}),
          Authorization: `Bearer ${this.token}`,
          ...(init.headers || {}),
        },
      });
    } catch {
      // 网络层失败（服务器没起、地址错、被墙）：给出人话，而不是 "Failed to fetch"
      throw new ServerStorageError(`连不上服务器：${this.baseUrl}`, 0);
    }

    if (response.status === 401) {
      throw new ServerStorageError("会话已过期，请重新登录服务器", 401);
    }
    if (!response.ok) {
      let detail = "";
      try {
        detail = ((await response.json()) as { error?: string }).error || "";
      } catch {
        /* 响应不是 JSON，忽略 */
      }
      throw new ServerStorageError(detail || `服务器返回 ${response.status}`, response.status);
    }
    return response;
  }

  async readCollection<T>(collection: CollectionName): Promise<T[]> {
    const response = await this.request(`/api/collections/${collection}`);
    const body = (await response.json()) as { rows?: T[] };
    return body.rows || [];
  }

  async writeCollection<T>(collection: CollectionName, rows: T[]): Promise<void> {
    await this.request(`/api/collections/${collection}`, {
      method: "PUT",
      body: JSON.stringify({ rows }),
    });
  }

  async getBlob(key: string): Promise<Blob | null> {
    try {
      const response = await this.request(`/api/blobs/${encodeURIComponent(key)}`);
      return await response.blob();
    } catch (error) {
      if (error instanceof ServerStorageError && error.status === 404) return null;
      throw error;
    }
  }

  async putBlob(key: string, blob: Blob): Promise<void> {
    await this.request(`/api/blobs/${encodeURIComponent(key)}`, { method: "PUT", body: blob });
  }

  async deleteBlob(key: string): Promise<void> {
    await this.request(`/api/blobs/${encodeURIComponent(key)}`, { method: "DELETE" });
  }

  async listBlobKeys(): Promise<string[]> {
    const response = await this.request("/api/blobs");
    const body = (await response.json()) as { keys?: string[] };
    return body.keys || [];
  }
}

// ---------- 账号（登录/注册/登出） ----------

export interface AuthResult {
  username: string;
  token: string;
}

async function authRequest(baseUrl: string, path: string, body: unknown): Promise<AuthResult> {
  const url = `${baseUrl.replace(/\/+$/, "")}${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ServerStorageError(`连不上服务器：${url}`, 0);
  }

  if (!response.ok) {
    let message = `服务器返回 ${response.status}`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload.error) message = payload.error;
    } catch {
      /* 忽略非 JSON 响应 */
    }
    throw new ServerStorageError(message, response.status);
  }

  return (await response.json()) as AuthResult;
}

export function registerOnServer(baseUrl: string, username: string, password: string): Promise<AuthResult> {
  return authRequest(baseUrl, "/api/register", { username, password });
}

export function loginToServer(baseUrl: string, username: string, password: string): Promise<AuthResult> {
  return authRequest(baseUrl, "/api/login", { username, password });
}

export async function logoutFromServer(baseUrl: string, token: string): Promise<void> {
  try {
    await fetch(`${baseUrl.replace(/\/+$/, "")}/api/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // 服务器不可达时本地也要能登出，否则用户会被卡住
  }
}

/** 探活：连接前先确认地址确实是个 Softlore 后端，避免把人话错输成地址。 */
export async function checkServerHealth(baseUrl: string): Promise<boolean> {
  try {
    const response = await fetch(`${baseUrl.replace(/\/+$/, "")}/healthz`);
    return response.ok;
  } catch {
    return false;
  }
}
