import { COLLECTIONS, type StorageAdapter } from "@/lib/storage/types";

/**
 * 把一个存储后端的内容整体复制到另一个。
 *
 * 用途：用户之前一直在本地用（浏览器 IndexedDB），现在想换成服务器，但**不想丢掉旧数据**。
 *
 * 两个刻意的设计：
 *  1. **只复制，不删除源**。搬完本地那份还在——用户确认服务器上一切正常之后再自己清，
 *     比"迁移脚本顺手删了源"安全得多（这类工具最怕半路失败还清了两边）。
 *  2. **逐集合报告进度与失败**。某个集合写失败（比如某个角色的对话树太大）不该让整次
 *     迁移前功尽弃，所以在结果里记录每一段的成败，让用户知道漏了什么。
 */

export interface MigrationProgress {
  phase: "collections" | "blobs";
  item: string;
  index: number;
  total: number;
}

export interface MigrationError {
  item: string;
  message: string;
}

export interface MigrationResult {
  collections: { copied: number; rows: number };
  blobs: { copied: number };
  errors: MigrationError[];
}

export async function copyStorage(
  source: StorageAdapter,
  target: StorageAdapter,
  onProgress?: (progress: MigrationProgress) => void,
): Promise<MigrationResult> {
  const result: MigrationResult = {
    collections: { copied: 0, rows: 0 },
    blobs: { copied: 0 },
    errors: [],
  };

  for (const [index, name] of COLLECTIONS.entries()) {
    onProgress?.({ phase: "collections", item: name, index, total: COLLECTIONS.length });
    try {
      const rows = await source.readCollection<unknown>(name);
      if (rows.length > 0) {
        await target.writeCollection(name, rows);
        result.collections.copied += 1;
        result.collections.rows += rows.length;
      }
    } catch (error) {
      result.errors.push({ item: name, message: error instanceof Error ? error.message : String(error) });
    }
  }

  let keys: string[] = [];
  try {
    keys = await source.listBlobKeys();
  } catch (error) {
    result.errors.push({ item: "blob-list", message: error instanceof Error ? error.message : String(error) });
  }

  for (const [index, key] of keys.entries()) {
    onProgress?.({ phase: "blobs", item: key, index, total: keys.length });
    try {
      const blob = await source.getBlob(key);
      if (blob) {
        await target.putBlob(key, blob);
        result.blobs.copied += 1;
      }
    } catch (error) {
      result.errors.push({ item: key, message: error instanceof Error ? error.message : String(error) });
    }
  }

  return result;
}
