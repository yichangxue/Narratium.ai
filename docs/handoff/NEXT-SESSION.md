# NEXT-SESSION · 接手入口

> 跨工具/跨会话交接的**第一入口**。读完这一页就能开始干活；细节全在 `docs/handoff/` 与 `docs/` 下的专题文档里。
> 只想要一页速览？看 [`MORNING-BRIEF.md`](./MORNING-BRIEF.md)。
> 最后更新：2026-12-01 夜间（自主维护轮次 6）

## 0. 三句话现状

1. 这是 `Narratium.ai`（上游 `HappyFox001/AI-Chat`，已 archived）的 fork，**纯静态 Next.js 站点**（`output: "export"`），无服务端、无数据库，数据全在浏览器。
2. 上游的配套仓库 `Narratium/Character-Card`、`Narratium/Preset` **已被删除（404）**，原「角色市场」必然失败；这轮已经把这类外部依赖全部改成「未配置即优雅降级」，并修掉了因此产生的**无限重试死循环**。
3. 构建链路已恢复可用：`pnpm install --frozen-lockfile` / `npx tsc --noEmit` / `pnpm build` / `pnpm lint` / `pnpm test` 全部通过，并且 `.github/workflows/ci.yml` 会在 push/PR 上跑同一套。

## 1. 快速开始

```powershell
cd 'D:\000_蒲博伟_01_个人文件\GitHub\261130 Narratium.ai\Narratium'   # 注意外层目录只是壳

pnpm install --frozen-lockfile      # 依赖构建脚本按 pnpm-workspace.yaml 的策略跳过，属预期
pnpm dev                            # 开发模式（turbopack）
pnpm build                          # 产出静态站点到 out/
npx serve out -l 3000               # 预览产物 —— 不要加 -s（会把所有深链打回首页）
```

验证三件套（改动前后都跑一遍，全绿再提交）：

```powershell
npx tsc --noEmit
pnpm lint          # ESLint CLI（next lint 已弃用，Next 16 会移除）
pnpm test          # vitest run
pnpm build
```

端到端冒烟（可选，需本机 Edge/Chrome；证明"不再外联 + 不删数据"的不变量）：

```powershell
npx serve out -l 3120            # 另开一个终端
npm install --no-save playwright-core
$env:NODE_PATH="node_modules"; node scripts/verify-offline.mjs
```

## 2. 已完成（本轮）

| 项 | 结果 | 文档 |
|---|---|---|
| 外部依赖摘除 + 降级 | 5 处死接口收口到 `lib/config/remote-sources.ts`；断掉无限重试 | `ASSESSMENT-2026-11-30.md` §3 |
| **端到端验证** | 本机 Edge 无头回归 12/12 通过：三路由 0 跨域请求、0 console error、清 localStorage 后角色卡存活、无市场来源时改走本地导入；脚本 `scripts/verify-offline.mjs` | `ASSESSMENT-2026-11-30.md` §3.5 |
| **可移植性验证** | WSL2 Ubuntu 真 Linux 环境跑通 `--frozen-lockfile` + `build`（Exporting 3/3）；pnpm 10 兼容；443 个导入大小写 0 问题；补上缺失的 OG 图 | `ASSESSMENT-2026-11-30.md` §4.1 |
| **数据丢失修复（高危）** | 删掉「迁移即删光角色卡」的逻辑，旧字段改为读取兼容 | `SECURITY.md` §1.1 |
| **iframe XSS 修复（高危）** | 两处 iframe 去掉 `allow-same-origin`，模型生成的 HTML 拿不到本页 API Key | `SECURITY.md` §1.2 |
| 部署链路修复 | 锁文件、pnpm 构建策略、`serve -s`、`.dockerignore`、构建期变量 | `docs/DEPLOYMENT.md` |
| 改名方案 | 推荐 **Storyweft（织纬）**，附实测占用数据 | `NAMING.md` |
| 许可证结论 | AGPL-3.0 可继续维护，附合规清单 | `LICENSE-REVIEW.md` |
| 仓库策略 | 新建独立仓库 + 只读 upstream + FORK-NOTICE | `REPO-STRATEGY.md` |
| 项目理解 | 架构简报（660 行） | `PROJECT-BRIEF.md` |
| 构建/隐私/超时治理 | GA 硬编码清零、Vercel Analytics 开关、LLM 超时 120s 真生效、CI pnpm 对齐、单一锁文件、GETTING_STARTED 重写 | `NIGHT-LOG.md` 轮次 3 |
| 邮件自主值守 | 监听已接管，非本项目邮件不动 | `NIGHT-LOG.md` |

## 3. 卡点（需要人做决定或补条件）

| 卡点 | 影响 | 怎么解 |
|---|---|---|
| **本机没有 GitHub 写凭据** | 无法 push、无法建新仓库、无法验证写权限 | 配 PAT 或 SSH key（`REPO-STRATEGY.md` §5） |
| **新仓库名/项目名未拍板** | 改名与拆仓都等这个 | 从 `NAMING.md` 三选一 |
| 本机无 Docker | Docker **引擎**没实测；但 Dockerfile 的每一步已在 WSL2 真 Linux 上等价验证（安装、构建、静态产物） | 有 Docker 的机器上跑一次 `docker compose up -d --build` 收尾 |

## 4. 不要踩的坑（血泪版）

- ❌ **不要删** `components/Sidebar.tsx:383` 指向 `https://github.com/Narratium/Narratium.ai` 的链接 —— 那是 `LICENSE` 强制署名条款要求的，删了等于违约。
- ❌ **不要改** `localStorage` 键名（`narratium_tour_completed`、`narratium_character_files` 等）和 Google Drive 备份目录名 `NarratiumBackup` —— 会让老用户丢数据/找不到备份。改名清单在 `NAMING.md` §3。
- ❌ **不要用** `serve -s out` / SPA 回退 —— 静态导出每个路由是独立 HTML，`-s` 会把深链全打回首页（已实测）。
- ❌ **不要想当然**把 `NEXT_PUBLIC_*` 当运行时环境变量 —— 它们在构建期内联进 bundle，改了必须重新 build。
- ⚠️ 构建偶发 `UNKNOWN: unknown error, open 'out\404.html'`：Windows 杀毒/索引占用刚写入的文件，`Remove-Item out -Recurse` 后重跑即可，不是代码问题。
- ⚠️ github.com:443 存在间歇性连接重置（国内链路），失败先重试两三次再下结论。

## 5. 下一步优先级

1. **补 GitHub 写凭据** → 验证 `git push --dry-run` 成功（这是所有对外动作的前提）；
2. **拍板名字** → 新建独立仓库 → 全量历史推送 → 加 `FORK-NOTICE.md`；
3. 按 `NAMING.md` §3 改 20 处品牌文案 + 换 Logo/favicon；
4. 浏览器端回归 `/character-cards`（确认无重复请求风暴）；
5. 补 `CONTRIBUTING.md`（弃用 CLA，改 AGPL-3.0 授权声明）、`SECURITY.md`、`FORK-NOTICE.md`；
6. 依赖清理：`better-sqlite3`、`@types/better-sqlite3`、`@supabase/supabase-js`、`@vercel/analytics` 等**确认零引用**（详见 `PROJECT-BRIEF.md` §7.1 的 10 个候选），删掉可同时省掉原生编译与体积；顺带删掉 `package.json` 里指向不存在文件的 `"main": "electron/main.js"`；
7. 中期：把「角色市场」做成可插拔的本地/自托管源（当前已可配置，但缺一个开箱可用的默认源）；
8. 中期：升级 `next-pwa`（5.x 对 Next 15 已显老旧）或换 `@ducanh2912/next-pwa`。

## 6. 文档索引

见 `INDEX.md`。
