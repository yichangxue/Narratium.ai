#!/usr/bin/env node
/**
 * 验证「配置了远程角色市场」时这条路真的通。
 *
 * 与 verify-offline.mjs 互补：那个证明"未配置时优雅降级"，这个证明"配置后能列出卡片"。
 *
 * 用法（需要先按目标端口构建）：
 *
 *   # 1) 用指向本地假市场的地址构建（NEXT_PUBLIC_* 是构建期内联的）
 *   $env:NEXT_PUBLIC_CHARACTER_CARD_API_URL="http://localhost:3130/contents"
 *   $env:NEXT_PUBLIC_CHARACTER_CARD_RAW_BASE_URL="http://localhost:3130/raw/"
 *   pnpm build
 *
 *   # 2) 起静态服务
 *   npx serve out -l 3126
 *
 *   # 3) 运行本脚本（它自带假市场服务，不需要另外开）
 *   npm install --no-save playwright-core
 *   $env:NODE_PATH="node_modules"; BASE=http://localhost:3126 node scripts/verify-remote-source.mjs
 *
 * 断言：市场被请求、两张探针卡出现在界面上、没有出现"来源未配置"提示、无页面异常。
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { waitForServer } from "./lib/wait-for-server.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = process.env.BASE || "http://localhost:3126";
const MARKET_PORT = Number(process.env.MARKET_PORT || 3130);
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

const png = fs.readFileSync(path.join(ROOT, "public", "icon.png"));
const LISTING = [
  { name: "RemoteProbeA--romance(Fantasy).png", download_url: `http://localhost:${MARKET_PORT}/raw/a.png`, sha: "sha-a" },
  { name: "RemoteProbeB--纯爱(玄幻).png", download_url: `http://localhost:${MARKET_PORT}/raw/b.png`, sha: "sha-b" },
];
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,OPTIONS",
  "Access-Control-Allow-Headers": "*",
};

const market = http.createServer((req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, CORS);
    res.end();
    return;
  }
  if (req.url === "/contents") {
    res.writeHead(200, { ...CORS, "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(LISTING));
    return;
  }
  if (req.url.startsWith("/raw/")) {
    res.writeHead(200, { ...CORS, "Content-Type": "image/png" });
    res.end(png);
    return;
  }
  res.writeHead(404, { ...CORS, "Content-Type": "application/json" });
  res.end("{}");
});

const failures = [];
const record = (name, ok, detail) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  ${detail}` : ""}`);
  if (!ok) failures.push(name);
};

await new Promise((resolve) => market.listen(MARKET_PORT, resolve));
console.log(`fake market on http://localhost:${MARKET_PORT}`);

const browser = await chromium.launch({ executablePath, headless: true });
const page = await (await browser.newContext()).newPage();
const calls = [];
const pageErrors = [];
page.on("request", (r) => { if (r.url().includes(`:${MARKET_PORT}`)) calls.push(r.url()); });
page.on("pageerror", (e) => pageErrors.push(String(e)));

try {
  await page.goto(`${BASE}/character-cards`, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(2000);

  const entry = page.getByText(/下载角色|Download Character/i).first();
  record("download entry present", (await entry.count()) > 0);
  await entry.click();
  await page.waitForTimeout(1200);

  // 首次打开会先弹合规提示
  const dismiss = page.getByRole("button", { name: /不再显示|Don't show again|Do not show/i });
  if ((await dismiss.count()) > 0) {
    await dismiss.click();
    await page.waitForTimeout(1200);
  }

  await page.waitForTimeout(3000);
  const text = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ");

  record("market listing requested", calls.some((u) => u.endsWith("/contents")), calls.slice(0, 2).join(" | "));
  record("card A listed", text.includes("RemoteProbeA"));
  record("card B listed", text.includes("RemoteProbeB"));
  record("no 'source unavailable' message", !text.includes("角色市场来源未配置") && !/source is configured/i.test(text));
  record("no uncaught page errors", pageErrors.length === 0, pageErrors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
  market.close();
}

console.log(failures.length === 0 ? "\nREMOTE SOURCE PATH OK" : `\n${failures.length} CHECK(S) FAILED`);
process.exit(failures.length === 0 ? 0 : 1);
