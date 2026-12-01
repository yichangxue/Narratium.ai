/**
 * 等静态服务就绪再跑浏览器测试。
 *
 * 踩过：脚本固定 sleep 8~10 秒就以为服务起来了，结果 `npx serve` 冷启动偶尔更慢，
 * 第一个脚本连不上直接挂，后面几个反而过 —— 看起来像"随机失败"，查起来很费劲。
 * 改成轮询 HTTP 直到 200 或超时，失败也给出明确原因。
 */
const DEFAULT_TIMEOUT_MS = 60_000;

export async function waitForServer(base, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const deadline = Date.now() + timeoutMs;
  let lastError = "";

  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${base}/`, { redirect: "manual" });
      if (res.ok || res.status === 304) return;
      lastError = `HTTP ${res.status}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error(
    `静态服务在 ${timeoutMs / 1000}s 内没有就绪（${base}）：${lastError}\n` +
      "请先运行 `pnpm build` 并在另一个终端执行 `npx serve out -l <端口>`。",
  );
}
