# Narratium.ai 代码考古简报

| 项 | 值 |
| --- | --- |
| 仓库（本 fork） | `yichangxue/Narratium.ai`（`git remote -v` 实测） |
| 基线 commit | `0558a2f`（`docs: remove QQ group information and Discord link from README files (#109)`，提交时间 2025-09-26 13:04 +0800） |
| 上游 | `HappyFox001/AI-Chat` → 改名/迁移为 `Narratium/Narratium.ai`；上游 README 明写 "Project development has been discontinued"（[HappyFox001/AI-Chat](https://github.com/HappyFox001/AI-Chat)） |
| 代码规模 | `app/ components/ contexts/ function/ hooks/ lib/ utils/ types/` 合计 **176 个 .ts/.tsx，约 36,044 行** |
| 产物形态 | 纯静态导出（`output: "export"`），无服务端；桌面壳用 pake，**没有 Electron**（见 §1.6） |
| 本次方法 | 只读：read / grep / glob / `git show` / 只读式 HTTP 探测（未联网改动仓库）；**我本人未执行 install / build / lint** |
| 构建验证（他人复跑） | **全绿**：`pnpm install --frozen-lockfile` ✅、`npx tsc --noEmit` ✅、`pnpm build` ✅（`✓ Exporting (3/3)`，4 个静态路由 `/`、`/character`、`/character-cards`、`404.html`）、`npx next lint` ✅ 0 warning、`npx vitest run` ✅ 1/1 |

### 阅读须知（重要）

1. **行号口径**：默认给「当前工作区文件」的行号。本任务期间有并行 Agent 正在改这份仓库（见附录 A），个别文件行号会漂移；凡是引用了 `HEAD` 已改动的文件，我会同时给出 `HEAD` 的行号并用 `HEAD:` 前缀标注。定位时优先搜符号名，别死认行号。
2. **只写了一个文件**：本文件。没有修改、没有构建、没有安装依赖。
3. 判断一律给证据（文件:行号 或 实测命令结果）。做不到的写「未确认」并说明查了哪里，见附录 B。

---

## 目录

- [0. 结论速览](#0-结论速览)
- [1. 技术栈与入口](#1-技术栈与入口)
  - [1.1 运行时与框架](#11-运行时与框架)
  - [1.2 样式方案](#12-样式方案)
  - [1.3 状态管理](#13-状态管理)
  - [1.4 i18n 机制](#14-i18n-机制)
  - [1.5 PWA](#15-pwa)
  - [1.6 桌面壳（Electron 已不存在）](#16-桌面壳electron-已不存在)
  - [1.7 路由与入口文件](#17-路由与入口文件)
- [2. 目录职责](#2-目录职责)
  - [2.1 顶层目录](#21-顶层目录)
  - [2.2 `lib/` 72 个文件的分层](#22-lib-72-个文件的分层)
- [3. 数据持久化](#3-数据持久化)
- [4. 核心业务流](#4-核心业务流)
  - [4.1 导入角色卡](#41-导入角色卡)
  - [4.2 选择模型](#42-选择模型)
  - [4.3 进入角色页 & 首条问候](#43-进入角色页--首条问候)
  - [4.4 发消息 → 拿回复（核心）](#44-发消息--拿回复核心)
  - [4.5 "流式回复"的真相](#45-流式回复的真相)
  - [4.6 分支与重生成](#46-分支与重生成)
  - [4.7 最终送进 LLM 的两条消息](#47-最终送进-llm-的两条消息长什么样改-prompt-必看)
- [5. 模型接入](#5-模型接入)
  - [5.1 支持哪些 provider](#51-支持哪些-provider)
  - [5.2 配置存在哪](#52-配置存在哪)
  - [5.3 ModelSidebar 与调用层的关系](#53-modelsidebar-与-function-下调用层的关系)
  - [5.4 一次真实对话请求的参数来源](#54-一次真实对话请求的参数来源排查为什么用了这个模型这个长度)
- [6. 外部网络依赖清单](#6-外部网络依赖清单)
- [7. 死代码与风险点](#7-死代码与风险点)
- [8. 构建与部署现状](#8-构建与部署现状)
- [9. 接手者最该先动的 5 件事](#9-接手者最该先动的-5-件事)
- [附录 A. 并行改动快照](#附录-a-并行改动快照)
- [附录 B. 未确认清单](#附录-b-未确认清单)

---

## 0. 结论速览

1. **它是一个「纯前端 + 用户自带 Key」的角色扮演客户端**：所有数据进 IndexedDB，所有 LLM 请求由浏览器直连用户填的 `baseUrl`（`lib/nodeflow/LLMNode/LLMNodeTools.ts:64`）。
2. **"流式回复"是假的**：LLM 调用硬编码非流式（`function/dialogue/chat.ts:51`、`lib/core/character-dialogue.ts:124,150`），前端把整段 HTML 丢进 iframe，用内联 JS 逐字 slice 制造打字机效果（`components/ChatHtmlBubble.tsx:632-668`）。
3. **真正的业务核心不是 `components/`，而是自研的节点流程图引擎**：`lib/workflow/examples/DialogueWorkflow.ts`（9 个节点）+ `lib/nodeflow/WorkflowEngine.ts`。要改 prompt 行为，先读 `PresetNode` / `WorldBookNode` / `LLMNode` / `RegexNode`。
4. **上游生态全断了**：角色卡市场仓库、预设仓库都是 **404（已实测）**，账号后端停运，`narratium.org` 超时。代码里仍留着自动下载逻辑，其中一条会**无限重试**（`app/character-cards/page.tsx:319-328`，HEAD）。
5. **有一个会删用户数据的函数**：`migrateDataStructure`（`app/character-cards/page.tsx:165-200`）在首次进 `/character-cards` 时把**全部角色卡删掉**，只为了绕过一次字段改名。
6. **安全面很薄**：LLM 输出渲染进 `iframe sandbox="allow-scripts allow-same-origin"`（`ChatHtmlBubble.tsx:618`，两个都开 ≈ 没沙箱），而 API Key 明文存在同源 `localStorage`。
7. **构建链路已实测全绿但很脆**：`install --frozen-lockfile` / `tsc --noEmit` / `build`（3/3 导出）/ `next lint`（0 warning）/ `vitest`（1/1）都过；但 `package.json` 里躺着 10 个从未被 import 的依赖、3 份锁文件、多种 pnpm 版本假设 —— 依赖一改动，先炸的会是 `--frozen-lockfile` 与原生包构建脚本。

---

## 1. 技术栈与入口

### 1.1 运行时与框架

| 项 | 事实 | 证据 |
| --- | --- | --- |
| Next.js | `15.2.4`（精确版本） | `package.json:39` |
| React | `^19.0.0`，`react-dom` 同版本 | `package.json:44,46` |
| TypeScript | `^5`，`strict: true`，`paths {"@/*": ["./*"]}`（`@/` 指向仓库根，所以是 `@/lib/...`、`@/components/...`） | `package.json:78`；`tsconfig.json:11,20-24` |
| 构建模式 | `output: "export"` → 产物落 `out/`，无 Node 服务端 | `next.config.ts:5` |
| 图片 | `images.unoptimized: true`（静态导出必须），`domains: ["localhost"]` | `next.config.ts:7-10` |
| 构建期 Lint | `eslint.ignoreDuringBuilds: false` → **ESLint 错误会让 build 失败**；且 `.next/cache/eslint` 存在，证明构建时确实跑了 lint | `next.config.ts:11-13`；`node_modules` 外的 `.next/cache/eslint` 目录实测存在 |
| Lint 规则 | Flat config，强制双引号 / 分号 / 2 空格 / `comma-dangle: always-multiline` / 行尾空行 | `eslint.config.mjs:25-33` |
| dev | `next dev --turbopack` | `package.json:8` |
| 测试 | vitest（仅 `components/__tests__/ChatHtmlBubble.test.ts` 一个文件，15 行） | `package.json:13,79` |

### 1.2 样式方案

- **Tailwind CSS v4**：`postcss.config.mjs` 只有 `@tailwindcss/postcss` 一个插件；`app/globals.css:1` 是 `@import "tailwindcss"`。没有 `tailwind.config.js`（v4 用 CSS 配置）。
- **手写 CSS 三件套**，由 `app/layout.tsx:2-4` 全局引入：
  - `app/globals.css` —— CSS 变量色板（`--sidebar-bg: #1c1c1c` 等，`app/globals.css:3-6`）。
  - `app/styles/fantasy-ui.css` —— 主视觉（`fantasy-bg`、`portal-button`、`magical-login-text` 等自定义类）。`components/MainLayout.tsx:36` 又单独 import 了一次。
  - `app/styles/fonts.css` + `app/styles/local-fonts.css` —— 字体。
- **组件里大量内联 `style` 与 Tailwind 任意值**（`bg-[#171717]`、`text-[#f4e8c1]`），没有 design token 抽象。要换肤基本等于全量搜索替换。

### 1.3 状态管理

- **zustand 只用在 1 个地方**：`contexts/SymbolColorStore.ts:48-101`，`create + persist`，持久化 key `symbol-colors`（`contexts/SymbolColorStore.ts:99`）。语义是「用 markdown 符号映射 HTML 标签的颜色表」，被 `components/ChatHtmlBubble.tsx:4,272,368` 和 `components/TagColorEditor.tsx:4,29` 消费。
- **其余全部是 React `useState` + `localStorage` + 自定义 window 事件**，属于"手搓事件总线"：
  - `modelChanged`（`components/ModelSidebar.tsx:182` 监听 / `:435-442` 派发）
  - `closeModelSidebar`（`components/MainLayout.tsx:70` 监听 / `app/character/page.tsx:704` 派发）
  - `closeCharacterSidebar`（`components/MainLayout.tsx:119` 派发 / `app/character/page.tsx:582-595` 监听）
  - `switchToPresetView`、`displayUsernameChanged`（`app/character/page.tsx:594-596`）
  - `llm-token-usage`（`lib/nodeflow/LLMNode/LLMNodeTools.ts:110-113` 派发，供插件用）
- 后果：**数据流不可追踪**。同一个「当前模型」同时存在于 `apiConfigs`、`activeConfigId`、`llmType`、`openaiModel`/`ollamaModel`、`modelName`、`modelBaseUrl` 六个 localStorage 键里，靠 `ModelSidebar.loadConfigToForm`（`components/ModelSidebar.tsx:193-214`）一处写入维持一致。

### 1.4 i18n 机制

自研，无第三方库。

| 文件 | 职责 |
| --- | --- |
| `app/i18n/index.ts` | `LANGUAGES = ["zh","en"]`（`:3`）、`LanguageContext`（`:17`）、`useLanguage()`（`:19-25`）、`getTranslation`（`:27-45`，用 `require('./locales/${language}.json')` 动态取，点号路径下钻，取不到返回 key 本身）、`getClientLanguage`（`:47-61`，localStorage → `navigator.language` → 默认 `zh`） |
| `app/i18n/LanguageProvider.tsx` | Provider 实现；切换语言时延迟 500ms/2000ms 并插入 `LoadingTransition`（`:45-66,82`）；写 `localStorage.language`（`:51`）；同步 `<html lang>`（`:30-32,57-59`） |
| `app/i18n/fonts.ts` | 语言 → 三套字体 class（`fontClass` / `titleFontClass` / `serifFontClass`） |
| `app/i18n/FontWrapper.tsx` | 字体包装组件 |
| `app/i18n/locales/zh.json` / `en.json` | 992 / 988 行，约 1.5k 键？规模以文件为准；键用点号命名空间（`characterCardsPage.*`、`characterChat.*`） |

- 组件里的用法：`const { t, fontClass, serifFontClass } = useLanguage();`，然后 `t("characterChat.error")`。
- **`t()` 没有插值能力**（`getTranslation` 只做取值），需要拼接时靠模板字符串手写（例：`app/character/page.tsx:677-690` 直接拼 `<input_message>` 包裹用户输入）。
- 注意：`require()` 在客户端组件里靠 webpack 的 context 解析；换 bundler（turbopack 生产/Rspack）需验证。**未确认**（只确认 `next dev --turbopack` 在 scripts 里，构建产物是 webpack 生成的）。

### 1.5 PWA

| 项 | 事实 | 证据 |
| --- | --- | --- |
| 插件 | `next-pwa@5.6.0`（2022 年后未再维护） | `package.json:40` |
| 配置 | `dest: "public"`、`register: true`、`skipWaiting: true`、dev 下 `disable` | `next.config.ts:18-22` |
| runtimeCaching | **一条超宽规则**：`urlPattern: /^https?.*/` + `NetworkFirst` + 缓存名 `offlineCache`，`maxEntries: 200`，`maxAgeSeconds: 30 天` | `next.config.ts:23-35` |
| manifest | `public/manifest.json`，靠 `app/layout.tsx:25` 的 `metadata.manifest` 挂上；含 `/creator-area` 快捷方式，**该路由不存在**（`public/manifest.json` 的 `shortcuts[0].url`） | `app/layout.tsx:25` |
| 生成物 | `public/sw.js`、`public/workbox-*.js` 被 `.gitignore:24-26` 忽略 → **不入库**，由 build 生成 | `.gitignore:24-26` |

工作区里存在 `public/sw.js` + `public/workbox-db63acfa.js`，其 precache 清单引用的 chunk 哈希与 `.next/BUILD_ID = HJDosa7j1yLPvXN8dkqXF` 一致 —— 说明这两个文件是**上一次本地构建的残留**（未 tracked）。发布时务必重新 build，别直接拷 `out/`。

风险：`/^https?.*/` 这条规则会命中**所有** GET 请求，包括第三方（GA、图标 CDN）和 LLM 端点的 GET。Workbox 只缓存 GET，但 POST 请求也会先进这条 NetworkFirst 路由的包装。对流式 SSE / CORS 预检是否有副作用 —— **未确认**（需要真机抓包；本次只读代码）。

### 1.6 桌面壳（Electron 已不存在）

- `package.json:6` 写着 `"main": "electron/main.js"`，但：
  - 仓库**没有** `electron/` 目录（`Test-Path electron` → `False`）；
  - `git ls-files | grep electron` → 空；`git log --all -- electron` → 空（历史上从未提交过）。
  - 所以 `main` 字段是**悬空引用**，`npm run pake-*` 与 `package.json` 的 main 无关。
- 实际桌面壳是 **pake（Tauri 打包）**：
  - `package.json:15-17`：`pake-mac` / `pake-win` / `pake-linux`，都是 `pake out/index.html --name Narratium --use-local-file ...`。
  - `.github/workflows/build.yml:98-114` 在 CI 里跑 `pake out/index.html ...`。
  - `docs/PROBLEM.md:1-11` 是 macOS「App 已损坏」的 `xattr` 处理说明。

### 1.7 路由与入口文件

| 路由 | 文件 | 说明 |
| --- | --- | --- |
| `/` | `app/page.tsx`（54 行） | 只有 `<Suspense><HomeContent /></Suspense>`，`metadata` 来自 `app/metadata.ts` |
| `/character?id=<charId>` | `app/character/page.tsx`（809 行） | **全部聊天逻辑的家**；`useSearchParams()` 取 `id`（`:80-81`） |
| `/character-cards` | `app/character-cards/page.tsx`（554 行） | 角色卡列表 / 导入 / 删除 / 视图切换 |
| 404 | `app/not-found.tsx`（93 行） | |
| 根布局 | `app/layout.tsx`（101 行） | `GoogleAnalytics` + `SoundProvider` + `LanguageProvider` + `MainLayout` + `@vercel/analytics` |

`MainLayout`（`components/MainLayout.tsx`）是常驻外壳：左侧 `Sidebar`、右侧 `ModelSidebar`、移动端 `MobileBottomNav`、以及**插件系统初始化**（`:80-99`，`PluginRegistry.initialize()` + `PluginDiscovery.discoverPlugins()`）。

---

## 2. 目录职责

### 2.1 顶层目录

| 目录 | 文件数 | 装什么 | 代表文件 |
| --- | --- | --- | --- |
| `app/` | 16 | 仅 3 个路由 + 全局 CSS + i18n + metadata | `app/character/page.tsx`、`app/i18n/` |
| `components/` | 48（47 tsx + 1 test） | 全部 UI。**无目录分层**，47 个文件平铺；最大的 4 个占了近 5k 行 | `DialogueTreeModal.tsx`(1603)、`CharacterChatPanel.tsx`(1472→现 1542)、`ModelSidebar.tsx`(1450)、`PresetEditor.tsx`(1117) |
| `contexts/` | 2 | React Context + zustand store | `SoundContext.tsx`、`SymbolColorStore.ts` |
| `function/` | 35 | **用例层 / service 层**：UI 调它，它调 `lib/`。按业务域分目录 | `function/dialogue/chat.ts`、`function/character/import.ts`、`function/worldbook/*` |
| `hooks/` | 2 | `useAuth`（登录态）、`useTour`（新手引导） | |
| `lib/` | 72（+1 未入库） | 领域核心：模型、持久层、节点引擎、插件、工具、prompt 库 | 见 §2.2 |
| `utils/` | 5 | 零散纯函数：PNG 卡解析、GA 埋点、版本比较、用户名 helper、事件解析 | `utils/character-parser.ts` |
| `types/` | 1 | 只有 `window.d.ts`（给 `window.pluginRegistry` 之类挂全局态打补丁） | |
| `scripts/` | 1 | `build-pwa.js`（`pnpm build:pwa`），内部用 `execSync("pnpm build")` + `cp -r`，**Windows 上不可用** | |
| `public/` | 53 | 图标、背景图、字体、`manifest.json`、`plugins/` | `public/plugins/plugin-registry.json` |
| `assets/` | 2 | 仅供 README 引用的 gif | |
| `docs/` | 3 | `GETTING_STARTED.md`、`PROBLEM.md`、`VERCEL_DEPLOYMENT.md`（**都偏部署说明，没有架构文档**——这就是本文件存在的理由） | |

`function/` 的子目录分工（35 个文件全列一遍，便于检索）：

- `function/character/`：`import.ts`（导入卡）、`list.ts`（列卡）、`delete.ts`、`move-to-top.ts`。
- `function/dialogue/`：`chat.ts`（**发送主链路**）、`init.ts`（首次问候）、`info.ts`（取对话）、`edit.ts`、`update.ts`、`delete.ts`、`truncate.ts`（切分支）、`incremental-info.ts`、`save-prompts.ts`。
- `function/preset/`：`download.ts`（**已大幅阉割**，现只剩内置预设目录 + `getCurrentSystemPresetType`）、`import.ts`、`edit.ts`、`global.ts`。
- `function/regex/`：`add/get/delete/update/get-setting/update-setting/global/import.ts`（8 个薄封装）。
- `function/worldbook/`：`info/edit/delete/import/settings/global/bulk-operations.ts`。
- `function/data/`：`export-import.ts`（IndexedDB 全量备份/恢复）、`google-control.ts` + `google-request.ts`（Google Drive 备份/OAuth）。

### 2.2 `lib/` 72 个文件的分层

按依赖方向自下而上：

| 层 | 目录 | 数量 | 内容 | 关键文件 |
| --- | --- | --- | --- | --- |
| ① 数据模型 | `lib/models/` | 11 | **纯数据类/接口，无逻辑**：`DialogueNode`/`DialogueTree`、`Preset`/`PresetPrompt`、`WorldBookEntry`、`RegexScript`、`RawCharacterData`、`ParsedResponse`、`MemoryEntry`、`Agent*` | `lib/models/node-model.ts`（48 行，全部数据结构在此定型） |
| ② 持久层 | `lib/data/` | 8 | **IndexedDB 抽象**。`local-storage.ts` 是唯一底层；`roleplay/*-operation.ts` 是 6 个静态类算子（operator 层） | 见 §3 |
| ③ 纯业务 | `lib/core/` | 9 | prompt 组装、正则处理、世界书匹配、历史管理、LLM 装配、配置管理、记忆管理 | `preset-assembler.ts`、`prompt-assembler.ts`、`regex-processor.ts`、`world-book.ts`、`character-history.ts`、`character.ts`、`character-dialogue.ts`、`config-manager.ts`、`memory-manager.ts` |
| ④ 抽象/适配 | `lib/adapter/` | 1 | `tagReplacer.ts`：`{{user}}`/`{{char}}`/`<br>` 替换（`:1-7`），`adaptCharacterData`（`:9-60`） | |
| ⑤ 节点引擎 | `lib/nodeflow/` | 23 | **本项目的"框架"**：`WorkflowEngine` + `NodeBase`/`NodeTool`/`NodeContext` + 10 类节点（每类 `XxxNode.ts` + `XxxNodeTools.ts` 成对） | `WorkflowEngine.ts`(380)、`NodeBase.ts`、`LLMNode/LLMNodeTools.ts`、`RegexNode/RegexNode.ts` |
| ⑥ 工作流实例 | `lib/workflow/` | 3 | `BaseWorkflow`（含图校验 `:48-131`）、`examples/DialogueWorkflow.ts`（**线上唯一在跑的图**）、`examples/RAGWorkflow.ts`（**无人调用**） | `examples/DialogueWorkflow.ts:71-162` |
| ⑦ prompt 资产 | `lib/prompts/` | 2 | `preset-prompts.ts`（1475 行，4 套中文系统预设全文）、`character-prompts.ts`（压缩用 prompt） | |
| ⑧ 插件系统 | `lib/plugins/` | 3 | `plugin-discovery`（从 `/plugins` 抓 manifest 并 `new Function` 执行）、`plugin-registry`（生命周期 hook + 配置）、`plugin-types` | |
| ⑨ 工具集 | `lib/tools/` | 11 | `base-tool.ts` + `tool-registry.ts` + 9 个工具（ask-user / character / complete / reflect / search / status / supplement / user-setting / world-view） | 只被 `PluginNodeTools` 与插件调用 |
| ⑩ 远端服务 | `lib/api/` | 1 | `auth.ts`：账号后端 REST 封装（**后端已停运**） | 见 §6 |
| ⑪ 远程资源 | `lib/config/` | 1（**未入库，并行 Agent 新增**） | `remote-sources.ts`：把已失效的远端地址改成 env 可配 + 8s 超时 | 见 §7、附录 A |

记忆点：**「`function/` 是用例，`lib/` 是领域」**，但 `lib/core/character-dialogue.ts` 里藏了一套与节点引擎**平行的** LLM 装配逻辑（`initialize` → `setupLLM` → `setupDialogueChain`，`:27-172`），只用它取首条问候；真正的对话走节点引擎。两套并存是历史包袱。

---

## 3. 数据持久化

### 3.1 唯一存储：IndexedDB（不是 localStorage）

`lib/data/local-storage.ts` 是唯一入口：

| 事实 | 证据 |
| --- | --- |
| DB 名 `CharacterAppDB`，版本 **10** | `lib/data/local-storage.ts:1,3` |
| 9 个 object store，**全部无 keyPath**，读写都用固定字符串 key `"data"` | `:28-56`（创建）、`:61-85`（读写 `store.get("data")` / `store.put(data, "data")`） |
| store 名单（常量） | `characters_record`、`character_dialogues`、`character_images`、`world_book`、`regex_scripts`、`preset_data`、`agent_conversations`、`memory_entries`、`memory_embeddings`（`:5-17`） |
| 图片 | `character_images` 存 **Blob**，key 是 `imagePath`（`{charId}.png`），走 `setBlob/getBlob/deleteBlob`（`:123-158`） |
| 每次读写都先 `initializeDataFiles()`（9 个 store 逐个 `get` 再补空数组） | `:61-62,74-75,87-121` —— 每个 store 操作 = 一次额外事务扫描 |
| 全量导出/导入 | `exportAllData()`（`:160-208`，图片转 base64 塞进 JSON）、`importAllData()`（`:210-239`） |

**结构性性能问题**：`writeData` 把**整个数组**`put` 回同一个 key（`:80`）。也就是"改一条对话 = 重写该 store 的全部数据"。对话一长（数百节点 × 全文），每次发消息都要序列化重写全量节点，且 `readData` 也会先跑 `initializeDataFiles`（9 个事务）。这是本项目最容易在长期使用后变卡的地方。

### 3.2 各业务数据的归属

| 业务对象 | 存哪 | 算子（operator） | 结构 |
| --- | --- | --- | --- |
| 角色卡 | store `characters_record`，整体是一个数组 | `lib/data/roleplay/character-record-operation.ts`（`LocalCharacterRecordOperations`） | `{ id, data: RawCharacterData, imagePath, created_at, updated_at }`（`:5-11`） |
| 角色头像原图 | store `character_images` | `setBlob`/`getBlob` | Blob，key=`{charId}.png` |
| 对话（含分支树） | store `character_dialogues` | `character-dialogue-operation.ts`（`LocalCharacterDialogueOperations`） | 一个角色一棵树：`{ id, character_id, current_nodeId, nodes: DialogueNode[] }`；`nodes` 是**扁平数组 + parentNodeId 指针**，不是嵌套树（`lib/models/node-model.ts:30-48`） |
| 世界书 | store `world_book`，**单元素数组包一个大对象** | `world-book-operation.ts`（`WorldBookOperations`） | `{ [characterId]: { entry_0: {...}, entry_1: {...} }, [characterId_settings]: {...} }`（`:18-25,27-35`） |
| 正则脚本 | store `regex_scripts`，同上是 `[store]` | `regex-script-operation.ts`（`RegexScriptOperations`） | `{ [ownerId]: { [scriptKey]: RegexScript }, [ownerId_settings]: {...} }`（`:18-46`） |
| 预设 | store `preset_data`，同上是 `[store]` | `preset-operation.ts`（`PresetOperations`） | `{ preset_<ts>: Preset, ... }`，且**同时只允许一个 `enabled`**（`:53-62`） |
| 记忆/RAG | `memory_entries` / `memory_embeddings` | `memory-operation.ts` | 但 RAG 工作流无人调用，见 §7.2 |
| Agent 会话 | `agent_conversations` | `agent/agent-conversation-operations.ts` | 无人调用，见 §7.2 |

### 3.3 角色卡文件格式（PNG）

- 依赖：`png-chunks-extract` / `png-chunks-encode` / `png-chunk-text`（`package.json:41-43`），全部在 `utils/character-parser.ts` 里用。
- **读**：`readCharacterFromPng`（`utils/character-parser.ts:44-59`）—— 抽 `tEXt` chunk，**优先 `ccv3`，退化到 `chara`**（`:52-55`），base64 解码后返回 JSON 字符串。
- **写**：`writeCharacterToPng`（`:17-42`）—— 先删同名 `chara`/`ccv3` chunk，再写入 `chara`（base64），随后**额外**写一份 `spec: "chara_card_v3"` 的 `ccv3`（`:30-38`）。**这个函数目前在仓库里没有调用者**（grep `writeCharacterToPng` 仅命中定义本身）。
- **导入落库**：`function/character/import.ts:9-72`：解析 → `character_book.entries` 写世界书（`:21-23`）→ `extensions.regex_scripts`（数组或对象两种形态都兼容，`:25-50`）→ `createCharacter`（`:52-56`）→ `setBlob` 存原图（`:58`）。
- ⚠️ 角色 id = `` `char_${Date.now()}` ``（`function/character/import.ts:18`）—— 毫秒级重复导入会撞 id；`createCharacter` 是 `push`（`character-record-operation.ts:14-28`），撞了不会覆盖而是产生两条同 id 记录，而 `getCharacterById` 用 `find`（`:34-42`）→ 永远取到旧的那条，表现为"导入成功但显示旧卡"。

### 3.4 数据迁移

- **唯一迁移函数**：`migrateDataStructure`，`app/character-cards/page.tsx:165-200`（HEAD 因并行修改有 ~5 行偏移，约 `:160-195`）。
- 行为：读 localStorage `characterCardsDataMigration`，不等于 `"completed"` 就**遍历删除所有角色卡**（`:180-189` 调 `deleteCharacter`），然后置 flag（`:192`）。
- 它想解决的问题写在注释里（`:160-164`）：字段从 `parsed_content` 改名成 `parsedContent`。**没有真正的字段迁移实现，靠删库"迁移"**。而 `deleteCharacter` 还会连带删掉该角色的整棵对话树（`character-record-operation.ts:72`）→ 老用户的角色 + 全部聊天记录一次清空。
- 首次安装时角色列表为空，所以"看不出问题"；只有**升级场景**才会触发数据丢失。

### 3.5 localStorage 键清单（为什么状态这么乱）

按用途归类（全部为实测 grep 结果）：

- **模型配置**：`apiConfigs`(JSON 数组)、`activeConfigId`、`llmType`、`openaiModel`、`ollamaModel`、`openaiApiKey`、`openaiBaseUrl`、`ollamaBaseUrl`、`modelName`、`modelBaseUrl`、`apiKey`、`temperature`、`maxTokens`、`responseLength`、`fastModelEnabled`、`streamingEnabled`、`llmSettings`（读了但忽略内容，见 `lib/core/character-dialogue.ts:91-105`）。
- **第三方 Key**：`tavilyApiKey`、`jinaApiKey`、`falApiKey`（`lib/core/config-manager.ts:117-119,187-197`）。
- **身份**：`username`、`displayUsername`、`userId`、`email`、`isLoggedIn`、`loginMode`、`authToken`。
- **Google**：`google_drive_token`、`google_drive_refresh_token`（`function/data/google-control.ts:49,77-78`）。
- **UI / 一次性 flag**：`language`、`sidebarState`、`system_preset_type`、`characterCardsFirstVisit`、`characterCardsDataMigration`、`characterCardsViewMode`、`narratium_character_tour_completed`、`narratium_tour_completed`、`narratium_regulatory_warning_shown`、`narratium_character_files`、`narratium_character_images`、`symbol-colors`（zustand persist）。
- 预设/世界书编辑器的排序筛选偏好：`PresetEditor.tsx:97,115,135,163`、`WorldBookEditor.tsx:131,150,171-238` 各自的 `*_SORT`/`*_FILTER` 常量键。

**API Key 全部明文落 localStorage**，且 `/character` 页的 iframe 与之一同源（见 §7.4）。

---

## 4. 核心业务流

主链路（从导入卡到重生成），每一步给出「触发点 → 函数 → 落点」：

### 4.1 导入角色卡

```
app/character-cards/page.tsx  (ImportCharacterModal)
  → components/ImportCharacterModal.tsx
  → function/character/import.ts : handleCharacterUpload(file)          :9
     → utils/character-parser.ts : parseCharacterCard → readCharacterFromPng :44
     → WorldBookOperations.updateWorldBook(characterId, entries)        :22
     → RegexScriptOperations.updateRegexScripts(characterId, scripts)   :34/47
     → LocalCharacterRecordOperations.createCharacter(...)              :52
     → setBlob(imagePath, file)                                        :58
```

### 4.2 选择模型

```
components/ModelSidebar.tsx
  → localStorage `apiConfigs`（数组，每项 {id,name,type,baseUrl,model,apiKey}） :121-160
  → loadConfigToForm(config) 把配置摊平写入 6 个扁平键 :193-214
  → window.dispatchEvent("modelChanged") :435-442
  → 连接自测：handleTestModel → LangChain ChatOpenAI/ChatOllama.invoke("Hi") :524-582
  → 模型列表：GET {baseUrl}/models :453-475
```

### 4.3 进入角色页 & 首条问候

```
app/character/page.tsx
  → initCharacterDialogue()                        function/dialogue/init.ts:18
     → new Character(record)                       lib/core/character.ts:12
     → Character.getFirstMessage()                 lib/core/character.ts:65-72   （alternate_greetings 优先，否则 first_mes）
     → adaptText（{{user}}/{{char}} 替换）          lib/adapter/tagReplacer.ts:1
     → RegexProcessor.processFullContext(...)      lib/core/regex-processor.ts:30
     → LocalCharacterDialogueOperations.addNodeToDialogueTree(..., "root")  :89-102
  → 已有对话时走 getCharacterDialogue()            function/dialogue/info.ts:5
     → getDialoguePathToNode(current_nodeId) 还原成消息列表  :18-55
```

### 4.4 发消息 → 拿回复（核心）

```
app/character/page.tsx : handleSendMessage(message)                    :476-552
  ├─ 从 localStorage 收集 language/llmType/model/baseUrl/apiKey/number  :492-508
  ├─ nodeId = uuidv4()                                                 :507
  └─ handleCharacterChatRequest({...})      function/dialogue/chat.ts:6
       ├─ new DialogueWorkflow().execute(params)                       :40-57
       │    └─ lib/workflow/examples/DialogueWorkflow.ts（9 节点，顺序固定）
       │       1 userInput      :75-84    入口，携带全部参数
       │       2 pluginMessage  :85-93    插件 onMessage hook
       │       3 preset         :94-102   → PresetNodeTools → PresetAssembler.assemblePrompts
       │       4 context        :103-111  → 把历史填进 {{chatHistory}}
       │       5 worldBook      :112-123  → PromptAssembler + WorldBookManager.getMatchingEntries
       │       6 llm            :124-132  → LLMNodeTools.invokeLLM ★真实出站
       │       7 regex          :133-141  → RegexNode._call ★拆 think/next_prompts/events
       │       8 plugin         :142-150  插件 onResponse hook（可改内容）
       │       9 output         :151-159  收口
       └─ processPostResponseAsync(...)    :112-167  → 写 DialogueNode 进 IndexedDB
       └─ return JSON {type:"complete", content, thinkingContent, parsedContent:{nextPrompts}}  :74-85
```

节点引擎细节：

- `WorkflowEngine.execute`（`lib/nodeflow/WorkflowEngine.ts:103-130`）：把入参塞进 `NodeContext` → 按 `category` 跑 ENTRY→MIDDLE→EXIT → 可选跑 AFTER 节点。
- `BaseWorkflow` 在构造时**校验图**：入口节点必须 `inputFields` 为空且 `outputFields ⊇ initParams`；每个节点的 `inputFields` 必须是前序 `outputFields` 的子集；必须有 ENTRY 和 EXIT（`lib/workflow/BaseWorkflow.ts:48-131`）。**这意味着改 `DialogueWorkflow` 的字段名会直接抛 `ValidationError`，是这套架构里最靠谱的自检。**
- prompt 组装两段：
  - `PresetAssembler.assemblePrompts`（`lib/core/preset-assembler.ts:6-...`）把预设的 prompts 按固定段序列装成 `<main>…</main>` `<charDescription>…</charDescription>` 等；无预设或 `fastModel=true` 时退回内置框架 `_getDefaultFramework`（`:13-16`）。
  - `PromptAssembler.assemblePrompt`（`lib/core/prompt-assembler.ts:20-...`）负责 `{{userInput}}`（`:33-35`）与 `{{worldInfoBefore}}`/`{{worldInfoAfter}}`（`:85-90`）替换，世界书条目按 `position` 0/1 → before、2 → after、3 → 历史深度、4 → 末尾（`:80-90`）。
- 回复后处理（`lib/nodeflow/RegexNode/RegexNode.ts:21-89`）：先用正则抽 ` thinking`/`<thinking>` 内容（`:35-38`）并从正文剔除（`:41-44`）；再抽 `<next_prompts>`（`:55-63`）和 `<events>`（`:65-68`）；剩下的正文过一遍用户正则脚本（`:75-79`）。

### 4.5 "流式回复"的真相

- 请求层：`streaming: false` 写死（`function/dialogue/chat.ts:51`；`lib/nodeflow/LLMNode/LLMNodeTools.ts:150,166-167`；`lib/core/character-dialogue.ts:124,150`）。前端传的 `streaming: true`（`app/character/page.tsx:518`）**没有被使用**。
- 展示层：`ChatHtmlBubble` 把处理后 HTML 拼成一个完整文档，`srcDoc` 塞进 iframe（`components/ChatHtmlBubble.tsx:672`），并在文档里注入脚本，用 `full.slice(0, i)` 每次前进 2 字符做打字机（`:632-668`）。开关是 `localStorage.streamingEnabled`（`components/CharacterChatPanel.tsx:127-150`）。
- 所以：**首字延迟 = 整段生成时间**。要做真流式，需要从 `LLMNodeTools.invokeLLM`（`LLMNodeTools.ts:64`）一路换到 `chat.ts` 的返回体 + 前端消费，节点引擎当前的 `NodeOutput` 是「一进一出」的同步模型，改造面不小。

### 4.6 分支与重生成

| 操作 | 入口 | 实现 | 副作用 |
| --- | --- | --- | --- |
| 切分支（点历史消息 / 树节点） | `app/character/page.tsx:164-209`（`truncateMessagesAfter`）、`components/DialogueTreeModal.tsx:828` | `switchDialogueBranch`（`function/dialogue/truncate.ts:8-82`）→ `LocalCharacterDialogueOperations.switchBranch` 改 `current_nodeId`（`character-dialogue-operation.ts:130-148`） | 只改指针，不删数据 |
| 重生成最后一条 | `app/character/page.tsx:211-278`（`handleRegenerate`） | 先 `deleteDialogueNode`（`function/dialogue/delete.ts`）删掉当前 assistant 节点，再用上一条 user 内容 `handleSendMessage` 重发（`:272-274`） | **删除是级联的**：`deleteNode` 会递归收集子节点一并删（`character-dialogue-operation.ts:192-200`）→ 该节点之后的**所有分支**一起消失 |
| 对话树可视化 | `components/CharacterSidebar.tsx:504,541` → `components/DialogueTreeModal.tsx`（1603 行） | ReactFlow + ELK 自动布局（`:50,52`） | 纯前端渲染，数据来自 `getDialogueTreeById` |

### 4.7 最终送进 LLM 的两条消息长什么样（改 prompt 必看）

这是最容易误判的一点：**多轮上下文不是靠 messages 数组，而是靠文本占位符**。

- 真实调用只有 **2 条 message**：`[{role:"system", content: systemMessage}, {role:"user", content: userMessage}]`（`lib/nodeflow/LLMNode/LLMNodeTools.ts:77-80`，OpenAI 分支）。Ollama 分支走 `ChatPromptTemplate`，结构同样是 `system` + `human` 两条（`:186-198`）。
- `userMessage` 的形态：
  1. 用户在输入框的内容先被 `handleSubmit` 包成 XML：`<input_message>玩家输入：xxx</input_message>`，若开了「故事推进 / 视角 / 场景切换」三种模式，再追加 `<response_instructions>…</response_instructions>`（`app/character/page.tsx:656-691`）。
  2. `PresetNode` 用预设模板生成 `<main>…</main>` `<charDescription>…</charDescription>` … `<userInput>{{userInput}}</userInput>` 骨架（`lib/core/preset-assembler.ts:77-117`），并把 `number`（即 `localStorage.responseLength`，默认 200，`app/character/page.tsx:504-506`）拼成一句硬约束 —— 「请严格按照以下格式输出回复，输出 N 个字符的回复内容」（`lib/core/preset-assembler.ts:130,241`；英文版 `:149,263`）。
  3. `ContextNode` 把历史填进 `{{chatHistory}}`（`DialogueWorkflow.ts:103-111`）。
  4. `WorldBookNode` 把命中的世界书条目填进 `{{worldInfoBefore}}` / `{{worldInfoAfter}}`（`lib/core/prompt-assembler.ts:85-90`）。
- `systemMessage` 的形态：`<main>` / `<charDescription>` / `<charPersonality>` / `<scenario>` 等段（`lib/core/preset-assembler.ts:18-89`）；**若用户没启用任何自定义预设，或开了 `fastModel`，则整段换成内置框架** `_getDefaultFramework`（`:13-16,175`），四套内置系统预设见 `lib/prompts/preset-prompts.ts`（1475 行），当前选择由 `localStorage.system_preset_type` 决定（`function/preset/download.ts:104-119`，默认 `mirror_realm`）。

**推论**：想让模型"记住"更多轮，改的是 `contextWindow`（默认 5，`lib/core/character-dialogue.ts:36`、`lib/core/prompt-assembler.ts:17`）与 `{{chatHistory}}` 的拼装，而不是加 message。

---

## 5. 模型接入

### 5.1 支持哪些 provider

**只有两种 `LLMType`**：`"openai" | "ollama"`（`components/ModelSidebar.tsx:50`、`lib/core/character-dialogue.ts:110-152`、`lib/nodeflow/LLMNode/LLMNodeTools.ts:154-183`）。

- `openai`：不是"只连 OpenAI"，而是**任意 OpenAI 兼容端点** —— `ChatOpenAI({ openAIApiKey, configuration: { baseURL } })`（`LLMNodeTools.ts:155-168`）。填 DeepSeek / 中转 / OneAPI / vLLM 的 `/v1` 都能用。
- `ollama`：`ChatOllama({ baseUrl })`，默认 `http://localhost:11434`，并有一套 Windows 下的 URL 补全逻辑（`LLMNodeTools.ts:172`；`lib/core/character-dialogue.ts:127-151`；`components/ModelSidebar.tsx:532-550`）。
- **没有** Gemini / Anthropic / Azure 原生支持：`package.json:20-56` 里没有对应 SDK，代码里也没有第三个分支。
- 第三方 key 的空壳：`config-manager.ts` 定义了 `tavily_api_key` / `jina_api_key` / `fal_api_key`（`:11-13`），但只有 Tavily 真有调用（`lib/tools/search/index.ts:65`），jina/fal 只有存取、无使用点（grep 无 `@fal-ai/client` / jina 请求）。

### 5.2 配置存在哪

- **UI 主入口**：`components/ModelSidebar.tsx`。可维护多条配置（`APIConfig[]`），持久化在 `localStorage.apiConfigs`（`:121-160`），当前激活 id 存 `activeConfigId`。
- 构建期默认值：`NEXT_PUBLIC_API_KEY` / `NEXT_PUBLIC_API_URL`（`components/ModelSidebar.tsx:73-74`）—— 命中时会自动造一条默认配置（`:133-147`）。这相当于「站长把自己的 key 打进前端」，`.env.example:4-5` 与 `docs/VERCEL_DEPLOYMENT.md:27-29` 都是这个意图。
- 运行时读取：页面每次发消息都从 localStorage 重新拼参数（`app/character/page.tsx:492-508`），没有内存中的单例真相。

### 5.3 `ModelSidebar` 与 `function/` 下调用层的关系

**它们不互相调用**，是两条平行路径：

```
          ┌── components/ModelSidebar.tsx ──────────────┐
          │ 只管：配置 CRUD / 连接自测 / 拉模型列表      │
          │ 自测用 LangChain（:553-582）                │
          └───────────────┬─────────────────────────────┘
                          │ 写 localStorage + 派发 modelChanged
                          ▼
   app/character/page.tsx（读 localStorage）
                          │
                          ▼
   function/dialogue/chat.ts  ← 薄壳，只做参数透传
                          │
                          ▼
   lib/workflow/…/DialogueWorkflow.ts → lib/nodeflow/LLMNode/LLMNodeTools.ts  ★唯一真实对话调用
```

补充：`lib/core/character-dialogue.ts` 里还有**第三套** LangChain 装配（`:52-172`），被 `function/dialogue/init.ts:32-40` 用来生成首条问候（`getFirstMessage` 其实是纯本地取字段，`lib/core/character.ts:65-72`，并不发请求）；`compressStory`（`:174-205`）**没有任何调用者**。

---

### 5.4 一次真实对话请求的参数来源（排查"为什么用了这个模型/这个长度"）

| 参数 | 来源 | 代码位置 |
| --- | --- | --- |
| `llmType` | `localStorage.llmType`（`"openai"`/`"ollama"`） | `app/character/page.tsx:493` |
| `modelName` | `localStorage.openaiModel` 或 `ollamaModel`（按 llmType 二选一） | `app/character/page.tsx:494-497` |
| `baseUrl` | `localStorage.openaiBaseUrl` 或 `ollamaBaseUrl` | `app/character/page.tsx:498-501` |
| `apiKey` | `localStorage.openaiApiKey`（ollama 恒为空） | `app/character/page.tsx:502-503` |
| `number`（回复字数） | `localStorage.responseLength`，默认 200 | `app/character/page.tsx:504-506` |
| `fastModel` | `localStorage.fastModelEnabled === "true"`（为真时**跳过预设**，用内置精简框架） | `app/character/page.tsx:508`；`lib/core/preset-assembler.ts:13-16` |
| `systemPresetType` | `localStorage.system_preset_type` → 四选一，非法值回落 `mirror_realm` | `function/preset/download.ts:104-119`（由 `function/dialogue/chat.ts:55` 读取） |
| `language` | `localStorage.language`（`zh`/`en`） | `app/character/page.tsx:492` |
| `username` | `localStorage.displayUsername` → 回落 `username` | `utils/username-helper.ts:10-11` |
| `temperature` | **硬编码 0.7**（`function/dialogue/chat.ts:50`），UI 里没有温度滑杆 | 同左 |
| `timeout` / `maxRetries` | 代码默认 `1000000000` / `0`，且未传给 `ChatOpenAI` | `lib/nodeflow/LLMNode/LLMNodeTools.ts:143-144,154-168` |

（注意 `localStorage.llmSettings` 会被读取（`lib/core/character-dialogue.ts:91`），但读到的内容被直接丢弃、只用兜底常量 —— 见 `:93-104` 的 `savedSettings` 分支里没有任何字段真正参与赋值。改采样参数等于改代码。）

---

## 6. 外部网络依赖清单

> 逐条：`文件:行号`（默认工作区；HEAD 已变动的标 `HEAD:`）+ 用途 + 上游是否失效。
> 「失效」依据：本次实测 HTTP 探测（`api.github.com` 匿名请求，见下）+ lead 复跑确认（**`Narratium/Character-Card` 与 `Narratium/Preset` 均已 404，仓库已删；`Narratium/Narratium.ai` 已 archived**）+ 上游 README "停止开发"声明。

| # | 位置 | 用途 | 上游状态 | 备注 |
| --- | --- | --- | --- | --- |
| 1 | `HEAD:app/character-cards/page.tsx:251` `https://api.github.com/repos/Narratium/Character-Card/contents` | 首次访问**自动下载 3 张预设角色卡** | **已失效：实测 HTTP 404** | 兜底下载地址 `raw.githubusercontent.com/Narratium/Character-Card/main/…`（`HEAD:275`）。当前工作区已改走 `lib/config/remote-sources.ts`（未配 env 则直接 no-op） |
| 2 | `HEAD:components/DownloadCharacterModal.tsx:37,38`（`GITHUB_API_URL` / `RAW_BASE_URL`）；调用点 `:305,382,529`；头像直链 `:282,690` | 「角色卡市场」弹窗：列文件、下载、**直接用 raw URL 当 `<img src>`** | **已失效：同一 404 仓库** | 注意 `:282`/`:690` 是 `<img>` 的 src，SW 的 `^https?.*` 也会去缓存它 |
| 3 | `HEAD:function/preset/download.ts:18,19`（`Narratium/Preset`） | 从 GitHub 下载系统预设 | **已失效：实测 HTTP 404** | 真正的 `fetch` 早在 HEAD 就被整段注释（`:192,202,226`）；当前工作区已把常量与死码删除 |
| 4 | `HEAD:utils/version-compare.ts:38` `https://api.github.com/repos/Narratium/Narratium.ai/releases/latest` | 检查新版本，弹更新提示 | **已失效：仓库已 archived**（lead 确认） | 语义陷阱：archived 仓库的 `releases/latest` 仍会返回**最后一个** release，所以**不会 404，只会永远提示"有新版"** |
| 5 | `HEAD:lib/api/auth.ts:2,77` `NEXT_PUBLIC_API_BASE_URL` + `/login`、`/send-verification`、`/verify-token` 等 7 个端点（`:99-187`） | 邮箱注册/登录/改用户名/取官方 API Key | **已失效**：该后端随原项目停运；`NEXT_PUBLIC_API_BASE_URL` 未配置时 HEAD 会请求字符串 `"undefined/verify-token"`（相对路径 → 落到站点根 → 404） | 触发点：`hooks/useAuth.ts:24-26` 每次挂载都调 `getCurrentUser()`；`app/character/page.tsx:83` 拿了 `isAuthenticated` 却**从未使用**（死读，但仍会发请求）。当前工作区在 `fetchAPI` 开头加了 `if (!API_BASE_URL) throw`（`HEAD 无`） |
| 6 | `HEAD:function/data/google-control.ts:9` 默认 `redirect_uri = https://www.narratium.org/oauth2callback`；`:39,56` `oauth2.googleapis.com/token`；`:96,102,118,124,135,143` `www.googleapis.com/drive/v3/*` | Google Drive 备份 / 恢复 | `www.narratium.org` **实测请求超时（12s 无响应）**；Google 侧 API 本身正常 | OAuth `client_secret` 走 `NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_SECRET`（`:9`）→ **打进前端 bundle**，PKCE 也没用。当前工作区已把默认 redirect 改成空串 |
| 7 | `components/GoogleAnalytics.tsx:27`（`src=https://www.googletagmanager.com/gtag/js?id=…`）+ `utils/google-analytics.ts:1` `GA_MEASUREMENT_ID = "G-KDEPSL9CJG"` | 埋点（几乎所有按钮都调 `trackButtonClick`） | 端点可用，但**测量 ID 硬编码成原项目的 property** | 任何人 fork 部署都会把自家用户行为上报到别人的 GA。`initGA` 只在有 ID 时启用（`:13`），无开关可关 |
| 8 | `app/layout.tsx:9,96` `@vercel/analytics` 的 `<Analytics />` | Vercel Web Analytics | 非 Vercel 部署时：prod 会请求**同源** `/_vercel/insights/script.js`（实测包内逻辑：dev 走 `https://va.vercel-scripts.com/v1/script.debug.js`） | 静态导出后部署到自己的服务器 → 每次访问一个必然 404 的请求 |
| 9 | `lib/plugins/plugin-discovery.ts:16`（`/plugins`）、`:219-220`（`plugin-registry.json`）、`:245-246`（`manifest.json`）、`:268-272`（`main.js`） | 运行时加载并执行插件 | 本地资源，不是外部域名 | **但没有 CSP、且用 `new Function` 执行拿到的源码**（`:287-324`）→ 插件等同页面权限。默认只有 1 个插件（`public/plugins/plugin-registry.json` 指向 `dialogue-stats`） |
| 10 | LLM 出站：`lib/nodeflow/LLMNode/LLMNodeTools.ts:155-168`（OpenAI 兼容，用户填的 baseUrl）、`:170-180`（Ollama，默认 `localhost:11434`）；模型列表 `components/ModelSidebar.tsx:457`、`components/CharacterChatPanel.tsx:453`（GET `{baseUrl}/models`） | 核心对话 | 取决于用户配置 | 默认 `api.openai.com/v1` 在中国大陆不可直连，属产品定位问题不属于代码缺陷 |
| 11 | `lib/tools/search/index.ts:7,57-89` `TavilySearch` → `api.tavily.com` | Agent 搜索工具 | 服务正常 | 只有走 `PluginNodeTools`/插件工具链时才可达；key 来自 `localStorage.tavilyApiKey` 或 `NEXT_PUBLIC_TAVILY_API_KEY`（`lib/core/config-manager.ts:128`） |
| 12 | 死链（不是请求，是 UI 链接）：`components/Sidebar.tsx:383` `https://github.com/Narratium/Narratium.ai`；README 的 `narratium.org` / `deepwiki` / `releases`（`README.md:31-33`） | 引流 | 仓库存在但已停更；`narratium.org` 超时 | `public/manifest.json` 的 `/creator-area` 快捷方式指向**不存在的路由** |
| 13 | `lib/data/local-storage.ts:262-265` `fetch(base64)` | base64 → Blob | **不是外部请求**（`data:` URL），明确排除，避免误判 | |

**合成判断**：真正会在运行时打到**已死上游**的只有 #1/#2/#3/#5/#6（预设与角色卡仓库 404、账号后端停运、OAuth 回跳域名超时），其中 #1 还叠了无限重试（§7.3）。#7/#8 不是"失效"而是"数据外流 + 必然 404"，属于合规/隐私面。

---

## 7. 死代码与风险点

### 7.1 未使用的依赖（逐个人工核实 import）

`package.json:20-56` 里**全仓库无任何 import** 的：

| 依赖 | 结论 |
| --- | --- |
| `@fal-ai/client` (:21) | 确认未使用（grep `@fal-ai/client` / `fal` 仅命中 package + lock） |
| `@supabase/supabase-js` (:27) | 确认未使用（无 `createClient`） |
| `better-sqlite3` (:30) + `@types/better-sqlite3` (:61) | 确认未使用（这是 Node 端 SQLite，纯前端项目根本用不上；却带来原生编译负担） |
| `@langchain/langgraph` (:23) | 确认未使用（只有自定义 `WorkflowEngine`，没有 LangGraph） |
| `marked` (:38) | 确认未使用（Markdown 是自己手写的 HTML 转换 + iframe 渲染） |
| `react-markdown` (:48) | 确认未使用 |
| `sharp` (:51) | 确认未使用（`images.unoptimized: true`，静态导出不需要；`next` 自带的 sharp 也走 optional） |
| `zod` (:53) | 确认未使用（没有 schema 校验，插件 manifest 是手写 `validateManifest`） |
| `dotenv` (:31) | 确认未使用（Next 自己加载 .env） |
| `@types/minimatch` (:55) | 确认未使用；**已由并行 Agent 从 package.json 移除**（附录 A） |

**仍在使用**（避免误删）：`@langchain/core` / `@langchain/openai` / `@langchain/ollama` / `@langchain/tavily`、`langchain`（仅 `lib/core/memory-manager.ts:14` 用 `langchain/text_splitter`）、`elkjs`+`reactflow`（`DialogueTreeModal.tsx:50,52`）、`gsap`（`LoadingTransition.tsx:19`）、`framer-motion`、`lucide-react`、`react-color`、`react-parallax-tilt`、`react-hot-toast`、`uuid`、`zustand`、`next-pwa`、`png-chunk*`。

### 7.2 根本没被接线的模块（整块死代码）

用「grep 符号 → 无引用」核实：

| 模块 | 体量 | 核实方式 |
| --- | --- | --- |
| `lib/workflow/examples/RAGWorkflow.ts`（`CorrectRAGWorkflow`） | 242 行 | grep `CorrectRAGWorkflow` 仅命中定义处 |
| `lib/nodeflow/MemoryNode/*`（`MemoryRetrievalNode` / `MemoryStorageNode` / `MemoryNodeTools`） | 62+98+386 行 | 仅被 RAGWorkflow 引用 |
| `lib/core/memory-manager.ts` | 573 行 | 仅被 MemoryNodeTools 引用 |
| `lib/data/roleplay/memory-operation.ts` | 390 行 | 仅被 memory-manager / MemoryNodeTools 引用 |
| `lib/models/memory-model.ts`、`lib/models/agent-model.ts` | 96+254 行 | 仅上面几处引用 |
| `lib/data/agent/agent-conversation-operations.ts` | 543 行 | grep `AgentConversationOperations` **零引用** |
| `components/AgentProgressPanel.tsx`、`components/AgentUserInput.tsx`、`components/InlineUserInput.tsx` | 276+137+148 行 | grep 三者在 `app/`、`components/` 内**无 import** |
| `lib/core/character-dialogue.ts: compressStory` | 32 行 | grep `compressStory` 仅命中定义 |
| `utils/character-parser.ts: writeCharacterToPng` | 26 行 | grep 仅命中定义（导出卡功能未接线） |
| `HEAD:function/preset/download.ts:100-230` 一大段注释 | ~130 行 | HEAD 里成片 `//` 注释（`isPresetDownloaded`/`doesPresetExist`/`downloadPresetFromGithub`/`markPresetAsDownloaded`…）；当前工作区已删除 |

粗算：**约 2,900 行代码当前不可达**（RAG/Agent/记忆 三大块）。它们不是"半成品 UI"，而是完整的子系统，说明项目曾规划过 Agent + RAG，后来砍了但没删。清理时注意：`lib/tools/*` 与 `plugin-registry` 有耦合，别连带删掉插件工具链。

### 7.3 无限重试 / 卡死

**（A）已确认的无限循环** —— `HEAD:app/character-cards/page.tsx:319-328`：

```ts
useEffect(() => {
  const isFirstVisit = localStorage.getItem("characterCardsFirstVisit") !== "false";
  if ((isFirstVisit || characters.length === 0) && characters.length === 0 && !isLoading && !isDownloadingPresets) {
    downloadPresetCharacters();
  }
}, [characters.length, isLoading, isDownloadingPresets]);
```

闭环成立的原因：`downloadPresetCharacters` 内部 `setIsDownloadingPresets(true)`（`:248`）→ 404 时 `data` 是对象不是数组 → toast + `return`（`:254-258`）→ `finally` 里 `setIsDownloadingPresets(false)`（`:303`）→ **依赖 `isDownloadingPresets` 变化，effect 重跑**；此时 `characters.length` 仍为 0、`isLoading` 已回 false → 再次调用。**结果：一秒数次失败请求 + 每轮弹一个错误 toast，直到离开页面。**

叠加放大：`fetchCharacters` 里 `setIsLoading(true/false)`（当前 `:139,156`）也在依赖里，制造额外一轮触发。

当前工作区已修（`useRef` 只允许一次尝试，见附录 A），但**根因值得记住：把"副作用完成信号"放进 effect 依赖，又用副作用去改这个信号**。

**（B）超时缺失 → 页面永久 pending**：

- `lib/nodeflow/LLMNode/LLMNodeTools.ts:143`：`timeout: 1000000000`（≈11.6 天的毫秒数），`maxRetries: 0`（`:144`），且 `createLLM` 并未把这个 timeout 真正传给 `ChatOpenAI`（`:154-168` 里没有 `timeout` 字段）。
- 对比：`components/ModelSidebar.tsx:560` 自测时是 `timeout: 30000`。
- 前端没有任何取消机制：`handleSendMessage` 全程 `setIsSending(true)`（`app/character/page.tsx:480`），没有 `AbortController`、没有"停止生成"按钮，`isSending` 期间 `handleSendMessage` 直接 return（`:477`）。**网络半开/上游挂起时，用户只能刷新页面，且半条对话不会落库。**

**（C）写放大**：见 §3.1，每次写入重写整个 store。

### 7.4 安全与数据丢失

| 风险 | 详情 | 证据 |
| --- | --- | --- |
| **iframe 沙箱形同虚设** | `sandbox="allow-scripts allow-same-origin"` 同时开启：脚本可访问父页面 DOM/localStorage。而 LLM 输出、角色卡字段、正则替换结果都会被拼进这个 iframe | `components/ChatHtmlBubble.tsx:618`（`srcDoc` 在 `:672`） |
| **API Key 明文可读** | `openaiApiKey` / `apiKey` 明文存 localStorage（`components/ModelSidebar.tsx:206-209`），配合上一条 = LLM 输出里的恶意脚本可偷 key | 同上 |
| **Google client_secret 进前端** | `NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_SECRET`（`function/data/google-control.ts:9`） | |
| **删库式"迁移"** | `migrateDataStructure`（`app/character-cards/page.tsx:165-200`）删全部角色卡 + 连带删对话树 | §3.4 |
| **重生成级联删分支** | `deleteNode` 递归删子节点（`character-dialogue-operation.ts:192-200`），`handleRegenerate` 先删后发 | §4.6 |
| **插件任意代码执行** | `new Function(...)` 执行 `/plugins/<id>/<main>` 抓来的源码，注入 `window`/`document`/`fetch`/`localStorage` 全套（`lib/plugins/plugin-discovery.ts:287-324`）；manifest 校验是手写的（`:351`起），没有签名/来源校验 | |
| **角色 id 撞车** | `char_${Date.now()}`（`function/character/import.ts:18`） | §3.3 |
| **无水印/无出处** | 导出的备份 JSON 只含数据不含版本号（`function/data/export-import.ts:38-41` 只拼日期），跨版本恢复没有兼容校验 | |

### 7.5 编码约束（改代码前必读）

- ESLint flat config 强制**双引号、分号、2 空格缩进、多行尾逗号**（`eslint.config.mjs:25-33`），而 `next.config.ts:11-13` 让 lint 在 build 阶段生效 → 风格错误 = 构建失败。
- `.husky/pre-commit` 只有一行 `npm run lint:fix`（用 npm 而非 pnpm 调脚本）→ 提交时会自动改文件。
- TS `strict: true`（`tsconfig.json:11`），build 会做类型检查。

---

## 8. 构建与部署现状

### 8.1 `next.config.ts`（38 行）

| 配置 | 值 | 影响 |
| --- | --- | --- |
| `output` | `"export"` | 产出 `out/`，纯静态；**不能有任何 Route Handler / Server Action / ISR** |
| `distDir` | `".next"`（默认值，多此一举） | |
| `images` | `unoptimized: true` + `domains: ["localhost"]` | 静态导出下必须；`domains` 实际无效（`Next 15` 已推 `remotePatterns`，但这里没触发报错） |
| `eslint.ignoreDuringBuilds` | `false` | lint 失败即 build 失败 |
| `devIndicators` | `false` | |
| PWA | 见 §1.5 | |

### 8.2 `Dockerfile`（25 行）与 `docker-compose.yml`（17 行）

```dockerfile
FROM node:20.12-alpine AS builder
RUN corepack enable && corepack prepare pnpm@latest --activate   # :3  ← 未 pin 版本
COPY package.json pnpm-lock.yaml ./                              # :7
RUN pnpm install --frozen-lockfile                               # :8
COPY . . && RUN pnpm build                                       # :10-11
FROM node:20.12-alpine AS runner
COPY --from=builder /app/out ./out                               # :19
RUN pnpm add serve                                               # :21
CMD ["npx", "serve", "-s", "out", "-l", "3000"]                  # :25
```

- 设计是对的（builder 出静态产物，runner 只用 `serve -s out` 托管 + SPA 回退）。
- **实测的坑**：
  - `node_modules/.modules.yaml` 记录本地安装用的是 **`pnpm@12.14.0`**（`:2573`），Dockerfile 用 `pnpm@latest`，CI 用 **pnpm 8**（`.github/workflows/build.yml:53`），`package.json` 里**没有 `packageManager` 字段** → 三条链路 4 种 pnpm 版本假设。`pnpm-lock.yaml` 是 `lockfileVersion: '9.0'`（`pnpm-lock.yaml:1`）。
  - `.modules.yaml:2721-2727` 的 `allowBuilds` 里 `better-sqlite3/sharp/esbuild/@tailwindcss/oxide/unrs-resolver` **全是 `false`** → 原生包的 install 脚本被跳过。本机因此能装上（因为真正需要的 oxide/esbuild 有 optional 预编译包），而 pnpm 10+ 在 CI/容器里对未声明 `onlyBuiltDependencies` 的项目会直接**拒绝执行**这些脚本。这正是工作区里有人补 `package.json.pnpm.ignoredBuiltDependencies` + 新增 `pnpm-workspace.yaml`（`allowBuilds`）的原因（附录 A）。
  - `pnpm add serve`（runner 阶段）在只有 `out/` 的目录里跑，会新建 package.json；随后 `npx serve` 用的是 `npm` 解析 —— 能工作，但依赖两个包管理器的 `node_modules/.bin` 布局一致，属侥幸。
- `docker-compose.yml`：单服务 `web`，`3000:3000`，`NEXT_PUBLIC_BASE_URL=http://localhost:3000`（`:10`），`wget --spider` 健康检查（`:12-16`）。
  ⚠️ **`NEXT_PUBLIC_*` 是构建期内联的**，compose 的 `environment` 对运行时无效 —— 这里的 `NEXT_PUBLIC_BASE_URL` 只有 `next build` 时（Dockerfile 里没传 ARG）才会有影响，实际是**死配置**；`metadataBase` 会被固化成 `http://localhost:3000`（`app/layout.tsx:20`）。

### 8.3 三个 workflow 分别干什么

| 文件 | 触发 | 干什么 | 明显问题 |
| --- | --- | --- | --- |
| `.github/workflows/build.yml`（245 行） | `workflow_dispatch` | 三平台 matrix（ubuntu/windows/macos）：`pnpm install` → `pnpm build` → 装 `pake-cli` → 用 pake 打 Linux deb / Windows MSI / macOS dmg → 上传 artifact → `softprops/action-gh-release@v1` 建 Release | ①`actions/checkout@v3`、`pnpm/action-setup@v2`（`:51-54`，pnpm 8，与 lockfile/新 pnpm 字段不匹配）；②`pake-cli` 从全局 npm 安装，Windows 打包步骤硬编码 `C:\npm\prefix\node_modules\pake-cli\src-tauri\target\release\bundle\msi\*.msi`（`:168`）；③`release` job 没有 `tag_name`（`:236-245`），`workflow_dispatch` 触发时无 tag 上下文 —— **未实测**，但这是该 action 的已知用法要求 |
| `.github/workflows/BuildDockerImage.yml`（41 行） | `workflow_dispatch` | buildx 构建 Dockerfile → 推 DockerHub `narratium-ai:latest` + `:${{ env.LATEST_TAG }}`（`:39-41`） | 需要 `DOCKERHUB_USERNAME` / `DOCKERHUB_TOKEN`（文件头注释 `:1-3` 已说明）；`git describe --tags` 无 tag 时回落 `"latest"`（`:21`），会与 `:latest` 重复 tag |
| `.github/workflows/sync.yml`（39 行） | 每日 cron + dispatch | 用 `aormsby/Fork-Sync-With-Upstream-action@v3.4` 从 `Narratium/Narratium.ai` 同步到 `main`（`:25-30`） | **上游已停更**，且 `if: github.event.repository.fork`（`:15`）在本 fork 上恒为真 → **每天跑一次注定失败的 job**；失败时打印"需手动 Sync Fork"（`:35-39`）。它还会自动改写 `main`，与自己的改动打架 |

### 8.4 构建能不能过？

**能过，且已实测**（lead 复跑，本工作区当前状态）：

| 命令 | 结果 |
| --- | --- |
| `pnpm install --frozen-lockfile` | ✅（锁文件与 `package.json` 当前一致） |
| `npx tsc --noEmit` | ✅（`strict: true` 下无类型错误） |
| `pnpm build` | ✅ `✓ Exporting (3/3)`，4 个静态路由：`/`、`/character`、`/character-cards`、`404.html` |
| `npx next lint` | ✅ 0 warning |
| `npx vitest run` | ✅ 1/1（仅 `components/__tests__/ChatHtmlBubble.test.ts`） |

旁证：工作目录里也有这份产物 —— `.next/BUILD_ID = HJDosa7j1yLPvXN8dkqXF`、`.next/export-detail.json` 为 `{"version":1,"success":true}`、`out/index.html` / `out/character.html` / `out/character-cards.html` 均在，`.next/cache/eslint` 存在（说明 lint 阶段确实跑过）。

- **注意**：这份绿灯只证明"当前状态能构建"，不证明"改完还能构建"。两个最容易被踩的点见下。
- 值得预警的具体点：
  - `app/character/page.tsx:80` 在 client component 里用 `useSearchParams()` 且页面**没有** Suspense 包裹 —— 这类用法在 `output: "export"` 下常触发 "missing suspense boundary with CSR bailout"。**实测 `pnpm build` 已 `Exporting (3/3)` 通过（含 `/character`），说明当前 Next 15.2.4 不触发该错误**；升级 Next 小版本时优先回归这一页。
  - `migrateDataStructure` 那类页面级副作用在 SSR/预渲染阶段会碰 `localStorage`；目前靠 `mounted` 守卫（`app/character-cards/page.tsx:112-113,345`）规避。

### 8.5 发布/托管侧的事实

- `docs/VERCEL_DEPLOYMENT.md:22-23` 说 "Output Directory: `.next`（default）" —— 与 `output: "export"` 矛盾，按它做会部署失败；正确是 `out`。
- `scripts/build-pwa.js` 用 `execSync("cp -r ...")`（`:42,64`），**Windows 上直接失败**；且它读 `.next/server`（静态导出没有 server 目录，靠 try/catch 兜住，`:58-69`）。
- `public/sw.js` / `public/workbox-*.js` 不入库（`.gitignore:24-26`），部署前必须本地/CI 构建一次，否则没有离线能力。

---

## 9. 接手者最该先动的 5 件事

按「风险 × 收益」排序，每条给可落地的第一步。

### 1️⃣ 先堵住会删用户数据的那条路（风险最高，改动最小）

- 目标：`migrateDataStructure`（`app/character-cards/page.tsx:165-200`）。
- 做法：**先把删除改成不删**（注释掉 `:180-189` 的循环，只置 flag），再考虑真正的字段迁移（`parsed_content` → `parsedContent` 可以在读路径上做兼容：`lib/data/roleplay/character-dialogue-operation.ts:40-42` 读取时 `node.parsedContent ?? node.parsed_content`）。
- 顺手把 §7.3(A) 的无限重试彻底改成"一次性尝试 + 失败静默"（当前工作区已有 `useRef` 版本，需 review 后合入）。
- 收益：一个 flag 就能毁掉老用户全部角色与聊天记录，这类改动优先级永远第一。

### 2️⃣ 把出站网络收敛成"默认全关 + 显式开启"

- 现状：`lib/config/remote-sources.ts`（并行 Agent 新增，未入库）已经做了角色卡源与更新检查的开关化；**还差 4 处**：
  - `utils/version-compare.ts:38`（改用 `getUpdateCheckRepo()`，已改）→ 确认调用方在拿到 `null` 时**不再弹更新提示**。
  - `lib/api/auth.ts:2`（未配置就 throw，已加）→ 确认 `hooks/useAuth.ts:52` 的兜底不再打网络。
  - `function/data/google-control.ts:9`（默认 redirect 已清空，已改）→ 顺便把 `client_secret` 从前端移除（改走用户自带 client_id + PKCE，或干脆砍掉 Drive 备份）。
  - `components/GoogleAnalytics.tsx:27` + `utils/google-analytics.ts:1`：**硬编码别人的 GA property**，改成 `NEXT_PUBLIC_GA_ID` 为空则不注入；`app/layout.tsx:96` 的 `@vercel/analytics` 同样加开关（非 Vercel 部署必然 404）。
- 收益：让"自建一份就能用"成立，同时解决隐私/合规隐患。风险：低（都是删除/包一层 if）。

### 3️⃣ 给 LLM 调用加超时与取消（解决"卡死"这个最常见的用户体感）

- `lib/nodeflow/LLMNode/LLMNodeTools.ts:143` 的 `timeout: 1000000000` 必须先改成真值（如 120s），并**真的传给 `ChatOpenAI`**（`:154-168` 当前没传）。
- 在 `function/dialogue/chat.ts:40-57` 与 `app/character/page.tsx:476-552` 引入 `AbortController` + 一个"停止生成"按钮；`isSending` 期间要能从 UI 侧中止。
- 顺带把 `regex`/`plugin` 节点的失败降级为"返回原文 + 记日志"（现在抛错会让整轮对话失败，见 `lib/nodeflow/WorkflowEngine.ts:80-89`）。
- 收益：直接消掉最刺眼的一类 bug；风险：中（要碰节点引擎的返回契约，但不动图结构）。

### 4️⃣ 关掉 iframe 的同源权限（成本极低，风险面很大）

- `components/ChatHtmlBubble.tsx:618` 的 `sandbox="allow-scripts allow-same-origin"`：两者同时开等于没有沙箱。
- 最小改法：去掉 `allow-same-origin`（打字机脚本仍可跑，但拿不到父页面 `localStorage`），并在 `srcDoc` 里显式禁止外链脚本（CSP meta）。更彻底是改用 sanitize（DOMPurify）+ 普通 div，但那要重写 `ChatHtmlBubble` 的尺寸自适应逻辑（`adjustHeightOptimized`，`:590-599`）。
- 收益：堵住"LLM 输出 → 执行脚本 → 偷 API key"这条链；风险：低-中（要回归消息渲染高度/样式）。

### 5️⃣ 依赖与构建链路治理（决定这个 fork 能不能长期维护）

- 删 10 个未使用依赖（§7.1），尤其 `better-sqlite3` / `sharp` / `@supabase/supabase-js` / `@langchain/langgraph` —— 它们带来原生编译与体积负担却零收益。
- **只留一份锁文件**：现在 `pnpm-lock.yaml` + `package-lock.json` + `yarn.lock` 三份并存，改动 `package.json` 后必须手工同步三份，`Dockerfile:8` 的 `--frozen-lockfile` 就会炸。
- 在 `package.json` 加 `"packageManager": "pnpm@x.y.z"`，并让 `Dockerfile:3` 与 `.github/workflows/build.yml:53` 都用同一个版本（现在是 `latest` / 8 / 12 三种）。
- 关掉 `.github/workflows/sync.yml`（上游已停更，每天一次失败 job），修 `build.yml` 的 release 步骤（需要 tag 上下文）与 `docs/VERCEL_DEPLOYMENT.md:22-23` 的错误输出目录说明。
- 收益：让 CI/容器结果可复现；风险：低（纯配置）。

---

## 附录 A. 并行改动快照

本任务期间，同一工作目录有其它 Agent 在**同时修改**仓库。以下是我读取时（快照，非最终态）`git status` 的结果与改动要点；接手前请自己再跑一次 `git status` 与 `git diff`。

`git status --short` 快照：

```
 M .env.example
 M app/character-cards/page.tsx
 M app/i18n/locales/en.json
 M app/i18n/locales/zh.json
 M components/DownloadCharacterModal.tsx
 M function/data/google-control.ts
 M function/preset/download.ts
 M lib/api/auth.ts
 M package.json
 M utils/version-compare.ts
?? lib/config/
?? pnpm-workspace.yaml
```

改动要点（与本文结论的对应关系）：

| 文件 | 改了什麼 | 对应本文 |
| --- | --- | --- |
| `lib/config/remote-sources.ts`（新增 79 行） | `getCharacterCardSource()` / `getUpdateCheckRepo()` 走 `NEXT_PUBLIC_*`，未配置返回 `null`；`fetchWithTimeout`（8s）、`fetchJsonOrNull` | §6 #1/#2/#4、§9-2 |
| `app/character-cards/page.tsx` | `downloadPresetCharacters` 改为先取 source、无源即 return；`useEffect` 改 `useRef` 单次尝试 | §7.3(A) |
| `components/DownloadCharacterModal.tsx` | 同上切换数据源（-44/+……） | §6 #2 |
| `function/preset/download.ts` | 删除 `GITHUB_API_URL`/`GITHUB_REPO_URL` 常量与约 130 行注释死码（-189 行） | §7.2 |
| `lib/api/auth.ts` | `fetchAPI` 开头 `if (!API_BASE_URL) throw` | §6 #5 |
| `utils/version-compare.ts` | 走 `getUpdateCheckRepo()`，无配置直接 `return null` | §6 #4 |
| `function/data/google-control.ts` | `redirect_uri` 默认值从 `https://www.narratium.org/oauth2callback` 改为 `""`，并加 `getGoogleLoginUrl` 前置校验 | §6 #6 |
| `.env.example` | 补 `NEXT_PUBLIC_CHARACTER_CARD_*` / `NEXT_PUBLIC_UPDATE_CHECK_REPO`，说明后端已停运 | §6、§8 |
| `package.json` | 新增 `pnpm.ignoredBuiltDependencies`；移除 `@types/minimatch` | §7.1、§8.2 |
| `pnpm-workspace.yaml`（新增） | `allowBuilds:` 5 个原生包 | §8.2 |
| `app/i18n/locales/*.json` | 各 +1 行（新增文案键） | §1.4 |

> 结论：**§6/§7.3 里的失效链接大部分已在工作区被处理**，但都还没提交。本文档描述的是「HEAD 的原始形态 + 工作区现状」，两者混读时请以符号名定位。

---

## 附录 B. 未确认清单

> 已关闭两项（原 #1、#3，保留编号并标注）：**构建是否通过** → lead 复跑全绿，见 §8.4；**上游是否 archived** → 已确认 archived，且 `Character-Card` / `Preset` 直接 404，见 §6。

| # | 未确认的事 | 我查了哪里 | 影响 |
| --- | --- | --- | --- |
| 1 | ~~当前工作区能否成功构建~~ **已关闭** | lead 复跑：`install --frozen-lockfile` / `tsc --noEmit` / `build`（3/3）/ `next lint`（0 warning）/ `vitest`（1/1）全绿 | §8.4 已改为实测结论 |
| 2 | `Narratium/Narratium.ai` 的 `releases/latest` 现在返回什么字段 | 实测请求被 GitHub 匿名限额拦下（`/rate_limit` 显示 `remaining: 0`）；仓库本体实测 200 | §6 #4 已按"archived 但会返回最后一个 release"定性，具体字段值未取证 |
| 3 | ~~上游仓库的 archived 标记~~ **已关闭** | lead 确认 `Narratium/Narratium.ai` 已 archived；本次亦实测 `Narratium/Character-Card`、`Narratium/Preset` 均 404 | §6 已按"全部失效"定性 |
| 4 | `next.config.ts:25` 的 `^https?.*` NetworkFirst 是否实际影响 LLM POST / SSE | 只读配置，未做浏览器抓包 | §1.5 中已按"机制描述 + 未确认"处理 |
| 5 | `build.yml` 的 release 步骤是否必然失败 | 只读 workflow 文件（无 `tag_name`，`workflow_dispatch` 触发）；未在 CI 上跑 | §8.3 已标注"未实测" |
| 6 | `lib/tools/*` 9 个工具在生产路径上是否会被调用 | grep 到唯一入口是 `lib/nodeflow/PluginNode/PluginNodeTools.ts:65`（`ToolRegistry.getTool`）与插件；但没找到任何内置插件/默认流程会触发工具调用 | §7.2 把它们归为"仅插件可达"，未断言"死" |
| 7 | `app/i18n/index.ts:29` 的 `require()` 在 turbopack 生产构建下是否可用 | 只读代码 + 确认 `dev` 用 turbopack、产物由 webpack 生成 | §1.4 已标注 |
| 8 | 本 fork 与上游的最后分叉点 | 只看了本仓库 12 条最近提交（`0558a2f` 等均为上游风格 PR 号），**未 fetch 上游**做 compare | 若需 rebase，需另行确认 |

---

*本简报由只读代码考古产出，未修改除本文件外的任何内容。*
