#!/usr/bin/env node
/**
 * 端到端验证「把本地已有数据搬到服务器」（M4）。
 *
 * 这是老用户真正会走的路：之前一直在本地用，现在要上服务器但不想丢数据。
 *
 * 流程：本地模式导入一张卡 → 连服务器并注册 → 点「上传本地数据到服务器」→
 *       断言 ① 服务器磁盘上有这张卡 ② 本地那份**还在**（只复制不删除）→
 *       切到服务器存储刷新后仍能看到这张卡。
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createProbeCard } from "./lib/probe-card.mjs";
import { waitForServer } from "./lib/wait-for-server.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = process.env.BASE || "http://localhost:3151";
const API_PORT = Number(process.env.API_PORT || 8791);
const API_URL = `http://127.0.0.1:${API_PORT}`;
const CANDIDATES = [
  process.env.BROWSER_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);

const executablePath = CANDIDATES.find((p) => fs.existsSync(p));
if (!executablePath) {
  console.error("找不到可用的 Chromium 浏览器；请设置 BROWSER_PATH。");
  process.exit(2);
}

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright-core"));
} catch {
  console.error("缺少 playwright-core：先运行 `npm install --no-save playwright-core`。");
  process.exit(2);
}

const failures = [];
const record = (name, ok, detail) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  ${detail}` : ""}`);
  if (!ok) failures.push(name);
};

const PROBE_NAME = "E2E探针角色";
const username = `mig${Date.now().toString().slice(-6)}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "softlore-migrate-data-"));
const cardPath = createProbeCard({ name: PROBE_NAME, creator: "verify-migration" });

const api = spawn(process.execPath, [path.join(ROOT, "server", "index.mjs")], {
  env: { ...process.env, PORT: String(API_PORT), DATA_DIR: dataDir },
  stdio: ["ignore", "pipe", "pipe"],
});
api.stderr.on("data", (chunk) => process.stderr.write(chunk));

const localRows = (page) =>
  page.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const req = indexedDB.open("CharacterAppDB", 10);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
    if (!db) return -1;
    return await new Promise((resolve) => {
      const tx = db.transaction("characters_record", "readonly");
      const req = tx.objectStore("characters_record").get("data");
      req.onsuccess = () => resolve((req.result || []).length);
      req.onerror = () => resolve(-1);
    });
  });

const serverRows = () => {
  const file = path.join(dataDir, `u-${username}`, "collections", "characters_record.json");
  if (!fs.existsSync(file)) return [];
  return JSON.parse(fs.readFileSync(file, "utf8"));
};

const browser = await chromium.launch({ executablePath, headless: true });
const context = await browser.newContext();
await context.addInitScript(() => {
  try {
    localStorage.setItem("language", "zh");
    localStorage.setItem("username", "迁移测试员");
    localStorage.setItem("loginMode", "guest");
    localStorage.setItem("isLoggedIn", "true");
    localStorage.setItem("narratium_tour_completed", "true");
    localStorage.setItem("narratium_character_tour_completed", "true");
    localStorage.setItem("narratium_regulatory_warning_shown", "true");
  } catch {
    // 沙箱 iframe
  }
});
const page = await context.newPage();
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(String(e)));
page.on("dialog", (dialog) => dialog.accept());

try {
  await waitForServer(BASE);

  // ---- 1) 本地模式下先造数据 ----
  await page.goto(`${BASE}/character-cards`, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.getByText("导入角色", { exact: true }).first().click();
  await page.waitForTimeout(800);
  await page.locator('input[type="file"]').first().setInputFiles(cardPath);
  await page.waitForTimeout(1200);
  await page.locator("button", { hasText: /^导入$/ }).last().click();
  await page.waitForTimeout(3500);

  const localBefore = await localRows(page);
  record("local data created first", localBefore === 1, `rows=${localBefore}`);

  // ---- 2) 连服务器 ----
  await page.locator('button[aria-label="设置"]').first().click();
  await page.waitForTimeout(600);
  await page.getByText("存储位置", { exact: true }).first().click();
  await page.waitForTimeout(800);

  await page.getByPlaceholder("http://127.0.0.1:8787").fill(API_URL);
  await page.locator('input[autocomplete="username"]').fill(username);
  await page.locator('input[autocomplete="current-password"]').fill("hunter2");
  await page.getByText("注册并连接", { exact: true }).click();
  await page.waitForTimeout(1800);
  record("connected to the server", (await page.getByText(`已连接：${username}`, { exact: false }).count()) > 0);

  // ---- 3) 上传本地数据 ----
  record("server starts empty", serverRows().length === 0);
  await page.getByText("上传本地数据到服务器", { exact: true }).click();
  await page.waitForTimeout(5000);

  const uploaded = serverRows();
  record("server received the card", uploaded.length === 1, `rows=${uploaded.length}`);
  record("server copy has the right name",
    uploaded[0]?.data?.data?.name === PROBE_NAME || uploaded[0]?.data?.name === PROBE_NAME,
    JSON.stringify(uploaded[0]?.data?.data?.name ?? uploaded[0]?.data?.name));

  const localAfter = await localRows(page);
  record("local data was NOT deleted", localAfter === 1, `rows=${localAfter}`);

  // ---- 4) 切到服务器存储，刷新后仍能看到 ----
  await page.getByText("服务器", { exact: true }).first().click();
  await page.waitForTimeout(400);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  const text = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ");
  record("card visible while running on server storage", text.includes(PROBE_NAME), text.slice(0, 120));

  record("no uncaught page errors", pageErrors.length === 0, pageErrors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
  api.kill();
  fs.rmSync(cardPath, { force: true });
  fs.rmSync(dataDir, { recursive: true, force: true });
}

console.log(failures.length === 0 ? "\nMIGRATION OK" : `\n${failures.length} CHECK(S) FAILED`);
process.exit(failures.length === 0 ? 0 : 1);
