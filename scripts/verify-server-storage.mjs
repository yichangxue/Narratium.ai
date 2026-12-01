#!/usr/bin/env node
/**
 * 端到端验证「服务器存储」这条路（M3 收尾的证据）。
 *
 * 流程：起后端（临时数据目录）→ 浏览器打开设置 → 注册并连接 → 切到服务器存储 →
 *       刷新 → 导入角色卡 → 断言**卡真的写到了服务器磁盘上**，而不是浏览器本地。
 *
 * 只验"界面显示已连接"是不够的：那只能证明请求发了，不能证明数据去了该去的地方。
 * 所以最后一步直接读服务器数据目录里的 JSON。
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
const BASE = process.env.BASE || "http://localhost:3150";
const API_PORT = Number(process.env.API_PORT || 8790);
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
const username = `probe${Date.now().toString().slice(-6)}`;
const password = "hunter2";
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "softlore-e2e-data-"));
const cardPath = createProbeCard({ name: PROBE_NAME, creator: "verify-server-storage" });

const api = spawn(process.execPath, [path.join(ROOT, "server", "index.mjs")], {
  env: { ...process.env, PORT: String(API_PORT), DATA_DIR: dataDir },
  stdio: ["ignore", "pipe", "pipe"],
});
api.stderr.on("data", (chunk) => process.stderr.write(chunk));

const browser = await chromium.launch({ executablePath, headless: true });
const context = await browser.newContext();
await context.addInitScript(() => {
  try {
    localStorage.setItem("language", "zh");
    localStorage.setItem("username", "存储测试员");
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

try {
  await waitForServer(API_URL.replace("127.0.0.1", "127.0.0.1") + "/healthz").catch(() => {});
  await waitForServer(BASE);

  // ---- 连接服务器 ----
  await page.goto(`${BASE}/character-cards`, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.locator('button[aria-label="设置"]').first().click();
  await page.waitForTimeout(600);
  await page.getByText("存储位置", { exact: true }).first().click();
  await page.waitForTimeout(800);

  await page.getByPlaceholder("http://127.0.0.1:8787").fill(API_URL);
  const inputs = page.locator('input[autocomplete="username"], input[autocomplete="current-password"]');
  await page.locator('input[autocomplete="username"]').fill(username);
  await page.locator('input[autocomplete="current-password"]').fill(password);
  record("storage modal has url/user/password fields", (await inputs.count()) >= 2);

  await page.getByText("测试连接", { exact: true }).click();
  await page.waitForTimeout(1200);
  record("health check succeeds", (await page.getByText("连接正常", { exact: false }).count()) > 0);

  await page.getByText("注册并连接", { exact: true }).click();
  await page.waitForTimeout(1500);
  record("registered and connected", (await page.getByText(`已连接：${username}`, { exact: false }).count()) > 0);

  // ---- 切到服务器存储 ----
  await page.getByText("服务器", { exact: true }).first().click();
  await page.waitForTimeout(500);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(2000);

  const mode = await page.evaluate(() => localStorage.getItem("storageMode"));
  record("storage mode persisted after reload", mode === "server", String(mode));

  // ---- 导入角色卡（数据应该写到服务器）----
  await page.getByText("导入角色", { exact: true }).first().click();
  await page.waitForTimeout(800);
  await page.locator('input[type="file"]').first().setInputFiles(cardPath);
  await page.waitForTimeout(1200);
  await page.locator("button", { hasText: /^导入$/ }).last().click();
  await page.waitForTimeout(4000);

  const listed = await page.evaluate(() => document.body.innerText.includes("E2E探针角色"));
  record("card visible in the UI", listed);

  // ---- 直接检查服务器磁盘 ----
  const collectionFile = path.join(dataDir, `u-${username}`, "collections", "characters_record.json");
  const onDisk = fs.existsSync(collectionFile) ? JSON.parse(fs.readFileSync(collectionFile, "utf8")) : null;
  record("card written to the server data directory", Array.isArray(onDisk) && onDisk.length === 1,
    collectionFile.replace(dataDir, "<dataDir>"));
  record("server copy holds the right character",
    Array.isArray(onDisk) && (onDisk[0]?.data?.data?.name === PROBE_NAME || onDisk[0]?.data?.name === PROBE_NAME),
    JSON.stringify(onDisk?.[0]?.data?.data?.name ?? onDisk?.[0]?.data?.name));

  const localCopy = await page.evaluate(async () => {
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
  record("local IndexedDB stayed empty (data went to the server)", localCopy === 0, `rows=${localCopy}`);

  record("no uncaught page errors", pageErrors.length === 0, pageErrors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
  api.kill();
  fs.rmSync(cardPath, { force: true });
  fs.rmSync(dataDir, { recursive: true, force: true });
}

console.log(failures.length === 0 ? "\nSERVER STORAGE OK" : `\n${failures.length} CHECK(S) FAILED`);
process.exit(failures.length === 0 ? 0 : 1);
