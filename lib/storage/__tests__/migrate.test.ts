import { describe, expect, it } from "vitest";
import { copyStorage } from "@/lib/storage/migrate";
import type { CollectionName, StorageAdapter } from "@/lib/storage/types";

/** 内存适配器：迁移逻辑只依赖接口，所以不需要真 IndexedDB 就能测。 */
class MemoryAdapter implements StorageAdapter {
  readonly mode = "local" as const;
  collections = new Map<CollectionName, unknown[]>();
  blobs = new Map<string, Blob>();
  failOn?: string;

  async readCollection<T>(name: CollectionName): Promise<T[]> {
    if (this.failOn === name) throw new Error(`boom: ${name}`);
    return (this.collections.get(name) as T[]) || [];
  }

  async writeCollection<T>(name: CollectionName, rows: T[]): Promise<void> {
    if (this.failOn === name) throw new Error(`boom write: ${name}`);
    this.collections.set(name, rows);
  }

  async getBlob(key: string): Promise<Blob | null> {
    return this.blobs.get(key) ?? null;
  }

  async putBlob(key: string, blob: Blob): Promise<void> {
    this.blobs.set(key, blob);
  }

  async deleteBlob(key: string): Promise<void> {
    this.blobs.delete(key);
  }

  async listBlobKeys(): Promise<string[]> {
    return [...this.blobs.keys()];
  }
}

describe("copyStorage", () => {
  it("复制所有非空集合与全部 blob", async () => {
    const source = new MemoryAdapter();
    source.collections.set("characters_record", [{ id: "a" }, { id: "b" }]);
    source.collections.set("world_book", [{ characterId: "a" }]);
    source.blobs.set("a.png", new Blob(["a"]));
    source.blobs.set("b.png", new Blob(["b"]));

    const target = new MemoryAdapter();
    const result = await copyStorage(source, target);

    expect(result.collections.copied).toBe(2);
    expect(result.collections.rows).toBe(3);
    expect(result.blobs.copied).toBe(2);
    expect(result.errors).toEqual([]);
    expect(target.collections.get("characters_record")).toEqual([{ id: "a" }, { id: "b" }]);
    expect(await target.getBlob("b.png")).not.toBeNull();
  });

  it("空集合不写目标（避免覆盖成空数组）", async () => {
    const source = new MemoryAdapter();
    const target = new MemoryAdapter();
    target.collections.set("preset_data", [{ keep: true }]);

    await copyStorage(source, target);

    expect(target.collections.get("preset_data")).toEqual([{ keep: true }]);
  });

  it("不删除源数据（迁移失败也不该丢东西）", async () => {
    const source = new MemoryAdapter();
    source.collections.set("characters_record", [{ id: "a" }]);
    const target = new MemoryAdapter();
    target.failOn = "characters_record";

    const result = await copyStorage(source, target);

    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].item).toBe("characters_record");
    expect(source.collections.get("characters_record")).toEqual([{ id: "a" }]);
  });

  it("单段失败不影响其它段", async () => {
    const source = new MemoryAdapter();
    source.collections.set("characters_record", [{ id: "a" }]);
    source.collections.set("regex_scripts", [{ x: 1 }]);
    const target = new MemoryAdapter();
    target.failOn = "characters_record";

    const result = await copyStorage(source, target);

    expect(result.collections.copied).toBe(1);
    expect(target.collections.get("regex_scripts")).toEqual([{ x: 1 }]);
    expect(result.errors).toHaveLength(1);
  });

  it("报告进度：集合与 blob 两阶段都覆盖", async () => {
    const source = new MemoryAdapter();
    source.collections.set("characters_record", [{ id: "a" }]);
    source.blobs.set("a.png", new Blob(["a"]));

    const seen: string[] = [];
    await copyStorage(source, new MemoryAdapter(), (progress) => seen.push(progress.phase));

    expect(seen).toContain("collections");
    expect(seen).toContain("blobs");
  });
});
