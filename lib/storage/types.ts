/**
 * 存储接缝（storage seam）。
 *
 * 背景：这个应用原本是纯浏览器应用，所有数据都在 IndexedDB 里。主人要求
 * 「数据保存位置可选：本地，或服务器」，所以需要一个能把「存在哪」和「存什么」
 * 分开的边界。
 *
 * 为什么接口定得这么粗（整集合读写，而不是 per-record CRUD）：
 * 现有 6 个 operation 模块的写法都是「读整个数组 → 改 → 写回」
 * （见 `lib/data/roleplay/*-operation.ts`）。按同样的粒度定接口，本地实现是零改变的
 * 直通，服务器实现也可以直接对应 GET/PUT 整个集合 —— 对自用规模（几十个角色）
 * 完全够用，而且不会为了"优雅"去重写 60 多个方法。
 *
 * 如果以后集合大到需要增量同步，那是**换实现**，不是换接口：`writeCollection`
 * 的语义是"这是该集合的完整状态"，服务器实现可以自己 diff。
 */

/** 参与同步的集合。名字与 IndexedDB 的 object store 一致，迁移时不用做映射。 */
export type CollectionName =
  | "characters_record"
  | "character_dialogues"
  | "world_book"
  | "regex_scripts"
  | "preset_data"
  | "agent_conversations"
  | "memory_entries"
  | "memory_embeddings";

/** 头像/图片这类二进制，按 key 单独存。 */
export type BlobCollectionName = "character_images";

export type StorageMode = "local" | "server";

export interface StorageAdapter {
  readonly mode: StorageMode;

  /** 读某个集合的全部行。集合不存在时返回空数组。 */
  readCollection<T>(collection: CollectionName): Promise<T[]>;

  /** 用 `rows` 覆盖该集合（调用方保证 rows 是完整状态）。 */
  writeCollection<T>(collection: CollectionName, rows: T[]): Promise<void>;

  getBlob(key: string): Promise<Blob | null>;
  putBlob(key: string, blob: Blob): Promise<void>;
  deleteBlob(key: string): Promise<void>;
  listBlobKeys(): Promise<string[]>;
}

export const COLLECTIONS: readonly CollectionName[] = [
  "characters_record",
  "character_dialogues",
  "world_book",
  "regex_scripts",
  "preset_data",
  "agent_conversations",
  "memory_entries",
  "memory_embeddings",
] as const;
