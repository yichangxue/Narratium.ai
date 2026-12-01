import { LocalStorageAdapter } from "@/lib/storage/local-adapter";
import { ServerStorageAdapter, getServerConfig } from "@/lib/storage/server-adapter";
import type { StorageAdapter, StorageMode } from "@/lib/storage/types";

/**
 * 存储后端的选择点。
 *
 * 今天是「本地」独占，等 M3 把服务器端做出来后，`"server"` 分支接上 REST 实现即可，
 * 上层（6 个 operation 模块与所有页面）一行都不用改 —— 这正是这层抽象存在的理由。
 *
 * 选择存在 localStorage 而不是数据库里：因为要"读数据库之前"就得知道去哪读，
 * 而且这个值跟设备相关（同一台机器换后端是有意义的操作）。
 */

const MODE_KEY = "storageMode";

let cached: StorageAdapter | null = null;

export function getStorageMode(): StorageMode {
  if (typeof window === "undefined") return "local";
  return localStorage.getItem(MODE_KEY) === "server" ? "server" : "local";
}

/** 切换后端并清掉缓存（下次取用会重新构造适配器）。 */
export function setStorageMode(mode: StorageMode): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(MODE_KEY, mode);
  cached = null;
}

export function getStorage(): StorageAdapter {
  if (cached) return cached;

  const mode = getStorageMode();
  if (mode === "server") {
    const config = getServerConfig();
    if (!config.baseUrl || !config.token) {
      // 配置不完整时宁可炸得清楚，也不要静默退回本地——那会让用户以为数据同步了。
      throw new Error("已选择服务器存储，但还没有连接服务器（缺地址或登录令牌）。");
    }
    cached = new ServerStorageAdapter(config);
    return cached;
  }

  cached = new LocalStorageAdapter();
  return cached;
}

/** 测试用：注入一个替换实现。 */
export function __setStorageForTests(adapter: StorageAdapter | null): void {
  cached = adapter;
}

export type { StorageAdapter, StorageMode } from "@/lib/storage/types";
