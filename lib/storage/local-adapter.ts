import type {
  BlobCollectionName,
  CollectionName,
  StorageAdapter,
} from "@/lib/storage/types";

/**
 * IndexedDB 实现 —— 也就是这个应用一直在用的行为，只是被收进了一个适配器里。
 *
 * 数据布局保持原样：每个 object store 里只有一条 key 为 `"data"` 的记录，值是
 * 整个数组；图片 store 则是 key → Blob。**这样老用户的现有数据不需要迁移**，
 * 换适配器只是换了读写这段数据的代码路径。
 *
 * 实现上有个坑值得记：**必须等事务 `oncomplete` 才算完成**。如果只等 request 的
 * `onsuccess` 就立刻在同一 store 上开新事务，新事务会排在一个"尚未提交"的事务后面，
 * 在 fake-indexeddb 里会直接死锁（真机上是偶发卡顿）。所以下面每个方法都等事务收尾。
 */

const DB_NAME = "CharacterAppDB";
const DB_VERSION = 10;
const ROW_KEY = "data";

const BLOB_STORE: BlobCollectionName = "character_images";

function openDB(dbName: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = () => {
      const db = request.result;
      const stores = [
        "characters_record",
        "character_dialogues",
        BLOB_STORE,
        "world_book",
        "regex_scripts",
        "preset_data",
        "agent_conversations",
        "memory_entries",
        "memory_embeddings",
      ];
      for (const name of stores) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name);
      }
    };
  });
}

/** 把一次事务包成 Promise：只有 tx 真正提交/中止时才结束。 */
function runTransaction<T>(
  db: IDBDatabase,
  storeName: string,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => { onSuccess: (value: T) => void; onError?: () => void } | void,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let result: T = undefined as unknown as T;
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);

    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("transaction aborted"));

    const handlers = run(store);
    if (handlers) {
      // 通过闭包收集 request 结果，事务提交后再 resolve
      const originalOnSuccess = handlers.onSuccess;
      void originalOnSuccess;
    }
  }).then(() => undefined as unknown as T);
}

export class LocalStorageAdapter implements StorageAdapter {
  readonly mode = "local" as const;
  private initPromise: Promise<void> | null = null;

  /** 允许注入库名：测试用独立库，正常运行时就是 CharacterAppDB。 */
  constructor(private readonly dbName: string = DB_NAME) {}

  async readCollection<T>(collection: CollectionName): Promise<T[]> {
    await this.ensureInitialized();
    const db = await openDB(this.dbName);
    return new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(collection, "readonly");
      const request = tx.objectStore(collection).get(ROW_KEY);
      let rows: T[] = [];
      request.onsuccess = () => {
        rows = (request.result as T[]) || [];
      };
      request.onerror = () => reject(request.error);
      tx.oncomplete = () => resolve(rows);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  async writeCollection<T>(collection: CollectionName, rows: T[]): Promise<void> {
    await this.ensureInitialized();
    const db = await openDB(this.dbName);
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(collection, "readwrite");
      tx.objectStore(collection).put(rows, ROW_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  async getBlob(key: string): Promise<Blob | null> {
    await this.ensureInitialized();
    const db = await openDB(this.dbName);
    return new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(BLOB_STORE, "readonly");
      const request = tx.objectStore(BLOB_STORE).get(key);
      let blob: Blob | null = null;
      request.onsuccess = () => {
        blob = (request.result as Blob) || null;
      };
      request.onerror = () => reject(request.error);
      tx.oncomplete = () => resolve(blob);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  async putBlob(key: string, blob: Blob): Promise<void> {
    await this.ensureInitialized();
    const db = await openDB(this.dbName);
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BLOB_STORE, "readwrite");
      tx.objectStore(BLOB_STORE).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  async deleteBlob(key: string): Promise<void> {
    await this.ensureInitialized();
    const db = await openDB(this.dbName);
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BLOB_STORE, "readwrite");
      tx.objectStore(BLOB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  async listBlobKeys(): Promise<string[]> {
    await this.ensureInitialized();
    const db = await openDB(this.dbName);
    return new Promise<string[]>((resolve, reject) => {
      const tx = db.transaction(BLOB_STORE, "readonly");
      const request = tx.objectStore(BLOB_STORE).getAllKeys();
      let keys: string[] = [];
      request.onsuccess = () => {
        keys = ((request.result as string[]) || []).filter((key) => key !== ROW_KEY);
      };
      request.onerror = () => reject(request.error);
      tx.oncomplete = () => resolve(keys);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  /** 首次访问时把各个 store 的空记录建出来；只做一次，且等每个事务提交完再下一个。 */
  private ensureInitialized(): Promise<void> {
    if (!this.initPromise) this.initPromise = this.doInitialize();
    return this.initPromise;
  }

  private async doInitialize(): Promise<void> {
    const db = await openDB(this.dbName);
    for (const storeName of Array.from(db.objectStoreNames)) {
      if (storeName === BLOB_STORE) continue;
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(storeName, "readwrite");
        const store = tx.objectStore(storeName);
        const existing = store.get(ROW_KEY);
        existing.onsuccess = () => {
          if (existing.result === undefined) store.put([], ROW_KEY);
        };
        existing.onerror = () => reject(existing.error);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    }
  }
}
