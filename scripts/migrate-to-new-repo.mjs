#!/usr/bin/env node
/**
 * 把当前仓库迁移成一个「独立的、不带 fork 标签的」新仓库。
 *
 * 背景（`docs/handoff/REPO-STRATEGY.md` 路线 B）：GitHub 的 fork 标签无法解除，
 * 只能新建仓库并推送完整历史。这一步需要仓库**已经存在**——用网页建一个空仓库，
 * 或者给一个 `repo` 权限的 token 由脚本调 API 创建（本脚本只负责推送与校验）。
 *
 * 用法：
 *   node scripts/migrate-to-new-repo.mjs --new-url git@github.com:you/softlore.git            # dry-run
 *   node scripts/migrate-to-new-repo.mjs --new-url git@github.com:you/softlore.git --apply
 *
 * 做的事：
 *   1. 检查工作区干净（脏的不要迁，免得一半提交在旧仓库一半在新仓库）
 *   2. 把旧的 origin 改名成 legacy-origin（留个后路，不删）
 *   3. 加一个只读 upstream 指向已归档的上游，保留谱系
 *   4. origin 指向新仓库，推所有分支与标签
 *   5. 校验：远端的分支数、HEAD 与本地一致
 */
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const UPSTREAM_URL = "https://github.com/Narratium/Narratium.ai.git";

const args = process.argv.slice(2);
const getArg = (name) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
};
const newUrl = getArg("new-url");
const apply = args.includes("--apply");

if (!newUrl) {
  console.error("用法: node scripts/migrate-to-new-repo.mjs --new-url <git-url> [--apply]");
  process.exit(2);
}
if (!/^(git@|https:\/\/|ssh:\/\/)/.test(newUrl)) {
  console.error(`看起来不像 git 地址: ${newUrl}`);
  process.exit(2);
}

/** 统一输出；dry-run 时只打印不执行。 */
function run(command, commandArgs, { allowFail = false } = {}) {
  const printable = [command, ...commandArgs].join(" ");
  if (!apply) {
    console.log(`  [dry-run] ${printable}`);
    return "";
  }
  try {
    const output = execFileSync(command, commandArgs, { cwd: ROOT, encoding: "utf8" }).trim();
    console.log(`  $ ${printable}${output ? `\n    ${output.split("\n").join("\n    ")}` : ""}`);
    return output;
  } catch (error) {
    if (allowFail) {
      console.log(`  $ ${printable}  → 失败（可忽略）：${error.message.split("\n")[0]}`);
      return "";
    }
    console.error(`\n❌ 失败: ${printable}\n${error.stderr || error.message}`);
    process.exit(1);
  }
}

function git(args, options) {
  return run("git", args, options);
}

console.log(`目标仓库: ${newUrl}`);
console.log(`模式: ${apply ? "APPLY（会真的执行）" : "DRY-RUN（不写任何东西）"}\n`);

// ---- 1) 工作区必须干净 ----
const status = execFileSync("git", ["status", "--porcelain"], { cwd: ROOT, encoding: "utf8" }).trim();
if (status) {
  console.error("❌ 工作区有未提交改动，先提交或 stash 再迁移：\n" + status);
  process.exit(1);
}
console.log("✔ 工作区干净");

// ---- 2) 记录当前 origin ----
const currentOrigin = execFileSync("git", ["remote", "get-url", "origin"], { cwd: ROOT, encoding: "utf8" }).trim();
console.log(`✔ 当前 origin: ${currentOrigin}`);

const remotes = execFileSync("git", ["remote"], { cwd: ROOT, encoding: "utf8" }).trim().split("\n");

// ---- 3) 旧 origin 留档 ----
if (!remotes.includes("legacy-origin")) {
  git(["remote", "rename", "origin", "legacy-origin"]);
} else {
  console.log("  legacy-origin 已存在，跳过改名");
}

// ---- 4) 只读 upstream（谱系证明） ----
if (!remotes.includes("upstream")) {
  git(["remote", "add", "upstream", UPSTREAM_URL]);
  git(["fetch", "upstream", "--tags"], { allowFail: true });
} else {
  console.log("  upstream 已存在，跳过");
}

// ---- 5) origin 指向新仓库并推送 ----
git(["remote", "add", "origin", newUrl]);
git(["push", "-u", "origin", "--all"]);
git(["push", "origin", "--tags"], { allowFail: true });

// ---- 6) 校验 ----
if (apply) {
  const remoteHeads = execFileSync("git", ["ls-remote", "--heads", "origin"], { cwd: ROOT, encoding: "utf8" })
    .trim()
    .split("\n")
    .filter(Boolean);
  const localHead = execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
  const remoteMain = remoteHeads.find((line) => line.endsWith("refs/heads/main"));

  console.log("\n校验:");
  console.log(`  远端分支数: ${remoteHeads.length}`);
  if (!remoteMain || !remoteMain.startsWith(localHead)) {
    console.error(`  ❌ 远端 main 不是本地 HEAD（本地 ${localHead.slice(0, 8)}）`);
    process.exit(1);
  }
  console.log(`  ✔ 远端 main == 本地 HEAD (${localHead.slice(0, 8)})`);
  console.log(`\n完成。别忘了：`);
  console.log(`  - 在新仓库页面确认没有 "forked from" 标签`);
  console.log("  - README 里的徽章与链接指向新仓库");
  console.log("  - Vercel 里给新仓库单独建项目（旧项目仍连着旧仓库）");
} else {
  console.log("\n以上为 dry-run。确认无误后加 --apply 执行。");
}
