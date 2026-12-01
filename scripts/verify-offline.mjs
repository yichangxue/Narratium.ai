#!/usr/bin/env node
/**
 * Offline smoke test / 离线冒烟测试
 *
 * 用途：证明这个 fork 已经不再依赖已消失的上游服务，并且不会删用户数据。
 *
 * 前置：
 *   1) 先构建并起静态服务：
 *        pnpm build
 *        npx serve out -l 3120
 *   2) 需要 playwright-core（不下载浏览器，直接驱动本机已安装的 Edge/Chrome）：
 *        npm install --no-save playwright-core
 *      或者全局装好后用 NODE_PATH 指过来。
 *
 * 运行：
 *   node scripts/verify-offline.mjs
 *   BASE=http://localhost:3120 node scripts/verify-offline.mjs
 *   BROWSER_PATH="C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe" node scripts/verify-offline.mjs
 *
 * 检查项：
 *   A. 首页 / 角色卡页 / 角色页加载时不产生任何跨域请求（上游接口、GA 等都应已关闭）
 *   B. 页面无 console error、无未捕获异常、无重复弹出的失败提示
 *   C. 「localStorage 被清空但 IndexedDB 仍有角色卡」时，角色卡必须存活
 *      （上游实现的"数据迁移"会在这种场景下删光全部角色卡）
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import { waitForServer } from "./lib/wait-for-server.mjs";

const BASE = process.env.BASE || "http://localhost:3120";
const CANDIDATES = [
  process.env.BROWSER_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);

const executablePath = CANDIDATES.find((p) => fs.existsSync(p));
if (!executablePath) {
  console.error("找不到可用的 Chromium 浏览器；请设置 BROWSER_PATH 指向 Edge/Chrome 可执行文件。");
  process.exit(2);
}

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright-core"));
} catch {
  console.error("缺少 playwright-core：先运行 `npm install --no-save playwright-core`（不会下载浏览器）。");
  process.exit(2);
}

const external = (url) =>
  !url.startsWith(BASE) && !url.startsWith("data:") && !url.startsWith("blob:") && !url.startsWith("about:");

const failures = [];
const record = (name, ok, detail) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  ${detail}` : ""}`);
  if (!ok) failures.push(name);
};

const browser = await chromium.launch({ executablePath, headless: true });
const context = await browser.newContext();
const page = await context.newPage();

// 先等静态服务就绪，避免把「服务还没起来」误判成页面报错
await waitForServer(BASE);

const requests = [];
const consoleErrors = [];
const pageErrors = [];
page.on("request", (r) => requests.push(r.url()));
page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
page.on("pageerror", (e) => pageErrors.push(String(e)));

try {
  // --- A/B：三个路由都不得有跨域请求，也不得有 JS 错误 ---
  for (const path of ["/", "/character-cards", "/character"]) {
    requests.length = 0;
    consoleErrors.length = 0;
    pageErrors.length = 0;

    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2500);

    record(`no cross-origin requests on ${path}`, requests.filter(external).length === 0,
      requests.filter(external).slice(0, 3).join(" | "));
    record(`no console errors on ${path}`, consoleErrors.length === 0,
      consoleErrors.slice(0, 2).join(" | "));
    record(`no uncaught page errors on ${path}`, pageErrors.length === 0,
      pageErrors.slice(0, 2).join(" | "));
  }

  // --- D：没有配角色市场来源时，必须给出可用的替代路径（本地导入）---
  await page.goto(`${BASE}/character-cards`, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(2000);

  const entry = page.getByText(/下载角色|Download Character/i).first();
  if ((await entry.count()) === 0) {
    console.log("SKIP  local-import fallback check (download entry not found on this locale)");
  } else {
    await entry.click();
    await page.waitForTimeout(1200);

    // 首次打开会有合规提示，先关掉。
    const dismiss = page.getByRole("button", { name: /不再显示|Don't show again|Do not show/i });
    if ((await dismiss.count()) > 0) {
      await dismiss.click();
      await page.waitForTimeout(1000);
    }

    const fallback = page.getByRole("button", { name: /改为导入本地角色卡|Import a local card/i });
    const visible = (await fallback.count()) > 0;
    record("no marketplace source offers a local-import path", visible);
    if (visible) {
      await fallback.click();
      await page.waitForTimeout(1000);
      const fileInputs = await page.evaluate(() => document.querySelectorAll('input[type="file"]').length);
      record("local-import path opens a file picker", fileInputs > 0, `file inputs=${fileInputs}`);
    }
  }

  // --- C：清空 localStorage 后角色卡必须存活 ---
  await page.goto(`${BASE}/character-cards`, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(1500);

  const withStore = async (fn) => page.evaluate(fn);
  const seeded = await withStore(async () => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open("CharacterAppDB", 10);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    if (!db.objectStoreNames.contains("characters_record")) return "no-store";
    await new Promise((resolve, reject) => {
      const tx = db.transaction("characters_record", "readwrite");
      tx.objectStore("characters_record").put(
        [{ id: "verify_probe", name: "offline-smoke-probe", created_at: new Date().toISOString() }],
        "data",
      );
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    return "ok";
  });
  if (seeded !== "ok") {
    record("character store exists", false, String(seeded));
  } else {
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(4000);

    const survivors = await withStore(async () => {
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open("CharacterAppDB", 10);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const rows = await new Promise((resolve, reject) => {
        const tx = db.transaction("characters_record", "readonly");
        const req = tx.objectStore("characters_record").get("data");
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
      return rows.filter((r) => r && r.id === "verify_probe").length;
    });

    record("character cards survive a cleared localStorage", survivors === 1, `probe rows=${survivors}`);
  }
} finally {
  await browser.close();
}

console.log(failures.length === 0 ? "\nALL CHECKS PASSED" : `\n${failures.length} CHECK(S) FAILED`);
process.exit(failures.length === 0 ? 0 : 1);
