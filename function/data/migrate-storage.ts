import { LocalStorageAdapter } from "@/lib/storage/local-adapter";
import { ServerStorageAdapter, getServerConfig } from "@/lib/storage/server-adapter";
import { copyStorage, type MigrationProgress, type MigrationResult } from "@/lib/storage/migrate";

/**
 * 「把本地数据搬到服务器」的入口。
 *
 * 注意这里**故意直接构造两个适配器**，而不是用 `getStorage()`：
 * 因为迁移关心的是"从哪儿搬到哪儿"，跟当前界面用的是哪个后端无关
 * （用户可能还停在本地模式就先点上传）。
 */
export async function uploadLocalDataToServer(
  onProgress?: (progress: MigrationProgress) => void,
): Promise<MigrationResult> {
  const config = getServerConfig();
  if (!config.baseUrl || !config.token) {
    throw new Error("还没有连接服务器，请先登录。");
  }

  const local = new LocalStorageAdapter();
  const server = new ServerStorageAdapter(config);
  return copyStorage(local, server, onProgress);
}

/** 反向：把服务器上的数据拉回本地（换机、或者想退回本地模式时用）。 */
export async function downloadServerDataToLocal(
  onProgress?: (progress: MigrationProgress) => void,
): Promise<MigrationResult> {
  const config = getServerConfig();
  if (!config.baseUrl || !config.token) {
    throw new Error("还没有连接服务器，请先登录。");
  }

  const server = new ServerStorageAdapter(config);
  const local = new LocalStorageAdapter();
  return copyStorage(server, local, onProgress);
}
