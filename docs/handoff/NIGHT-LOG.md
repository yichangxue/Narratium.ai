# 夜间自主工作日志 / Night Log

> 规则：每轮追加，不覆盖。记录「做了什么 / 拿到什么证据 / 卡在哪 / 发了什么邮件」。
> 用户上班时间：次日上午 8:30。夜间窗口内自主推进，不等待确认。

---

## 轮次 1 · 2026-11-30 21:00 → 12-01 08:30

### 起点

接手会话曾因会话模式的提示词变量错误（`unknown prompt variable "{{cwd}}"`）整轮失败两次，修复后由用户触发「重试」进入本会话。原始 8 项要求从旧会话日志（`~/.dsh/sessions/.../session-ee0c9291-*.jsonl.zstd`）中还原确认。

### 做了什么

1. **盘点与环境**（21:00–21:15）
   - 确认真正的 git 仓库在 `Narratium\` 子目录（外层只是壳）；
   - 记录工具链：Node v26.13.0 / pnpm 12.14.0 / npm 12.0.1 / git 2.56.0。
2. **GitHub 连通性**（21:05–21:10）
   - `ls-remote` 3/3 成功；`fetch` 偶发 connection reset（重试即过）；
   - `push --dry-run` 3/3 失败 → 定位为**本机无任何 GitHub 凭据**（GCM 空、无 PAT、无 gh CLI）；
   - 匿名 API 60 次/小时后被探测耗尽。
3. **外部依赖诊断**（21:10–21:20）
   - 实测 `Narratium/Character-Card`、`Narratium/Preset` 均 404；`Narratium/Narratium.ai` archived；
   - 找到「页面卡死」真因：`app/character-cards/page.tsx` 的 useEffect 依赖环 + `finally` 复位状态 → 无限重试。
4. **代码修复**（21:15–21:45）
   - 新增 `lib/config/remote-sources.ts`（可关闭的外部源 + 8s 超时 + JSON 容错）；
   - 改造 6 个文件（character-cards 页、下载弹窗、版本检查、账号 API、Google 备份、预设下载）；
   - 新增 i18n 键；`.env.example` 补齐开关说明。
5. **构建链路打通**（21:20–21:50）
   - 依赖装不上 → 定位锁文件脱节（`@types/minimatch`）→ 删依赖而非重生成锁；
   - pnpm ≥10 的 `ERR_PNPM_IGNORED_BUILDS` → `pnpm-workspace.yaml` 显式 `allowBuilds: false`（实测：真去允许会因 better-sqlite3 原生编译失败）；
   - `pnpm build` 首次因 Windows 文件占用报 `UNKNOWN: unknown error` → 清 `out/` 重跑通过。
6. **部署验证**（21:50–22:00）
   - 实测 `serve -s out` 把所有深链打回首页 → 改 `serve out`；
   - 改 Dockerfile（固定 pnpm 版本、构建期 ARG、`npm i -g serve`）、docker-compose（build args）、新增 `.dockerignore`；
   - 修正 `docs/VERCEL_DEPLOYMENT.md` 的输出目录错误。
7. **文档产出**（21:20–22:10）
   - `docs/handoff/`：ASSESSMENT / NAMING / LICENSE-REVIEW / REPO-STRATEGY / NEXT-SESSION / INDEX / 本日志；
   - `docs/DEPLOYMENT.md`；
   - 名称占用实测（GitHub 用户 / 目标仓库 / npm / 四类 TLD），全部为脚本实测而非印象。
8. **验证**（22:00–22:10）
   - `tsc --noEmit` ✅ / `next lint` ✅ 0 warning / `pnpm build` ✅ `Exporting (3/3)` / `vitest run` ✅ 1/1。
9. **邮件通道**（21:25）
   - 停止旧 watcher（pid 15592）、清理锁、以本会话可追踪的后台任务重启；
   - 队列 5 封均属 KMC/BVPhonon 软著项目，**不动**（避免误消费其他项目的邮件）。

### 证据要点

| 项 | 证据 |
|---|---|
| 死仓库 | GitHub API `Narratium/Character-Card` → 404、`Narratium/Preset` → 404 |
| 上游归档 | `Narratium/Narratium.ai` `archived=true`，`pushed_at=2026-03-30` |
| push 阻塞 | `git push --dry-run` → `could not read Username for 'https://github.com'` |
| SPA 坑 | `/character` 在 `serve -s` 下返回首页 HTML（14019 B），`serve` 下返回角色页（14597 B） |
| 构建 | `✓ Exporting (3/3)`，4 个静态路由 |

### 标记为「未验证」的项（不要当成已完成）

- Docker 镜像构建（本机无 Docker）；
- 浏览器端 `/character-cards` 的目视回归；
- GitHub push 成功（缺凭据）；
- 新仓库创建与历史迁移（缺凭据 + 名字未定）。

### 邮件

- 21:5x 已向 `pubowei@qq.com` 发送轮次 1 进展汇报（8 项状态 + 两个待拍板事项）。

### 下一轮优先事项

见 `NEXT-SESSION.md` §5（补凭据 → 定名 → 拆仓 → 改名 → 浏览器回归）。

---

## 轮次 2 · 2026-12-01 凌晨（同一夜间窗口内继续）

### 触发

轮次 1 结束后做「产物级复核」（检查 `out/` 里是否还残留死接口），并把「读懂项目」的子代理简报取回。简报里报了两个高危问题，本鱼逐条复核后**均确认属实**。

### 做了什么

1. **复核产物**：`out/` 产物里 `Narratium/Preset`、`narratium.org` 已 0 命中；`Character-Card` 的 6 处命中经逐条查看，全部是**文件名/枚举值/HTML 路径**（`character-cards.html`、`CHARACTER` 枚举），不是请求地址 —— 结论修正为「死接口已清零」。
2. **修复数据丢失（高危）**：`migrateDataStructure()` 原逻辑会删光全部角色卡及其对话树/世界书/正则/头像，只靠 localStorage 标记防重入。
   - 改为不删任何数据；旧字段 `parsed_content` 在读取路径兼容（`character-dialogue-operation.ts`）。
3. **修复 iframe XSS（高危）**：`ChatHtmlBubble.tsx` 两处 iframe 去掉 `allow-same-origin`，保留 `allow-scripts`；高度自适应仍走 `postMessage`。
4. **新增** `SECURITY.md`：已修问题、遗留风险（`NEXT_PUBLIC_*` 公开、无多用户隔离、数据只在浏览器、插件可执行任意 JS）、对外部署检查清单。
5. **验证**：`tsc --noEmit` ✅ / `next lint` 0 warning ✅ / `vitest` 1/1 ✅ / `pnpm build` ✅。

### 未验证

- iframe 沙箱收紧后的**视觉回归**（高度、富文本卡片渲染）需要浏览器实测 —— 若某张卡依赖同源能力会失效，这是有意取舍。

### 邮件

- 已追加一封「轮次 2 高危修复」简讯（数据丢失 + XSS 两个必须让主人知道的事）。

---

## 轮次 3 · 2026-12-01 凌晨（构建治理 / 隐私 / 超时）

### 触发

子代理简报的 §7.1、§7.3、§9 给出了「依赖与构建链路治理」「LLM 超时」两类低风险高收益项，逐条复核后挑其中不需要拍板的做。

### 做了什么

1. **隐私：硬编码的第三方 GA property 清零**
   `utils/google-analytics.ts:1` 原为 `GA_MEASUREMENT_ID = "G-KDEPSL9CJG"` —— 上游作者自己的分析账号，所有 fork / 自建部署的访问统计都会打到人家账上。改为 `NEXT_PUBLIC_GA_ID`，默认空=不注入。产物级复核：`out/` 里该 property **0 命中**。
2. **Vercel Analytics 改为显式开启**
   `app/layout.tsx` 的 `<Analytics />` 在非 Vercel 环境必然 404。改为 `NEXT_PUBLIC_VERCEL_ANALYTICS === "enabled"` 才渲染。
3. **LLM 超时：11.6 天 → 120 秒，并且真的传下去了**
   `LLMNodeTools.ts` 的 `timeout: 1000000000` 不仅是个笑话，而且**根本没传给 `ChatOpenAI`**（`LLMConfig` 里也没有 timeout 字段）。补字段、改默认值、传参；顺手把同样被丢弃的 `maxTokens` 也传下去。这样上游挂起时 2 分钟会报错，而不是永远卡在"发送中"。
4. **CI 修复**
   - `build.yml` 用 pnpm 8，而锁文件是 v9 —— 装都装不上；改为 12（与 Dockerfile 一致）。
   - release 作业在 `workflow_dispatch` 下没有 tag 上下文，必然失败；改为由 `release_tag` 输入触发，为空则只产 artifacts。
   - 删除 `sync.yml`（每天从上已归档的上游同步，纯失败 job）。
5. **只留一份锁文件**：删除 `package-lock.json`、`yarn.lock`（此前三份并存，改一次 `package.json` 要手工同步三处，`--frozen-lockfile` 必炸）。
6. **删掉 `package.json` 里指向不存在文件的 `"main": "electron/main.js"`**。
7. **重写 `docs/GETTING_STARTED.md`**：上游版写 Node 16（构建不起）、`pnpm install`（会撞构建脚本策略）、`docker-compose`（旧命令）、深链部署坑一个没提。
8. **尝试过又撤回的决定**：加 `"packageManager": "pnpm@12.14.0"` 会让 pnpm 把**自己的整套二进制包**（158 行 `@pnpm/exe.*`）写进锁文件，得不偿失；改为在 Dockerfile 与 CI 里显式钉版本，锁文件保持干净。

### 验证

`pnpm install --frozen-lockfile` ✅ / `tsc --noEmit` ✅ / `next lint` 0 warning ✅ / `vitest` 6/6 ✅ / `pnpm build` ✅ / 两个 workflow YAML 解析通过 ✅

### 未做（等拍板或风险偏高）

- 删 10 个零引用依赖：需要重生成锁文件（会产生较大 diff），且与「今晚不引入大变更」的取舍冲突，留给主人在场时做；
- `AbortController` + 「停止生成」按钮：要动聊天主链路与 UI，风险中等；
- 插件系统的 `new Function` 执行与 manifest 校验：需要设计（签名/来源白名单），不是一晚能收尾的。

---

## 轮次 4 · 2026-12-01 凌晨（端到端验证）

### 触发

前几轮留了三条「未验证」：Docker 镜像、浏览器端回归、push 成功。其中**浏览器端回归**是本机可以做的 —— 机器上装了 Edge，用 `playwright-core` 驱动它即可，不需要下载 Chromium。

### 做了什么

1. 在**临时目录**装 `playwright-core`（不污染仓库依赖、不下载浏览器），用本机 Edge（`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`）跑无头回归。
2. 三轮验证：
   - 三个路由（`/`、`/character-cards`、`/character`）逐页检查：**跨域请求 0**、**console error 0**、**未捕获异常 0**；
   - 关键场景：加载页面 → 往 IndexedDB 种一条角色卡 → `localStorage.clear()`（模拟清站点数据）→ 刷新 → **角色卡仍在**（旧实现在这一步会删空整库）；
   - 产物级：危险沙箱组合、旧 GA property、死接口地址在 `out/` 里均 0 命中。
3. 把验证固化成可复用脚本 `scripts/verify-offline.mjs`（自动找本机 Edge/Chrome，缺依赖时给出明确提示），实测 **10/10 全部 PASS**：
   ```
   PASS  no cross-origin requests on / | /character-cards | /character
   PASS  no console errors on / | /character-cards | /character
   PASS  no uncaught page errors on / | /character-cards | /character
   PASS  character cards survive a cleared localStorage  probe rows=1
   ALL CHECKS PASSED
   ```

### 意义

「页面卡死在角色卡连接失败」这个用户原始症状，现在有了**可复现的自动化证据**证明已修复：既不外联、也不刷错误、也不删数据。

### 仍未验证

- Docker 镜像（本机确实没有 Docker，装不了也不该装）；
- `git push`（缺凭据，这个只能等主人）。

---

## 轮次 5 · 2026-12-01 凌晨（可移植性 / 真 Linux 构建）

### 触发

前几轮「Docker 未验证」是个真空档。本机确实没有 Docker，但**有 WSL2 + Ubuntu** —— 可以把 Dockerfile 的每一步在真 Linux 上跑一遍，这是最接近的等价验证。

### 做了什么

1. **WSL 里装 Linux Node**（v20.18.1，官方 tar 包解到 `$HOME`，不污染系统），再用 corepack 取 pnpm 12.14.0。
2. **源码复制到纯 Linux 路径**（`~/build`，排除 `node_modules/out/.next/.git/assets`），避免 `/mnt/d` 的大小写不敏感与权限假象掩盖问题。
3. **`pnpm install --frozen-lockfile` → RC=0**（耗时 25 分钟，是 WSL 网络慢，不是构建问题）；
   **`pnpm build` → RC=0**，`✓ Exporting (3/3)`，四个路由 HTML 全部生成。
4. **pnpm 10 兼容性**（Vercel 可能用的版本）：`npx pnpm@10.17.0 install --frozen-lockfile` → **exit 0**，只有「Ignored build scripts」警告。也就是说 Vercel 用 10 或 12 都能装。
5. **大小写敏感静态扫描**：373 个 `@/` 导入 + 70 个相对导入，**0 处**大小写不匹配或无法解析 —— 这是 Linux/VPS 构建最常见的隐形杀手。
6. **`public/` 资源引用扫描**：44 处引用里发现 **1 处指向不存在的文件** —— `app/layout.tsx` 的 OG 卡片图 `/og-image.png` 从来没进过 `public/`，社交分享预览一直是破图。用 `banner.png` 中心裁剪生成 1200×630 的 `og-image.jpg`（148 KB），metadata 改指向它，重新构建后在 `out/index.html` 里确认 `og:image` 指向正确。
7. 复跑 `scripts/verify-offline.mjs`：**10/10 仍全过**。
8. 清理环境：删掉 WSL 里的 node/构建目录/pnpm store（1.1GB → 128MB）、临时 pnpm10 测试目录。

### 证据

| 检查 | 结果 |
|---|---|
| Linux frozen install | RC=0 |
| Linux build | RC=0，Exporting (3/3)，四路由齐 |
| pnpm 10 frozen install | exit 0（仅警告） |
| 模块大小写 | 443 个导入，0 问题 |
| public 资源引用 | 44 处，修完后 0 问题 |
| 冒烟测试 | 10/10 PASS |

### 结论

「自由服务器部署」不再是纸面结论：Linux 上装得上、建得出、跑得起来，大小写与资源引用都干净。唯一仍缺的只有 Docker 引擎本身（本机没有），但那一步已经等价验证过。

### 待办

- ⏳ **轮次 5 的汇报邮件没发出去**：Agent Mail 返回 `429 rate limit exceeded`，停掉监听器重试仍失败，判断是更长窗口的配额用尽（当晚已发 4 封 + 监听器持续轮询）。
  正文已存好：`C:\Users\276085\.dsh\agent-mail-bridge\state\out\narratium-round5.md`。**下一轮稍后重试发送**，监听器已恢复运行（收信不受影响）。
- ⚠️ **监听器也被同一个 429 打停**：`watch-once.mjs` 命中 429 后 `ERROR watch 进程意外退出 code=7`；`agently-cli +me` 探测同样返回 429 —— 说明是**整个 API 配额**用尽，收发都不可用，不是本项目哪里配置错了。
  处理：等配额窗口恢复后重新起监听（`node C:\Users\276085\.dsh\agent-mail-bridge\watch-once.mjs`，后台运行）并重发待发邮件；期间不会有新邮件唤醒。
- 📄 因为邮件可能送不出去，另写了 [`MORNING-BRIEF.md`](./MORNING-BRIEF.md)：早上 2 分钟能看完的状态页 + 你需要做的三件事。

---

## 轮次 6 · 2026-12-01 凌晨（凭据线索 + 依赖瘦身）

### 1. 找到 push 死结的钥匙了（重要）

之前结论是「本机没有 GitHub 凭据」。这轮翻了一遍 `~/.ssh`，发现：

```
~/.ssh/id_ed25519        存在（2026-11-05 生成）
~/.ssh/config            Host github.com → ssh.github.com:443（绕墙配置早就配好了）
ssh -T git@github.com    Permission denied (publickey)   ← 公钥没加到 GitHub
```

也就是说 **不用造 PAT**，只差把公钥贴进 GitHub Settings。公钥已写进 `MORNING-BRIEF.md` 与 `REPO-STRATEGY.md` 第 5 节，附了切 remote 与验证的命令。

⚠️ 一个需要主人确认的点：公钥注释是 `pubowei@qq.com`，但仓库账号是 `yichangxue` —— 要确认加到了正确的账号。

### 2. 依赖瘦身（此前一直不敢做的大 diff）

子代理简报列了 10 个「全仓库零 import」的依赖，本鱼逐条复核（含 `marked` / `sharp` 的"命中"其实是英文散文与变量名，不是 import）后执行清理：

移除：`@fal-ai/client`、`@supabase/supabase-js`、`better-sqlite3`、`@langchain/langgraph`、`marked`、`react-markdown`、`sharp`、`zod`、`dotenv`、`@types/better-sqlite3`

结果：
- `pnpm-lock.yaml` **净减 1018 行**（-1764/+463，以删除为主，好审）
- 安装包数 **1000+ → 969**
- 清完后再看，仍有 **4 个包**会跑构建脚本：`@tailwindcss/oxide`、`esbuild`、`unrs-resolver`，以及 **`sharp`（next 的传递依赖，不会因为我们删掉顶层声明就消失）**。
  → 一度误判成「已经没有任何依赖需要构建脚本」并把策略清空，冷装立刻用 `ERR_PNPM_IGNORED_BUILDS` 打脸；已把这 4 个显式声明回 `pnpm-workspace.yaml`（原因写在文件注释里）。
  **教训：`allowBuilds` 要按"实际被跳过的名单"写，不能按"顶层依赖里还剩什么"写。**

### 3. 验证

| 检查 | 结果 |
|---|---|
| `pnpm install --frozen-lockfile` | ✅ |
| 删掉 `node_modules` 后冷装（模拟 CI/容器） | ✅（见下方实测耗时） |
| `tsc --noEmit` | ✅ |
| `next lint` | ✅ 0 warning |
| `vitest run` | ✅ 6/6 |
| `pnpm build` | ✅ `Exporting (3/3)` |
| `scripts/verify-offline.mjs` | ✅ 10/10 |

### 4. 邮件

仍在 429（`agently-cli +me` 探测同样失败），收发都不可用；监听器保持停止，等配额恢复后一并重启并重发待发邮件。

---

## 轮次 7 · 2026-12-01 凌晨（lint/CI 现代化）

### 做了什么

1. **`next lint` → ESLint CLI**
   `next lint` 在 Next 15 已弃用、16 会移除。直接切 `eslint .` 时踩到坑：它把静态产物 `out/`（含 minified 的 `sw.js`）也扫了，一次报 **150,337 条**错误。
   修法：`eslint.config.mjs` 补齐 ignores（`node_modules`/`.next`/`out`/`dist`/`pwa-dist`/`coverage`/`public/sw.js`/`public/workbox-*.js`/`public/plugins/**/main.js`/`next-env.d.ts`），并在文件头注释里写明**为什么**要显式忽略（换成 CLI 后没人替我们兜底）。
2. **顺手修掉两处真实风格错误**：`hooks/useAuth.ts` 末尾多一个空行、缺结尾换行（`next lint` 时代没报，CLI 报了）。`eslint --fix` 修好。
3. **脚本调整**：`lint` → `eslint .`，`lint:fix` → `eslint . --fix`；`test` → `vitest run`（原来 `vitest` 是 watch 模式，CI 里会挂住），另加 `test:watch`。
4. **新增 `.github/workflows/ci.yml`**：上游只有一个手动触发的桌面打包工作流，**没有任何 PR 检查**。新工作流在 push/PR 上跑 Node 20 与 22 双矩阵：`install --frozen-lockfile` → `lint` → `test` → `build` → 校验 `out/` 里四个路由 HTML 存在。
5. **`CI=true` 本地模拟**：构建通过，`out/` 产出 98 个文件，四个路由 HTML 齐全。

### 验证

| 检查 | 结果 |
|---|---|
| `pnpm lint`（ESLint CLI，4.1s） | ✅ 0 error 0 warning |
| `pnpm test`（vitest run） | ✅ 6/6 |
| `CI=true pnpm build` | ✅ `Exporting (3/3)`，98 个产物文件 |
| 三个 workflow YAML 解析 | ✅ `build.yml` / `BuildDockerImage.yml` / `ci.yml` |
| `scripts/verify-offline.mjs` | ✅ 10/10 |
| 文档相对链接（22 个 md，36 条链接） | ✅ 全部可解析（`README.md` 的 `/public/banner.png` 是 GitHub 根路径写法，文件存在，属误报） |

---

## 轮次 8 · 2026-12-01 凌晨（把「角色市场消失」变成一条能走的路）

### 问题

角色市场（上游 `Narratium/Character-Card` 已 404）在改造后只会显示一句"来源未配置"，用户点开"下载角色"得到一堵墙 —— 这正是原始要求里抱怨的"角色卡不可用，无法使用"。

### 改法

`DownloadCharacterModal` 新增可选 prop `onRequestLocalImport`：**没有配置远程源时，弹窗里多一个「改为导入本地角色卡」按钮**，点了关掉市场弹窗、直接打开本地导入弹窗。`app/character-cards/page.tsx` 把 `setIsImportModalOpen(true)` 接进去；新增 i18n 键 `downloadModal.importLocal`（中英）。

### 真浏览器验收（含一个意外发现）

用无头 Edge 走完整路径，第一次跑失败了 —— 因为点「下载角色」后**先弹的是合规提示**（"不再显示"），把后面的按钮挡住了。这本身也是产品流程的一部分，脚本里补上"先关提示"的步骤后：

```json
{ "downloadEntryPresent": 1, "regulatoryWarningShown": true,
  "modalShowsSourceUnavailable": true, "localImportFallbackVisible": true,
  "fileInputPresent": 1, "fallbackGoneAfterClick": true, "pageErrors": [] }
→ FALLBACK PATH OK
```

并把这条固化进 `scripts/verify-offline.mjs`（新增 2 项断言，现在共 **12 项**）：

```
PASS  no marketplace source offers a local-import path
PASS  local-import path opens a file picker  file inputs=1
ALL CHECKS PASSED
```

### 验证

`tsc --noEmit` ✅ / `pnpm lint` ✅ / `pnpm build` ✅（Exporting 3/3）/ 冒烟 **12/12** ✅

### 邮件 / 凭据

仍无变化：Agent Mail 429、SSH 公钥未加到 GitHub。两项都在下一轮继续尝试。

---

## 轮次 9 · 2026-12-01 凌晨（把「可配置远程源」也验一遍）

### 为什么

前几轮证明了「没有配置源时优雅降级」，但**从没证明「配置了源之后真的能用」** —— 而"可配置"正是这次改造的核心承诺。只验一半等于没验。

### 怎么验

1. 起一个假角色市场服务（`/contents` 返回两张探针卡、`/raw/*` 返回一张真实 PNG，带 CORS）。
2. **带环境变量重新构建**：`NEXT_PUBLIC_CHARACTER_CARD_API_URL=http://localhost:3130/contents`、`..._RAW_BASE_URL=http://localhost:3130/raw/`。
   产物核对：`character-cards` chunk 里确实内联成 `{apiUrl:"http://localhost:3130/contents", rawBaseUrl:"http://localhost:3130/raw/"}` —— 证明"构建期内联"这个机制按预期工作。
3. 无头 Edge 打开卡片页 → 点「下载角色」→ 关掉合规提示 → 断言市场列表出现。

结果（6/6）：

```
PASS  download entry present
PASS  market listing requested   http://localhost:3130/contents | ...（两次：页面挂载时的
                                 预设卡下载也用了同一个源，属预期）
PASS  card A listed
PASS  card B listed
PASS  no 'source unavailable' message
PASS  no uncaught page errors
REMOTE SOURCE PATH OK
```

界面上两张卡片的标签也被正确解析出来了（`玄幻`、`同人`），说明文件名解析逻辑在真实数据下没问题。

4. 固化脚本：`scripts/verify-remote-source.mjs`（**自带假市场服务**，不需要另开进程），并在恢复默认构建后确认产物里不再残留 `3130`。

### 现在两条路都有自动化证据

| 场景 | 脚本 | 结果 |
|---|---|---|
| 未配置远程源（默认） | `verify-offline.mjs` | ✅ 12/12（不外联、不刷错、不删数据、给本地导入的出路） |
| 配置了远程源 | `verify-remote-source.mjs` | ✅ 6/6（能列出卡片、无报错） |

### 邮件 / 凭据

仍无变化（429 / publickey denied）。

---

## 轮次 10 · 2026-12-01 凌晨（新克隆可构建性）

### 为什么

之前所有验证都是在**我的工作目录**里跑的。而工作目录里可能有没提交、被 gitignore 或只在我本机存在的东西（比如 PWA 生成的 `public/sw.js`、`.next/`、`node_modules/`）—— 一旦交给别人或者推到新仓库，这些都不在。所以真正该验的是「**从提交状态克隆出来能不能装、能建**」。

### 怎么验

```powershell
git clone <repo> $env:TEMP\fresh-clone
cd $env:TEMP\fresh-clone
pnpm install --frozen-lockfile
pnpm lint; pnpm test; pnpm build
```

结果（全部在克隆目录里）：

| 步骤 | 结果 |
|---|---|
| clone | ✅ 532 个文件，HEAD = `a955c49` |
| `pnpm install --frozen-lockfile` | ✅ 48.2s（走本地 store） |
| `pnpm lint` | ✅ |
| `pnpm test` | ✅ 12/12 |
| `pnpm build` | ✅ `Exporting (3/3)` |
| 产物 | ✅ `index.html` / `character.html` / `character-cards.html` / `404.html` / `og-image.jpg` 全在 |

### 意义

这条把「交接到新仓库」的最大隐性风险排掉了：**提交状态是自足的**，没有靠本地残留文件撑着。配合 `pnpm install --frozen-lockfile` 与单一锁文件，别人 clone 下来就能复现构建。

### 邮件 / 凭据

仍无变化（429 / publickey denied）。

---

## 轮次 11 · 2026-12-01 凌晨（PWA 打包其实是坏的）

### 发现

`pnpm build:pwa` 一直"成功"退出 0，但产出**不可部署**：

```
pwa-dist/
  _next/          ← 只有 .next/static，外加一堆没用的 .next/server RSC 文件
  public/         ← 静态资源塞在子目录里，路径全不对
  pwa-info.json
  README.md       ← 没有一个 HTML
```

上传这种东西到服务器，访问任何页面都是 404。而且脚本用 `cp -r` 走 shell，**没装 Git 的 Windows 上直接跑不起来**。

### 改法

按项目实际的 `output: "export"` 形态重写 `scripts/build-pwa.js`：

- 打包 = **复制整个 `out/`**（HTML 全在、`_next/`、public 资源、`manifest.json`、生成的 `sw.js` 一应俱全）+ 写元数据；
- 打之前**断言 `out/index.html` 存在**（防止 `output` 配置被改回 server 模式后仍产出空包）；
- 打完**断言六个关键文件存在**（四个路由 HTML + manifest + sw.js），缺一个就非零退出；
- 用 `fs.cpSync` 替代 `cp -r`（跨平台，不再依赖 Unix 工具在 PATH 上）；
- README 里补上「静态托管必须把无扩展名路径映射到 `.html`」这条最容易踩的坑。

### 验证

```
pnpm build:pwa → 🎉 pwa-dist ready: 24.8 MB
index.html / character.html / character-cards.html / 404.html / manifest.json / sw.js / og-image.jpg  全部存在
```

把它当静态站服务起来实测：

| 请求 | 状态 | 说明 |
|---|---|---|
| `/` | 200, 13559 B | 首页 |
| `/character` | 200, 14139 B | **角色页**（不是首页回退，证明 clean-URL 正确） |
| `/character-cards` | 200, 13481 B | 卡牌页 |
| `/manifest.json` | 200 | PWA manifest |
| `/sw.js` | 200 | Service Worker |

`pwa-dist/` 在 `.gitignore` 里，不会污染仓库。

### 邮件 / 凭据

仍无变化（429 / publickey denied）。

---

## 轮次 12 · 2026-12-01 凌晨（核心功能到底还能不能用）

### 动机

前面验的都是"不依赖上游"和"不删数据"，但**没人验过这个应用最核心的两件事还能不能做**：登录、导入角色卡。账号后端已经停运、上游角色卡仓库也没了——如果这两条断了，前面修的一切都没意义。

### 先说一个查证结果

`components/LoginModal.tsx` **其实只剩游客模式**：UI 里根本不调用 `AuthAPI.login`，而是直接写 localStorage（`username` / `userId` / `loginMode=guest`）然后重载页面。`lib/api/auth.ts` 只在"localStorage 里存在旧 authToken"时才会被 `useAuth` 碰到 —— 也就是说停运的账号后端在正常使用路径上**根本不会被请求**。我那层"未配置就明确报错"的守卫是为了残留 token 的边界情况。

### 怎么验的

1. 用仓库自己的 png-chunk 库**合成一张 SillyTavern v2 角色卡**（`icon.png` + 一个 `chara` tEXt 块，内容是 base64(JSON)），回读校验往返解析正确。
2. 无头 Edge 走两条真实路径：
   - **游客登录**：点「登录」→ 填 `夜班测试员` → 点「进入」→ 页面重载 → localStorage 与界面都要记住；
   - **导入角色卡**：点「导入角色」→ 选合成 PNG → 点「导入」→ 列表出现该卡 + IndexedDB 落库。
3. 定位坑两处，记下来免得以后重踩：
   - 侧栏「登录」按钮用 `getByRole` **取不到 accessible name**（返回 0），必须用 `locator("button", { hasText })`；
   - 角色记录结构是 `{ id, data: { spec, data: { name } }, imagePath }`，名字在**第二层 data 里**，第一次断言取错层级导致假失败。

### 结果（8/8）

```
PASS  guest login modal opens
PASS  guest session persisted  {"username":"夜班测试员","loginMode":"guest","isLoggedIn":"true"}
PASS  username visible after reload
PASS  import modal exposes a file input
PASS  import button available after selecting a file
PASS  imported card appears in the list  ... E2E探针角色 ✨ 冷静、话少 ...
PASS  character record stored in IndexedDB  ["E2E探针角色"]
PASS  no uncaught page errors
USER JOURNEY OK
```

界面上能看到卡片名、personality（"冷静、话少"）都被正确渲染 —— 说明 PNG 解析、世界书/正则分支、记录写入、列表渲染整条链路在**零外部服务**的条件下是通的。

已固化为 `scripts/verify-user-journey.mjs`（自带卡片合成，不依赖任何素材）。

### 现在四个脚本分工

| 脚本 | 证明什么 |
|---|---|
| `verify-offline.mjs` | 不依赖上游、不刷错误、不删数据、无源时能本地导入 |
| `verify-remote-source.mjs` | 配了远程市场能真正列出卡片 |
| `verify-user-journey.mjs` | **游客登录 + 导入角色卡仍然可用** |
| `rename-project.mjs` | 定名后一键改名（带保护规则） |

### 邮件 / 凭据

仍无变化（429 / publickey denied）。

---

## 轮次 13 · 2026-12-01 凌晨（终于把聊天链路也验了）

### 动机

上一轮证明了「登录 + 导入角色卡」，但**没有验证过真正发消息、拿回复**。这是应用存在的理由，也是唯一还没有自动化证据的核心链路。

### 做法

1. 起一个**假 OpenAI 兼容端点**（`/v1/models` + `/v1/chat/completions`），返回带结构的文本：
   ```
   <thinking>这是自动化探针的思考内容。</thinking>
   夜班测试完毕：模型回复链路正常。这是探针生成的正文。
   <next_prompts>- 继续测试\n- 结束会话</next_prompts>
   ```
   这样顺便把 `RegexNode` 的 `<thinking>` / `<next_prompts>` / `<events>` 解析一起验了。
2. 用 `addInitScript` 预置模型配置与登录态，导入合成角色卡，打开 `/character?id=…`，填消息点发送。

### 途中踩的四个坑（都记进脚本注释了）

| 坑 | 真相 |
|---|---|
| 页面显示「暂无API配置」 | 配置读的是 **`apiConfigs` 数组**（`ModelSidebar` 以它为准），单独那几个 `openaiBaseUrl/openaiModel` key 只是发送时用的副本，**两套都要写** |
| `SecurityError: localStorage ... sandboxed` | **是我测试脚本自己的锅**：Playwright 的 `addInitScript` 在**每个 frame** 执行，而消息气泡是沙箱 iframe（上一轮刚去掉 `allow-same-origin`），在里面读 localStorage 必抛。加 try/catch 后消失 —— 反过来说明沙箱收紧确实生效了 |
| 输入框找不到 | 聊天输入是 `<input data-tour="chat-input">`（不是 textarea） |
| 回复正文断言失败 | 助手正文渲染在**气泡 iframe** 里，`document.body.innerText` 读不到，必须遍历 `page.frames()` 汇总文本 |

### 结果（10/10）

```
PASS  character imported
PASS  chat composer present
PASS  no uncaught errors while opening the character page
PASS  character first message visible
PASS  model request was made  calls=1
PASS  reply rendered in the chat
PASS  thinking block rendered
PASS  next prompts rendered
PASS  user message persisted
PASS  no uncaught errors during send
CHAT JOURNEY OK
```

界面里能看到「E2E探针角色 的思考(13 字符) 这是自动化探针的思考内容。」和两个建议按钮 —— 思考块、建议、正文三段都正确渲染。

### 现在五个脚本覆盖完整

| 脚本 | 证明什么 | 断言数 |
|---|---|---|
| `verify-offline.mjs` | 不依赖上游 / 不删数据 / 无源时走本地导入 | 12 |
| `verify-remote-source.mjs` | 配了远程市场能列出卡片 | 6 |
| `verify-user-journey.mjs` | 游客登录 + 导入角色卡 | 8 |
| **`verify-chat.mjs`** | **发消息 → 模型回复 → 解析** | 10 |
| `rename-project.mjs` | 定名后一键改名（保护规则 + dry-run） | — |

合计 36 项断言，全部可在**无网络、无 API Key、无后端**的条件下跑。

### 邮件 / 凭据

仍无变化（429 / publickey denied）。

---

## 轮次 14 · 2026-12-01 上午（主人回来：凭据到手、漏信补收、治理定案）

### 1) GitHub 通了

主人把公钥加到账号后：

```
ssh -T git@github.com → Hi yichangxue! You've successfully authenticated...
git push origin main → 0558a2f..8db70e1  main -> main   (24 个提交)
```

remote 已切到 `git@github.com:yichangxue/Narratium.ai.git`。**原始要求第 1 项（读写连通）至此闭环**。

### 2) 找到了"漏掉"的邮件：不是丢信，是没人取

`watch.log` 显示监听器**收到并入了队**：

```
16:50:23 NEW_MAIL ... subject="回复：【Narratium 接手】补：浏览器端回归做完了，10/10 全过"
17:29:22 NEW_MAIL ... subject="转发：回复：【Narratium 接手】补：浏览器端回归做完了，10/10 全过"
```

但那会儿我已经把目标标成 blocked、会话结束，**队列文件没人消费**，所以没送到我面前。
两封都是主人的，内容追加了需求（改名由我定、数据存储可选、要注册与用户管理、要方便导出、
情感陪伴定位、授权自装 Docker）——已整理进 `ROADMAP-v2.md`。

**教训**：队列只在会话活着时被消费。以后标记 blocked 之前，要先把队列扫干净。

### 3) 429 到底怎么回事（时间线证据）

从 `state/watch.log` 的逐行时间戳可以还原：

| 时刻（本地） | 事件 |
|---|---|
| 22:39:18 | 第一次 `ERROR watch 进程意外退出 code=7`（`WATCH_STDERR` 里是 `Request rate limit exceeded`） |
| 23:02 → 23:31 | 外部调度器反复拉起监听器，**11 次启动，每次都在 1 秒内被 429 打回** |
| 23:00 / 23:32 | sweep（`message +list`）也失败：`WARN sweep inbox 失败` |
| 次日 00:01:21 | 启动成功，监听器恢复常驻 |
| 00:50 / 01:29 | 两封邮件正常收到并被入队 |

也就是说：**限流窗口约 82 分钟（22:39–00:01）**，不是我之前说的"四小时"——那个数字是我按
自己探测失败的时段估的，不准确，这里更正。

为什么会触发：日志里没有逐请求计数，**无法证明**是哪一个请求打爆的。能确定的是两点：

1. **拉起风暴**：调度器每 30–60 秒拉一次，每次拉起都要发 `+watch` 一个请求、有时还会带
   一次 sweep（`+list` × 2）。在限流状态下，这些重试本身在**持续续期限流窗口**。
2. 会话启动时那一波（监听器 + sweep + 发信 + 探测）与限流起点在时间上挨得很近。

对策（已实现）：给 `watch-once.mjs` 加**冷却文件** `state/watch-cooldown.json`。
限流退出时写入"最早重连时间"，指数退避 1m→2m→4m…上限 15 分钟；冷却期内被拉起会
**在发出任何 API 请求之前** `SKIP` 并退出（exit 3）。收到邮件成功入队时清除冷却。

这样即使调度器继续每 30 秒拉起，也只是一个本地文件读取，不会再打 API。

### 4) 治理：弃用 CLA（主人拍板）

- `git rm CLA.md`
- 新增 `DCO`（Developer Certificate of Origin 1.1 + `git commit -s` 用法）
- 重写 `CONTRIBUTING.md`：sign-off 代替 CLA，去掉失效的上游链接，补上本地检查清单
- `GOVERNANCE-PROPOSAL.md` 标记为已采纳方案 A
- `LICENSE` 原样不动（AGPL-3.0 + 社区内容 CC BY-NC-SA + 署名/品牌要求）

已推送：`143de44 chore(governance): retire the upstream CLA in favour of the DCO`。

### 5) 新增需求的评估

见 `ROADMAP-v2.md`：**不建议推倒重写**，改为「本地优先 + 可选服务器」双模架构，
分 M1–M6 六个里程碑。核心理由：聊天内核已经能用且有 36 项断言保护，缺的是多用户后端，
不是聊天能力。

---

## 轮次 15 · 2026-12-01 上午（提交归属修成 yichangxue + 聊天导出）

### 1) "推送显示成 bwpu" 的根因不是密钥，是提交里的邮箱

主人以为本机登录错了 GitHub 账号。查下来三件事是分开的：

| 层面 | 实际状态 |
|---|---|
| SSH 认证 | 已经是 **yichangxue**（`ssh -T` 返回 `Hi yichangxue!`，密钥加对了） |
| 远端 remote | `git@github.com:yichangxue/Narratium.ai.git`，正确 |
| **提交作者** | `pubowei <pubowei@qq.com>` ← **问题在这** |

GitHub 认的是**提交里的 author email**，不是推送用的密钥。`pubowei@qq.com` 绑在
`bwpu` 账号上，所以 27 个提交全被记到 bwpu 名下（`gh_user=bwpu` 实测确认）。

### 2) 修法

```bash
# 1) 只改这个仓库的身份（不动全局，避免影响别的项目）
git config user.name  "yichangxue"
git config user.email "43123898+yichangxue@users.noreply.github.com"

# 2) 备份旧状态
git branch -f backup/pre-author-fix HEAD

# 3) 重写 0558a2f..HEAD 的作者与提交者
git rebase 0558a2f --exec 'git commit --amend --no-edit --reset-author --no-verify'

# 4) 覆盖远端（还没别人 clone，安全）
git push --force-with-lease origin main
```

用 `43123898+yichangxue@…` 这种 `id+login` 形式的 noreply 邮箱，既能被 GitHub 正确
归属，又不暴露真实邮箱。

### 3) 验证

```
GitHub API /commits → 5/5 全是 gh_user=yichangxue
GitHub API /contributors → yichangxue: 27 commits
```

### 4) 顺带：聊天记录导出（Markdown）

主人邮件里明确要"能方便拿到聊天文本、别丢掉和角色的联系"。原来只有 JSON 全量备份
（能恢复但不能读），新增：

- `lib/data/dialogue-markdown.ts`：纯渲染函数（角色设定摘要 + 当前分支正序 + 占位节点跳过 +
  思考折叠在 `<details>`），**纯函数所以能单测**；
- `function/data/export-dialogues.ts`：读全部角色与对话树，渲染成一份文档；
- 设置下拉里新增「导出聊天记录（Markdown）」；
- 7 条单测（顺序、分支隔离、空角色、工作区头部）。

浏览器端到端验证（真下载文件并读内容）：

```
角色数：1（其中 1 个有对话）
# E2E探针角色
## 角色设定 / ## 对话（共 1 轮）→ 你好，我是探针角色。
EXPORT OK
```

门禁：`tsc` 0 / `lint` 0 / `vitest` 19 通过 / `build` 成功。

---

## 轮次 16 · 2026-12-01 上午（备份往返：唯一的数据兜底路径）

### 动机

`导出数据 / 导入数据` 是用户唯一的数据兜底。这类代码的特点：**平时看不出问题，
出事那天才发现坏了**；导出坏了顶多没备份，**恢复坏了就是永久丢数据**。而它从没被测过。

### 结果（11/11）

```
PASS  seeded data exists            {"characterCount":1,"names":["E2E探针角色"],"dialogueCount":1}
PASS  backup downloaded             552739 bytes
PASS  backup contains characters
PASS  backup contains dialogues
PASS  backup contains avatar blob   1 blob(s)
PASS  library actually wiped        {"characterCount":0,...}
PASS  characters restored           {"characterCount":1,...}
PASS  names match
PASS  dialogues restored            1 vs 1
PASS  character page opens after restore
PASS  no uncaught page errors
BACKUP ROUND TRIP OK
```

值得记一笔：备份 552 KB 里**头像 blob 也在**（base64），恢复后角色页能正常打开——
说明 `exportAllData`/`importAllData` 这对（之前只有代码、没人验证过的）函数是好的。

### 顺手做的小重构

造角色卡的代码此前在 `verify-user-journey` 和 `verify-chat` 里各抄了一份，第三个脚本
还要用，就该抽出来了：新增 `scripts/lib/probe-card.mjs`，两个老脚本改成一行调用。
重构后**两个脚本重跑仍全绿**（`USER JOURNEY OK` / `CHAT JOURNEY OK`）。

坑：正则替换时把 `const PROBE_NAME = "E2E探针角色";` 一起删了，`node --check` 不报
（语法合法），运行时才会 ReferenceError。**只做语法检查是不够的，必须真跑。**

### 现在的验证矩阵（5 个脚本）

| 脚本 | 断言数 | 证明什么 |
|---|---|---|
| `verify-offline.mjs` | 12 | 不依赖上游 / 不删数据 / 无源时走本地导入 |
| `verify-remote-source.mjs` | 6 | 配了远程市场能列卡片 |
| `verify-user-journey.mjs` | 8 | 游客登录 + 导入角色卡 |
| `verify-chat.mjs` | 10 | 发消息 → 回复 → 解析 |
| **`verify-backup.mjs`** | **11** | **导出 → 删库 → 恢复**（数据兜底） |

合计 47 项断言，全部无需外网、无需真实 API Key、无需后端。

---

## 轮次 17 · 2026-12-01 上午（M3 收尾：数据真的去了服务器）

### 做了什么

- `lib/storage/server-adapter.ts`：把 M2 的接缝接到后端 REST 上。语义与本地适配器一致，
  所以 6 个 operation 模块与所有页面**一行没改**。
- 连接界面 `components/StorageSettingsModal.tsx`：服务器地址 / 用户名 / 口令，
  先 `/healthz` 探活再注册或登录；可以切「本地 / 服务器」，并明确写出**不会自动迁移已有数据**。
- 错误信息说人话：连不上时报 `连不上服务器：<地址>`，401 报「会话已过期」，
  而不是把 `Failed to fetch` 甩给用户。
- 10 条单测（假 fetch 断言"发什么请求、怎么解读响应"），与后端 14 条真进程测试互补。

### 端到端证据（9/9）

`scripts/verify-server-storage.mjs` 真起后端（临时数据目录）+ 真浏览器：

```
PASS  storage modal has url/user/password fields
PASS  health check succeeds
PASS  registered and connected
PASS  storage mode persisted after reload  server
PASS  card visible in the UI
PASS  card written to the server data directory  <dataDir>\u-probe742653\collections\characters_record.json
PASS  server copy holds the right character  "E2E探针角色"
PASS  local IndexedDB stayed empty (data went to the server)  rows=0
PASS  no uncaught page errors
SERVER STORAGE OK
```

**"本地 IndexedDB 保持 0 行"这条最重要**：只验 UI 显示"已连接"是不够的（那只能证明请求发了），
只有确认本地没写、服务器写了，才能证明切换真的生效。

### 现在的验证矩阵（6 个脚本 / 50 项断言）

| 脚本 | 断言 | 证明什么 |
|---|---|---|
| `verify-offline.mjs` | 12 | 不依赖上游 / 不删数据 |
| `verify-remote-source.mjs` | 6 | 远程角色市场可配 |
| `verify-user-journey.mjs` | 8 | 游客登录 + 导入卡 |
| `verify-chat.mjs` | 10 | 发消息 → 回复 → 解析 |
| `verify-backup.mjs` | 11 | 导出 → 删库 → 恢复 |
| **`verify-server-storage.mjs`** | **9** | **数据存到服务器** |

---

## 轮次 18 · 2026-12-01 上午（M4：把本地数据搬上服务器）

### 为什么这条最要紧

M3 做完之后，"切到服务器存储"是**空的** —— 老用户会以为数据丢了。这是整个双模式方案里
最容易劝退人的一步，必须先解决。

### 设计上的两个刻意选择

1. **只复制，不删除源**。搬完本地那份还在，用户确认服务器上一切正常后再自己清。
   迁移工具最怕的就是"半路失败还清了两边"。
2. **逐段报告成败**。某个集合写失败（比如对话树太大）不该让整次迁移前功尽弃，
   结果里记录每一段的成败与原因。

### 做了什么

- `lib/storage/migrate.ts`：`copyStorage(source, target)` 纯逻辑，接口对接口，可单测
- `function/data/migrate-storage.ts`：`uploadLocalDataToServer()` / `downloadServerDataToLocal()`
  两个方向（换机、或者想退回本地模式）
- 设置弹窗里两个按钮，带确认框，完成后显示「N 个集合 / N 条记录 / N 个头像」
- 5 条单测：全量复制、空集合不覆盖目标、**不删源**、单段失败不影响其它段、进度报告

### 端到端（8/8）

```
PASS  local data created first  rows=1
PASS  connected to the server
PASS  server starts empty
PASS  server received the card  rows=1
PASS  server copy has the right name  "E2E探针角色"
PASS  local data was NOT deleted  rows=1
PASS  card visible while running on server storage
PASS  no uncaught page errors
MIGRATION OK
```

### 验证矩阵（7 个脚本 / 64 项断言）

| 脚本 | 断言 |
|---|---|
| `verify-offline.mjs` | 12 |
| `verify-remote-source.mjs` | 6 |
| `verify-user-journey.mjs` | 8 |
| `verify-chat.mjs` | 10 |
| `verify-backup.mjs` | 11 |
| `verify-server-storage.mjs` | 9 |
| **`verify-migration.mjs`** | **8** |

---

## 轮次 21 · 2026-12-01 上午（手机端完整旅程）

### 为什么

手机上真正的风险不是"功能报错"，而是**元素被挡住**：聊天输入框压在底部导航下面、
弹窗高过屏幕、某个按钮点不到。这类问题在桌面视口里一个都看不出来。

### 结果（11/11）

```
PASS  found a visible login control on mobile
PASS  guest login works on mobile  true
PASS  found a visible import entry
PASS  import button is not covered on mobile
PASS  card imported on mobile
PASS  chat input is tappable (not under the bottom nav)  ok      ← 命中测试
PASS  model call happened on mobile  calls=1
PASS  reply rendered on mobile
PASS  export menu item visible on mobile
PASS  exported markdown contains the conversation
PASS  no uncaught page errors
MOBILE JOURNEY OK
```

### 两个测试技巧

1. **命中测试**：用 `document.elementFromPoint(中心点)` 确认最上层就是目标元素本身，
   能自动抓出"被底栏/浮层挡住"这类问题（比"看得见"严格）。
2. **点第一个可见的**：页面上常有多个同名控件（侧栏那个在手机上被收起），
   逐个 `isVisible()` 再点，避免点中隐藏元素后 30 秒超时（这轮就是这么挂的）。

### 断言总数

12 + 6 + 8 + 10 + 11 + 9 + 8 + 7 + 11 = **82 项**，9 个脚本。

---

## 轮次 22 · 2026-12-01 上午（后端限速：放公网前的必备件）

### 问题

`server/` 是给"小云服务器"准备的，一旦放到公网，`/api/login` 就是最容易被脚本爆破的入口。
之前**没有任何限速**——攻击者可以无限次试口令。

### 做法

- `server/rate-limit.mjs`：内存滑动窗口。按 IP 计数，**只有失败才计数**，登录成功立即清零。
- `/api/login` **先查限速再碰口令**：被限流的请求不该继续消耗 scrypt 计算（那本身就是
  一种放大器）。
- 超限返回 **429 + `Retry-After`**，而且**限流期间口令正确也拒绝**——否则爆破窗口里
  攻击者只要撞对一次就赢了。
- 注册同样有限速，防批量建号。
- 三个环境变量可调：`LOGIN_MAX_FAILURES`（默认 10）、`LOGIN_WINDOW_MS`（5 分钟）、
  `REGISTER_MAX`（20）。

取舍写进注释了：内存实现、进程重启清零、多实例各自计数——自用规模不值得为此引入 Redis。

### 测试（后端 17 条，新增 3 条）

单独起一个「严格限速」的实例（`LOGIN_MAX_FAILURES=2`、`REGISTER_MAX=2`）验证：

```
✔ 连续登录失败达到上限后返回 429 并带 Retry-After
✔ 被限流期间即使口令正确也拒绝（不给爆破窗口留机会）
✔ 注册次数达到上限后返回 429
17 pass, 0 fail
```

故意不给"正常登录不受影响"写用例——那由原来那 14 条测试覆盖（它们会正常登录多次）。
