// @vitest-environment node
import { describe, expect, it } from "vitest";
import "fake-indexeddb/auto";
import { LocalStorageAdapter } from "@/lib/storage/local-adapter";

/**
 * 适配器契约测试。
 *
 * 这层抽象的全部价值在于「换实现不改语义」，所以这里只断言**语义**，不碰实现细节。
 * 以后写 ServerStorageAdapter 时，同一组用例应当原样通过 —— 那才是"可替换"的证据。
 *
 * 每个用例用独立库名：既互不干扰，也避免 `deleteDatabase` 被上一个还开着的连接阻塞
 * （踩过：用完就删库，结果删库卡住、后续用例全部超时）。
 */

let seq = 0;
const freshAdapter = () =>
  new LocalStorageAdapter(`CharacterAppDB-test-${Date.now()}-${seq++}`);

describe("LocalStorageAdapter", () => {
  it("读未初始化的集合返回空数组", async () => {
    const storage = freshAdapter();
    await expect(storage.readCollection("characters_record")).resolves.toEqual([]);
  });

  it("写入后能原样读回", async () => {
    const storage = freshAdapter();
    const rows = [{ id: "char_1", name: "小夜" }, { id: "char_2", name: "阿岚" }];

    await storage.writeCollection("characters_record", rows);

    await expect(storage.readCollection("characters_record")).resolves.toEqual(rows);
  });

  it("写入是整体覆盖，不是追加", async () => {
    const storage = freshAdapter();
    await storage.writeCollection("characters_record", [{ id: "a" }, { id: "b" }]);
    await storage.writeCollection("characters_record", [{ id: "c" }]);

    await expect(storage.readCollection("characters_record")).resolves.toEqual([{ id: "c" }]);
  });

  it("不同集合互不干扰", async () => {
    const storage = freshAdapter();
    await storage.writeCollection("characters_record", [{ id: "char" }]);
    await storage.writeCollection("world_book", [{ characterId: "char", entries: {} }]);

    await expect(storage.readCollection("characters_record")).resolves.toEqual([{ id: "char" }]);
    await expect(storage.readCollection("world_book")).resolves.toEqual([
      { characterId: "char", entries: {} },
    ]);
  });

  it("新实例能读到旧实例写的数据（持久化，不是内存缓存）", async () => {
    const dbName = `CharacterAppDB-test-${Date.now()}-${seq++}`;
    await new LocalStorageAdapter(dbName).writeCollection("regex_scripts", [
      { ownerId: "char", scripts: { a: 1 } },
    ]);

    await expect(new LocalStorageAdapter(dbName).readCollection("regex_scripts")).resolves.toEqual([
      { ownerId: "char", scripts: { a: 1 } },
    ]);
  });

  it("blob 的写入 / 读取 / 列举 / 删除", async () => {
    const storage = freshAdapter();
    const avatar = new Blob(["fake-png-bytes"], { type: "image/png" });

    await storage.putBlob("char_1.png", avatar);
    const loaded = await storage.getBlob("char_1.png");
    expect(loaded).toBeInstanceOf(Blob);
    expect(await loaded!.text()).toBe("fake-png-bytes");

    await expect(storage.listBlobKeys()).resolves.toEqual(["char_1.png"]);

    await storage.deleteBlob("char_1.png");
    await expect(storage.getBlob("char_1.png")).resolves.toBeNull();
    await expect(storage.listBlobKeys()).resolves.toEqual([]);
  });

  it("mode 是 local（上层据此决定是否显示同步开关）", () => {
    expect(freshAdapter().mode).toBe("local");
  });
});
