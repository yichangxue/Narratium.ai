# 接手评估：Narratium → 独立维护
**日期**：2026-11-30 ~ 12-01（夜间自主）
**对象**：`yichangxue/Narratium.ai`（fork，上游 `HappyFox001/AI-Chat` → 后改名 `Narratium/Narratium.ai`，已 archived）
**本地路径**：`D:\000_蒲博伟_01_个人文件\GitHub\261130 Narratium.ai\Narratium`

---

## 结论速览（8 项要求）

| # | 要求 | 状态 | 一句话结论 |
|---|---|---|---|
| 1 | GitHub 账号能否 pull / push | ⚠️ **半通** | 读通（`ls-remote` 3/3 成功）；**写不通——本机没有任何 GitHub 凭据**，需你补 PAT 或 SSH key |
| 2 | 阅读并理解项目 | ✅ | 详见 `PROJECT-BRIEF.md`（架构/数据层/主链路/外部依赖） |
| 3 | 摘除原网站连通依赖 | ✅ **已改完并验证** | 5 处硬编码死接口全部收口到 `lib/config/remote-sources.ts`，未配置即优雅降级；顺手修掉一个**无限重试死循环** |
| 4 | 部署方式维护（Vercel / 自建） | ✅ | 两条路都支持（纯静态导出）；修掉 4 个会导致部署失败的问题，详见 `docs/DEPLOYMENT.md` |
| 5 | 项目改名 | ✅ 方案就绪 | 推荐 **Storyweft（织纬）**，实测域名/仓库名/npm 全空；另附 3 个次选 |
| 6 | 许可证是否允许继续开源 | ✅ 可以 | AGPL-3.0 允许 fork 维护；须留署名链接、弃用原品牌、社区内容非商用 |
| 7 | 新建仓库 / 脱 fork 方案 | ✅ 方案就绪 | 推荐「新建独立仓库 + 保留 upstream + FORK-NOTICE」，命令级步骤已写 |
| 8 | 夜间自主工作 + 邮件 | ✅ 运行中 | 邮件监听已接管（副作用见下方「邮件通道」），本项目相关邮件会单独识别 |

---

## 1. GitHub 连通性（半通，缺凭据）

| 测试 | 命令 | 结果 |
|---|---|---|
| 远端配置 | `git remote -v` | `origin → https://github.com/yichangxue/Narratium.ai` |
| 匿名读 | `git ls-remote --heads origin` | ✅ 3/3 成功，1.2–1.3s |
| 拉取 | `git fetch --dry-run origin` | ⚠️ 首次 `Recv failure: Connection was reset`（19.8s），重试即成功 |
| 推送 | `git push --dry-run origin main` | ❌ 3/3 失败：`could not read Username` / 连接 21s 超时 |
| 凭据探测 | `git credential fill`（host=github.com） | ❌ 无存储凭据（GCM 未登录） |
| 其他凭据源 | `GITHUB_TOKEN` / `gh` CLI / `.git-credentials` | ❌ 均不存在 |
| API | `api.github.com` | ✅ 可访问，但匿名 60 次/小时已被本轮探测耗尽 |

**判断**：`ls-remote` 走的是匿名读，不代表写权限。**push 未验证成功，卡在凭据缺失**，不是网络或仓库权限问题。
另外 github.com:443 存在间歇性连接重置（国内链路典型），已给出 git 重试/SSH-over-443 配置建议。
→ 落地办法见 `REPO-STRATEGY.md` 第 5 节。

---

## 2. 阅读并理解项目

架构简报在 `PROJECT-BRIEF.md`。要点：

- Next.js 15.2.4 + React 19 + Tailwind 4，`output: "export"` **纯静态**，无 API 路由、无服务端；
- 数据全在浏览器（IndexedDB / localStorage），`lib/data/roleplay/*-operation.ts` 是持久层；
- 模型接入 OpenAI 兼容 / Ollama / Gemini 等，配置存本地，浏览器直连端点；
- 桌面端用 **pake**（外部 CLI）把 `out/` 包成桌面应用；`package.json` 的 `"main": "electron/main.js"` 是**指向不存在文件的死字段**（仓库没有 `electron/` 目录，历史也从未提交过），详见 `PROJECT-BRIEF.md` §1.6；
- 兼容 SillyTavern 角色卡（PNG 内嵌 chunk，靠 `png-chunk-text` 解析）。

---

## 3. 摘除原网站连通依赖（本次核心改动）

### 3.1 病根诊断

用户描述「页面卡在角色卡连接失败处，无法使用」。实测死因是**上游内容仓库已经消失**：

| 上游仓库 | GitHub API 实测 | 代码里谁在用 |
|---|---|---|
| `Narratium/Character-Card` | **404（已删除）** | `app/character-cards/page.tsx:251`、`components/DownloadCharacterModal.tsx:37-38` |
| `Narratium/Preset` | **404（已删除）** | `function/preset/download.ts:18-19`（下载逻辑本身已被注释，只剩死常量） |
| `Narratium/Narratium.ai` | 存在但 **archived**（2026-03-30 停更） | `utils/version-compare.ts:38` 更新检查 |
| `www.narratium.org` | 已停运 | `function/data/google-control.ts:10` OAuth 回调默认值 |
| `NEXT_PUBLIC_API_BASE_URL` | 未配置/后端停运 | `lib/api/auth.ts:2` 账号服务 |

### 3.2 无限重试死循环（这才是「卡死」的直接原因）

`app/character-cards/page.tsx` 原逻辑：

```ts
useEffect(() => {
  if ((isFirstVisit || characters.length === 0) && characters.length === 0
      && !isLoading && !isDownloadingPresets) {
    downloadPresetCharacters();   // 拉已 404 的仓库
  }
}, [characters.length, isLoading, isDownloadingPresets]);
```

`downloadPresetCharacters` 无论成功失败都会在 `finally` 里把 `isDownloadingPresets` 置回 `false` → 触发依赖变化 → 重新进入 effect → 再次请求 → **无限打 404 接口 + 无限弹错误 toast**。用户看到的就是「卡在角色卡连接失败」。

### 3.3 改法

1. **新增统一外部源配置层** `lib/config/remote-sources.ts`：
   - `getCharacterCardSource()` / `getUpdateCheckRepo()`：未配置环境变量即返回 `null`，功能静默关闭；
   - `fetchWithTimeout()`：8s 硬超时（原来没有超时，死接口能挂到浏览器默认超时）；
   - `fetchJsonOrNull()`：网络/HTTP 错误统一返回 `null`，不再抛到渲染层。
2. **`app/character-cards/page.tsx`**：
   - 预设角色下载改为「未配置源 → 直接跳过」，并加 `useRef` 门闩，**每次挂载最多尝试一次**，彻底断掉重试环；
   - 请求换成带超时的 `fetchJsonOrNull`，并检查 `response.ok`（原来连 404 的 JSON 都当数据用）。
3. **`components/DownloadCharacterModal.tsx`**：4 处硬编码 URL 全部改为读配置源；无源时停止 loading 并提示「来源未配置，请改用本地导入」；新增 i18n 键 `downloadModal.sourceUnavailable`（中英）。
4. **`utils/version-compare.ts`**：更新检查仓库可配置，默认关闭（上游已归档，没啥可查）。
5. **`lib/api/auth.ts`**：未配置 `NEXT_PUBLIC_API_BASE_URL` 时立即抛明确错误（原来会请求 `undefined/login`）。
6. **`function/data/google-control.ts`**：删掉指向死站的默认 OAuth 回调；未配置时明确报错。
7. **`function/preset/download.ts`**：删除 147 行死注释 + 3 个无用 import + 2 个死常量。

### 3.4 验证

| 检查 | 结果 |
|---|---|
| `npx tsc --noEmit` | ✅ 0 错误 |
| `pnpm build` | ✅ `✓ Exporting (3/3)` |
| 构建产物 | `out/`：`/`、`/character`、`/character-cards`、`404.html` |
| 静态服务实测 | ✅ 深链正常（见下） |

> 说明：死循环的修复是**代码级**论证（去掉依赖环 + 门闩），浏览器端未做端到端回归（本机无浏览器自动化环境）。建议你明早开发模式打开 `/character-cards` 目视确认一次：控制台不应再出现连续重复的 `Failed to fetch character files`。

### 3.5 端到端验证（轮次 4 补，已从「未验证」升级为「已验证」）

用本机 Edge + `playwright-core` 对静态产物做了真浏览器回归，脚本已固化到 `scripts/verify-offline.mjs`：

```
PASS  no cross-origin requests on /                 (上游接口、GA 全部不再发起)
PASS  no console errors on /
PASS  no uncaught page errors on /
PASS  no cross-origin requests on /character-cards
PASS  no console errors on /character-cards          (旧版在这里刷失败 toast)
PASS  no uncaught page errors on /character-cards
PASS  no cross-origin requests on /character
PASS  no console errors on /character
PASS  no uncaught page errors on /character
PASS  character cards survive a cleared localStorage  probe rows=1
ALL CHECKS PASSED
```

其中最后一项是**对删库 bug 的端到端证明**：先加载页面让应用建库并写好迁移标记，然后往 IndexedDB 种一条角色卡，接着 `localStorage.clear()`（模拟「清站点数据」），再刷新 —— 角色卡仍然存在（旧实现在这一步会把整库删空）。

复现方式：

```powershell
pnpm build
npx serve out -l 3120
npm install --no-save playwright-core     # 不下载浏览器，用本机 Edge
$env:NODE_PATH="node_modules"; node scripts/verify-offline.mjs
```


---

## 4. 部署方式（支持 Vercel 与自建，已修 4 个坑）

| 坑 | 后果 | 状态 |
|---|---|---|
| `pnpm-lock.yaml` 与 `package.json` 不一致（`@types/minimatch` 只进了后者） | `pnpm install --frozen-lockfile` **直接失败** → Docker/CI 构建不起 | ✅ 删掉该未使用依赖，实测通过 |
| pnpm ≥10 对「跳过依赖构建脚本」硬报错 | 所有 `pnpm install` 失败 | ✅ 新增 `pnpm-workspace.yaml` 显式 `allowBuilds: false` |
| `serve -s out`（SPA 模式） | **所有深链都返回首页**（实测 `/character` 拿到的是首页 HTML） | ✅ 改为 `serve out`，`preview` 脚本同步 |
| 无 `.dockerignore` | 166 MB `.git` + 50 MB 素材全进构建上下文 | ✅ 新增 |
| `NEXT_PUBLIC_*` 被当作容器运行时环境变量 | 改了不生效（静态导出是构建期内联） | ✅ compose 改为 `build.args` + Dockerfile `ARG` |

### 4.1 可移植性实测（轮次 5 补）

Docker 镜像本机装不了（也不该为一个验证去装），所以把 Dockerfile 的**每一步**搬到等价环境里逐项验证：

| 检查 | 方法 | 结果 |
|---|---|---|
| Linux 上能不能装 | WSL2 Ubuntu + Node v20.18.1 + pnpm 12.14.0，源码复制到**纯 Linux 路径**（避开 `/mnt/d` 的大小写/权限假象） | ✅ `pnpm install --frozen-lockfile` RC=0 |
| Linux 上能不能构建 | 同一环境 `pnpm build` | ✅ `Exporting (3/3)`，`index.html` / `character.html` / `character-cards.html` / `404.html` 齐全 |
| Vercel 用的旧 pnpm 认不认这套策略 | `npx pnpm@10.17.0 install --frozen-lockfile` | ✅ exit 0；「Ignored build scripts」只是**警告**（pnpm 12 才硬报错，而我们已声明 `allowBuilds`） |
| 大小写敏感会不会炸 | 静态扫描 373 个 `@/` 导入 + 70 个相对导入 | ✅ 0 处不匹配/无法解析 |
| 静态资源引用是否都对得上 | 扫描 44 处 `"/xxx.ext"` 引用 | ✅ 全部存在（顺手补了缺失的 `og-image.jpg`，见下） |

**顺带修掉的一个 404**：`app/layout.tsx` 的 OpenGraph/Twitter 卡片引用 `/og-image.png`，但 `public/` 里从来没有这个文件 —— 社交分享预览一直是破图。已用 `banner.png` 中心裁剪生成 1200×630 的 `public/og-image.jpg`（148 KB），并把 metadata 指向它。

完整命令与 nginx/Caddy 配置见 `docs/DEPLOYMENT.md`。

---

## 5. 改名（推荐 Storyweft / 织纬）

实测占用（GitHub 用户 / `yichangxue/<repo>` / npm / 四类域名）：`storyweft` 仓库名与 npm 全空、`.dev`/`.io` 空；`narrverse`、`charstage`、`charweave` 四项全空。
被占用的：`inkflow`、`storyforge`、`personaforge`、`storyloom`、`inkloom`、`taleLoom`、`mythweaver` 等。
改名清单（该改 20 处 / **不该改** localStorage 键与 Google Drive 备份目录名）见 `NAMING.md`。

---

## 6. 许可证（可以继续开源维护）

AGPL-3.0 允许 fork 与继续维护；附加的「强制署名」条款落在 AGPL §7(b) 允许范围内，照做即可。
关键联动：**改名正好满足品牌条款**，但页脚 `Powered by Narratium.ai` 链接必须保留（`components/Sidebar.tsx:383` 已存在，别删）。
另建议弃用上游的 `CLA.md`（它把贡献授权给 Narratium 且允许闭源商业化，与 AGPL 社区立场冲突）。
详见 `LICENSE-REVIEW.md`。

---

## 7. 仓库策略（推荐新建独立仓库）

现状：`fork = true`，上游 archived → 无法提 PR、无法合并回上游。
推荐 SillyTavern 模式：新建空仓库 → 原 fork 降级为只读 `upstream` → 全量历史（含 tag）推到新 `origin` → 加 `FORK-NOTICE.md` 声明来源。
不建议继续用 fork 推送（永久挂着 `forked from` 标签，定位混乱）。命令级步骤见 `REPO-STRATEGY.md`。

---

## 8. 夜间自主工作 + 邮件通道

- 邮件监听进程已从旧会话接管并重启（旧 watcher pid 15592 已停止，锁已清理）；
- 队列里 5 封未处理邮件**全部属于另一个项目（KMC/BVPhonon 软著/专利）**，与本项目无关，已保留原样不误删；
- 本项目相关邮件会：① 读完按指令执行；② 回信确认；③ 归档到 `queue/handled/`；
- 本轮次进展已回信汇报（见邮件记录）。

---

## 附：本轮改动文件清单

```
新增  lib/config/remote-sources.ts        外部源统一配置层（超时/JSON 容错/可关闭）
新增  pnpm-workspace.yaml                 依赖构建脚本策略（修 Docker/CI 安装失败）
新增  .dockerignore                       构建上下文瘦身
新增  docs/DEPLOYMENT.md                  部署总纲（Vercel/Docker/静态托管 + 实测记录）
新增  docs/handoff/*.md                   交接文档（本文件、NAMING、LICENSE-REVIEW、REPO-STRATEGY、NEXT-SESSION、INDEX）
改    app/character-cards/page.tsx        摘死接口 + 断掉无限重试 + 超时
改    components/DownloadCharacterModal.tsx  4 处硬编码 URL → 配置源 + 无源降级
改    utils/version-compare.ts            更新检查可配置/默认关闭 + 超时
改    lib/api/auth.ts                     账号服务未配置时明确报错
改    function/data/google-control.ts     移除死站 OAuth 回调默认值
改    function/preset/download.ts         删死代码（-147 行注释 + 无用 import/常量）
改    app/i18n/locales/{zh,en}.json       新增 downloadModal.sourceUnavailable
改    package.json                        去掉未使用依赖；preview 脚本修正；pnpm 策略撤销
改    Dockerfile / docker-compose.yml     静态导出镜像修正（serve 模式/构建参数/版本固定）
改    .env.example                        新增外部源与更新检查开关说明
改    docs/VERCEL_DEPLOYMENT.md           输出目录写法纠正（`.next` → 默认/`out`）

轮次 2-6 追加：
改    components/ChatHtmlBubble.tsx         iframe 沙箱去掉 allow-same-origin（XSS 修复）
改    lib/data/roleplay/character-dialogue-operation.ts  旧字段 parsed_content 兼容读取
改    utils/google-analytics.ts           硬编码第三方 GA ID → NEXT_PUBLIC_GA_ID（默认关闭）
改    app/layout.tsx                      Vercel Analytics 改为显式开启；OG 图指向新资源
改    lib/nodeflow/LLMNode/LLMNodeTools.ts 超时 11.6 天 → 120s 且真正透传；maxTokens 透传
改    app/character-cards/page.tsx        数据迁移不再删库（只写标记）
改    .github/workflows/build.yml         pnpm 8 → 12；release 作业加 tag 守卫
删    .github/workflows/sync.yml          每天从上已归档上游同步的必败 job
删    package-lock.json / yarn.lock       只留 pnpm 一份锁文件
删    10 个零 import 依赖                 锁文件净减 1018 行，安装包 1000+ → 969
新增  scripts/verify-offline.mjs          离线冒烟测试（真浏览器，12 项断言）
新增  public/og-image.jpg                 OG 分享图（此前 metadata 引用了不存在的文件）
新增  SECURITY.md / FORK-NOTICE.md / docs/handoff/MORNING-BRIEF.md
```

---

## 补充（轮次 2）：两个高危问题，均已修复

### A. 角色卡「数据迁移」会删光用户全部数据（数据丢失）

`app/character-cards/page.tsx` 里的 `migrateDataStructure()` —— 上游为把字段 `parsed_content` 改名成 `parsedContent`，实现的"迁移"是**删除所有角色卡**（经 `deleteCharacter` 连带删除对话树、世界书、正则脚本、头像）。

致命之处在于标记与数据不在同一个存储：标记在 localStorage，数据在 IndexedDB。用户清一次浏览器数据/换浏览器/开隐私窗口，标记就丢，下次打开页面就把整个资料库删空，且无确认、无备份、不可撤销。

**修复**：删掉删除循环，改为在读取路径上兼容旧字段（`getDialogueTreeById` 里 `parsedContent ?? parsed_content`），迁移函数只写标记。

### B. 模型生成的 HTML 可窃取 API Key（XSS）

`components/ChatHtmlBubble.tsx` 两处 iframe 使用 `sandbox="allow-scripts allow-same-origin"`。这个组合等于没有沙箱（文档可移除自身 sandbox），模型输出里的脚本能在同源下读取 localStorage 中的 API Key。

**修复**：只保留 `allow-scripts`，去掉 `allow-same-origin`；高度自适应本来就走 `postMessage`，不受影响。

两个问题的完整说明与遗留风险清单见 `SECURITY.md`。**用户侧提醒**：如果之前已经在浏览器里跑过这个应用，被删的数据无法恢复；新版不会再删。

