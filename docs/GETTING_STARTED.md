# Getting Started / 快速开始

> 本文件按**当前 fork 的实际情况**重写过（上游版本已过时：Node 版本、安装命令、Docker 命令、深链部署都有误）。
> 部署细节见 [`DEPLOYMENT.md`](./DEPLOYMENT.md)；接手维护先看 [`handoff/NEXT-SESSION.md`](./handoff/NEXT-SESSION.md)。

---

## English

### Prerequisites

- **Node.js 20 or newer** (verified on Node 20 and 26; the upstream guide claimed 16, which does not build)
- **pnpm 12** — the version is pinned in `Dockerfile` and `.github/workflows/build.yml` (a `packageManager` field would make pnpm write its own binaries into the lockfile, so we pin it where it actually runs)
- Git

### Install and run

```bash
git clone https://github.com/yichangxue/Narratium.ai.git
cd Narratium

cp .env.example .env    # optional: model endpoint / API key defaults
pnpm install --frozen-lockfile
pnpm dev                # http://localhost:3000
```

> `pnpm install` intentionally skips some native build scripts (`better-sqlite3`,
> `sharp`, ...). That policy lives in `pnpm-workspace.yaml`; see the comments there.

### Production build (static site)

```bash
pnpm build              # emits ./out — a fully static site
pnpm preview            # serves ./out on :3000
```

Do **not** serve `out/` in SPA mode (`serve -s`): every path would return the
landing page instead of its prerendered HTML. Plain `serve out` maps
`/character` to `character.html` correctly.

### Docker

```bash
docker compose up -d --build
```

`NEXT_PUBLIC_*` values are inlined at build time, so they are **build args**,
not runtime environment. Rebuild after changing them.

### Desktop packaging (optional)

```bash
npm install -g pake-cli
pnpm pake-win     # or pake-mac / pake-linux
```

### PWA bundle (optional)

Produces a deployable static bundle in `pwa-dist/` (HTML for every route,
`_next/` assets, `manifest.json`, generated `sw.js`), then checks that the six
essential files are present:

```bash
pnpm build:pwa
```

Upload the contents of `pwa-dist/` to a web root over HTTPS, and make sure
extensionless paths map to their `.html` file (see `DEPLOYMENT.md`).

### Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `UNKNOWN: unknown error, open 'out\404.html'` on Windows | antivirus/indexer holding the just-written file — delete `out/` and rebuild |
| Deep links show the landing page | you served with `-s` (SPA mode); use `serve out`, or configure clean URLs (see `DEPLOYMENT.md`) |
| `ERR_PNPM_OUTDATED_LOCKFILE` | `package.json` and `pnpm-lock.yaml` drifted — do not hand-edit the lockfile; update with `pnpm install --lockfile-only` |
| macOS app "is damaged" | `xattr -d com.apple.quarantine /Applications/<App>.app` |

---

## 中文

### 环境要求

- **Node.js 20 及以上**（本项目在 Node 20 / 26 实测通过；上游文档写的 16 根本构建不起）
- **pnpm 12** —— 执行一次 `corepack enable`，版本由 `package.json#packageManager` 决定
- Git

### 安装与开发

```bash
git clone https://github.com/yichangxue/Narratium.ai.git
cd Narratium

cp .env.example .env    # 可选：模型地址与 API Key
pnpm install --frozen-lockfile
pnpm dev                # 打开 http://localhost:3000
```

> 安装时会跳过部分原生依赖的构建脚本（`better-sqlite3`、`sharp` 等）。这条策略写在
> `pnpm-workspace.yaml` 里，原因见文件注释。

### 生产构建（纯静态站点）

```bash
pnpm build      # 产出 ./out
pnpm preview    # 在 :3000 预览
```

**注意**：不要用 `serve -s out`（SPA 模式），那会让所有路径都返回首页，预渲染的
`character.html` 等页面就访问不到了。正确的做法是 `serve out`。

### Docker

```bash
docker compose up -d --build
```

`NEXT_PUBLIC_*` 是**构建期**变量（会被内联进 JS），改完必须重新构建，运行时改环境变量无效。

### 桌面端打包（可选）

```bash
npm install -g pake-cli
pnpm pake-win     # 或 pake-mac / pake-linux
```

### 常见问题

| 现象 | 原因 / 处理 |
|---|---|
| Windows 构建报 `UNKNOWN: unknown error, open 'out\404.html'` | 杀毒/索引服务占用刚写入的文件，删掉 `out/` 重跑即可 |
| 深链打开是首页 | 用了 `serve -s`（SPA 模式），改用 `serve out`，或按 `DEPLOYMENT.md` 配 clean-url |
| 报 `ERR_PNPM_OUTDATED_LOCKFILE` | `package.json` 与锁文件脱节；不要手改锁文件，用 `pnpm install --lockfile-only` 同步 |
| macOS 提示应用已损坏 | `xattr -d com.apple.quarantine /Applications/<应用名>.app` |

### 下一步

- 接手/维护：[`handoff/NEXT-SESSION.md`](./handoff/NEXT-SESSION.md)
- 部署：[`DEPLOYMENT.md`](./DEPLOYMENT.md)
- 来源与许可：[`FORK-NOTICE.md`](../FORK-NOTICE.md)、[`LICENSE`](../LICENSE)
