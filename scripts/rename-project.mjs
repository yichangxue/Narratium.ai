#!/usr/bin/env node
/**
 * Rename the project (see docs/handoff/NAMING.md).
 *
 * Usage:
 *   node scripts/rename-project.mjs --name Storyweft --dry-run
 *   node scripts/rename-project.mjs --name Storyweft --apply
 *
 * What it does: replaces the old brand in the files that are *user visible* or
 * define the package identity, renames the logo asset accordingly, and prints
 * every changed line. It deliberately does NOT touch:
 *
 *   - localStorage keys (`narratium_tour_completed`, ...): renaming them would
 *     silently reset every existing user's onboarding and cached character list
 *   - the Google Drive backup folder (`NarratiumBackup`): renaming it hides
 *     users' existing backups
 *   - the attribution link to the archived upstream repository required by
 *     LICENSE (components/Sidebar.tsx)
 *   - docs/ and the READMEs: those need judgement, not find-and-replace
 *
 * Anything skipped is reported so nothing silently stays on the old name.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const args = process.argv.slice(2);
const getArg = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

const newName = getArg("name");
const apply = args.includes("--apply");
const dryRun = args.includes("--dry-run") || !apply;

if (!newName) {
  console.error("用法: node scripts/rename-project.mjs --name <NewName> [--dry-run | --apply]");
  process.exit(2);
}
if (/narrat/i.test(newName)) {
  console.error("新名字里不能还带 Narrat…（会与旧品牌混淆，也违反 LICENSE 的品牌条款）");
  process.exit(2);
}

const slug = newName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const logoOld = "logo-narratium.png";
const logoNew = `logo-${slug}.png`;

/** Files safe to rewrite automatically. Paths are relative to the repo root. */
const TARGETS = [
  "package.json",
  "public/manifest.json",
  "app/layout.tsx",
  "app/metadata.ts",
  "app/i18n/locales/zh.json",
  "app/i18n/locales/en.json",
  "components/HomeContent.tsx",
  "components/Sidebar.tsx",
  "components/LoadingTransition.tsx",
  "public/plugins/dialogue-stats/manifest.json",
  "public/plugins/dialogue-stats/main.js",
  "scripts/build-pwa.js",
];

/** Lines matching any of these must keep the old brand. */
const PROTECTED = [
  /localStorage/,
  /NarratiumBackup/,
  /github\.com\/Narratium/,
  /narratium[-_][a-z]/i, // storage / cache keys such as narratium_tour_completed
  /Narratium\/Preset|Narratium\/Character-Card|Narratium\/Narratium\.ai/,
];

const REPLACEMENTS = [
  [logoOld, logoNew],
  ["Narratium.ai", newName],
  ["Narratium", newName],
  ["narratium", slug],
];

const changed = [];
const skipped = [];
const missing = [];

for (const rel of TARGETS) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) {
    missing.push(rel);
    continue;
  }
  const original = fs.readFileSync(abs, "utf8");
  const lines = original.split(/\r?\n/);
  let touched = false;

  const next = lines.map((line, idx) => {
    if (!/narratium/i.test(line)) return line;
    if (PROTECTED.some((re) => re.test(line))) {
      skipped.push(`${rel}:${idx + 1}  ${line.trim().slice(0, 100)}`);
      return line;
    }
    let out = line;
    for (const [from, to] of REPLACEMENTS) out = out.split(from).join(to);
    if (out !== line) {
      touched = true;
      changed.push(`${rel}:${idx + 1}\n    - ${line.trim().slice(0, 140)}\n    + ${out.trim().slice(0, 140)}`);
    }
    return out;
  });

  if (touched && apply) fs.writeFileSync(abs, next.join("\n"), "utf8");
}

// The logo file itself carries the old slug.
const logoAbs = path.join(ROOT, "public", logoOld);
let logoRenamed = false;
if (fs.existsSync(logoAbs)) {
  if (apply) fs.renameSync(logoAbs, path.join(ROOT, "public", logoNew));
  logoRenamed = true;
}

console.log(`模式: ${dryRun ? "DRY-RUN（不写盘）" : "APPLY（会写盘）"}`);
console.log(`新名称: ${newName}    slug: ${slug}\n`);
console.log(`将修改 ${changed.length} 行，位于 ${new Set(changed.map((c) => c.split(":")[0])).size} 个文件：\n`);
for (const c of changed) console.log("  " + c);
if (logoRenamed) console.log(`\n资源: public/${logoOld} → public/${logoNew}`);
if (missing.length) console.log(`\n目标文件不存在（跳过）: ${missing.join(", ")}`);
if (skipped.length) {
  console.log(`\n按规则保留旧品牌的行（${skipped.length} 处，确认这些确实该留）:`);
  for (const s of skipped) console.log("  " + s);
}
console.log(`
仍需要人工处理（脚本刻意不碰）:
  - README.md / README_ZH.md：徽章、演示站、下载页链接
  - docs/**：历史记录与交接文档
  - 品牌素材：Logo/favicon/banner 需要换成新素材
  - 页脚 "Powered by Narratium.ai" 链接（LICENSE 要求，必须保留）
`);
if (dryRun) console.log("确认无误后加 --apply 执行。");
