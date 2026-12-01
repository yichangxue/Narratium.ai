#!/usr/bin/env node
/**
 * 手机端布局冒烟：三个主要路由在 390×844 下都不能横向溢出，
 * 且不能有元素宽过视口。
 *
 * 为什么单独一条：这类问题在桌面浏览器里完全看不出来，而情感陪伴应用大概率是在手机上用。
 * 截图不参与断言（没法稳定比较），只做人工复核时的副产品。
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { waitForServer } from "./lib/wait-for-server.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = process.env.BASE || "http://localhost:3156";
const OUT_DIR = process.env.SHOTS || path.join(ROOT, ".mobile-shots");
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

const ROUTES = ["/", "/character-cards", "/character"];
const failures = [];
const record = (name, ok, detail) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  ${detail}` : ""}`);
  if (!ok) failures.push(name);
};

const browser = await chromium.launch({ executablePath, headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
});
await context.addInitScript(() => {
  try {
    localStorage.setItem("language", "zh");
    localStorage.setItem("isLoggedIn", "true");
    localStorage.setItem("loginMode", "guest");
    localStorage.setItem("username", "手机测试");
    localStorage.setItem("narratium_tour_completed", "true");
    localStorage.setItem("narratium_character_tour_completed", "true");
  } catch {
    // 沙箱 iframe
  }
});
const page = await context.newPage();
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(String(e)));

try {
  await waitForServer(BASE);
  fs.mkdirSync(OUT_DIR, { recursive: true });

  for (const route of ROUTES) {
    await page.goto(`${BASE}${route}`, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2000);

    const info = await page.evaluate(() => {
      const doc = document.documentElement;
      const offenders = [];
      for (const el of Array.from(document.querySelectorAll("*"))) {
        const rect = el.getBoundingClientRect();
        if (rect.width > window.innerWidth + 2 && rect.height > 0) {
          offenders.push(`${el.tagName}.${String(el.className || "").slice(0, 40)}`);
        }
      }
      return {
        scrollWidth: doc.scrollWidth,
        clientWidth: doc.clientWidth,
        offenders: offenders.slice(0, 5),
      };
    });

    record(`no horizontal overflow on ${route}`, !(info.scrollWidth > info.clientWidth + 1),
      `${info.scrollWidth} vs ${info.clientWidth}`);
    record(`no element wider than the viewport on ${route}`, info.offenders.length === 0,
      info.offenders.join(" | "));

    await page.screenshot({ path: path.join(OUT_DIR, `${route.replace(/\//g, "_") || "_root"}.png`) });
  }

  record("no uncaught page errors", pageErrors.length === 0, pageErrors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}

console.log(`\n截图（人工复核用）: ${OUT_DIR}`);
console.log(failures.length === 0 ? "\nMOBILE LAYOUT OK" : `\n${failures.length} CHECK(S) FAILED`);
process.exit(failures.length === 0 ? 0 : 1);
