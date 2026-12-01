> [!WARNING]
> # ⚠️ 本项目已迁移 / This project has moved
>
> **这个仓库已经归档，内容停留在迁移当时的状态，不再更新、不再接受 PR 或 issue。**
>
> 项目已经搬到 👉 **<https://github.com/yichangxue/softlore>**
> 新名称：**Softlore · 絮语**（同一个代码谱系，完整历史已随迁）。
>
> 请前往新仓库获取最新代码、文档、验证脚本与发布版本。
>
> ---
>
> **This repository is archived and no longer updated.** The project now lives at
> **<https://github.com/yichangxue/softlore>** under the name **Softlore**.
> Please use the new repository instead.

> [!WARNING]
> # ⚠️ 本项目已迁移 / This project has moved
>
> **这个仓库已经归档，内容停留在迁移当时的状态，不再更新、不再接受 PR 或 issue。**
>
> 项目已经搬到 👉 **<https://github.com/yichangxue/softlore>**
> 新名称：**Softlore · 絮语**（同一个代码谱系，完整历史已随迁）。
>
> 请前往新仓库获取最新代码、文档、验证脚本与发布版本。
>
> ---
>
> **This repository is archived and no longer updated.** The project now lives at
> **<https://github.com/yichangxue/softlore>** under the name **Softlore**.
> Please use the new repository instead.

> [!WARNING]
> # ⚠️ 本项目已迁移 / This project has moved
>
> **这个仓库已经归档，内容停留在迁移当时的状态，不再更新、不再接受 PR 或 issue。**
>
> 项目已经搬到 👉 **<https://github.com/yichangxue/softlore>**
> 新名称：**Softlore · 絮语**（同一个代码谱系，完整历史已随迁）。
>
> 请前往新仓库获取最新代码、文档、验证脚本与发布版本。
>
> ---
>
> **This repository is archived and no longer updated.** The project now lives at
> **<https://github.com/yichangxue/softlore>** under the name **Softlore**.
> Please use the new repository instead.

---

<h1 style="border-bottom: none" align="center">
  Softlore <sub>· 絮语</sub>
  <br />
  <p>Create, play, and stay with your characters</p>
</h1>

> [!NOTE]
>
> **This repository is an independently maintained fork of**
> [`Narratium/Narratium.ai`](https://github.com/Narratium/Narratium.ai) (formerly
> `HappyFox001/AI-Chat`), which its authors have archived. The upstream project
> name, its attribution requirement and the original license all still apply —
> see [`FORK-NOTICE.md`](FORK-NOTICE.md).
>
> Everything upstream that is dead has been removed: the character market, the
> account backend, the analytics. What is left runs entirely in your browser and
> with the model endpoint you configure yourself.
>
> Start here: [`docs/GETTING_STARTED.md`](docs/GETTING_STARTED.md) ·
> maintenance notes: [`docs/handoff/NEXT-SESSION.md`](docs/handoff/NEXT-SESSION.md) ·
> verification scripts: [`docs/handoff/INDEX.md`](docs/handoff/INDEX.md)

## 本仓库相对原作者仓库的改动

> 这里的「原作者仓库」指 [`HappyFox001/AI-Chat`](https://github.com/HappyFox001/AI-Chat)
> 及其后续 [`Narratium/Narratium.ai`](https://github.com/Narratium/Narratium.ai)
> （上游已 archived）。本仓库自上游最后一个提交 `0558a2f` 起独立维护。

### 停止依赖已停运的服务

上游依赖的角色市场、账号服务、统计服务全部停运。原代码在没有这些服务时会**卡在加载**，
角色卡页面打不开。本仓库改为：

- 角色市场变成**可选配置**：没配置就没有这个入口，配了自己的源才出现；
- 账号服务缺失时**明确报错**，不再向 `undefined/...` 发请求；
- 未登录自动落到**游客模式**，全流程可用；
- 角色卡支持**本地文件导入**（SillyTavern v2 PNG）。

### 修掉两个高危问题

| 问题 | 说明 | 处理 |
|---|---|---|
| 角色卡「迁移」会删光用户数据 | 真正的数据丢失路径 | 已修复，并加回归脚本守住 |
| 模型生成的 HTML 可以窃取 API Key | XSS | 已修复（沙箱化渲染） |

### 数据归属：本地优先，可选自建服务器

- 抽出**存储适配层**：`本地 IndexedDB` 与 `自建服务器 REST` 两种实现，随时切换；
- 新增**零依赖后端**（`server/`，纯文件存储）：账号注册登录、服务器端存储、
  口令 scrypt 加盐、会话令牌只存 sha256、登录限速（429 + `Retry-After`）；
- 本地 ↔ 服务器**双向迁移**，只复制不删除，失败逐项报告；
- **导出聊天记录为 Markdown**，或整库导出 JSON（含头像），随时带走。

### 品牌与工程化

- 更名 **Softlore · 絮语**（仅品牌层；`localStorage` 键名与 Google Drive 备份目录名
  保持不变，老用户数据不受影响）；
- **Next.js 15.2.4 → 15.5.29**：修 CVE-2025-55182（React Server Components，CVSS 10.0
  免认证 RCE）等一组漏洞；
- 依赖修复：`langchain` / `@langchain/core` 升到补丁版本，`lodash` / `lodash-es` 统一
  override 到 4.18.1；
- **Docker Compose**（前端静态站 + 可选后端两个镜像，均实测构建运行通过）；
- **Android APK**：Capacitor 打包，`pnpm android:apk` 一条命令出包；
- **验证基建**：9 个浏览器端到端脚本（82 项断言）+ 27 条单测 + 17 条后端测试，
  全部不需要外网、不需要真实 API Key；
- README 重写、`docs/handoff/` 交接文档体系、`DCO` 取代 CLA。

### 迁移去向

以上所有改动都已经搬到新仓库：

**👉 <https://github.com/yichangxue/softlore>**

新仓库是**独立仓库**（不是 fork），完整提交历史与 tag 都已随迁；
本仓库仅作为历史存档保留，不再更新。

<div align="center">
  <blockquote>
    <em><strong>The world is vast, let imagination lead, but human hearts remain forever inscrutable</strong></em><br>
    <em><strong>世界广阔无垠，让想象力引领前行，但人心永远不可直视</strong></em>
  </blockquote>
</div>

> [!IMPORTANT]
>
> * 本项目仅供个人学习使用，且不提供任何技术支持
> * 使用者必须在遵循 OpenAI 等模型服务商的使用条款以及法律法规的情况下使用，不得用于非法用途
> * 根据《生成式人工智能服务管理暂行办法》的要求，请勿对中国地区公众提供一切未经备案的生成式人工智能服务

<br>

![Softlore](/public/banner.png)

<p align="center">
  <em>An open-source AI character platform to build, customize, and chat with virtual personas</em>
  <br>
  <em>For writers, developers, and storytellers building interactive worlds</em>
</p>

<div align="center">
  <a href="./docs/GETTING_STARTED.md">🚀 Getting started</a> &nbsp;|&nbsp;
  <a href="./docs/DEPLOYMENT.md">📦 Self-hosting</a> &nbsp;|&nbsp;
  <a href="./docs/handoff/INDEX.md">🧪 Verification</a> &nbsp;|&nbsp;
  <a href="./README_ZH.md">🇨🇳 中文文档</a>
</div></div>

<br>

<div align="center">

![GitHub stars](https://img.shields.io/github/stars/yichangxue/Narratium.ai?style=social)
![GitHub commits](https://img.shields.io/github/commit-activity/m/yichangxue/Narratium.ai)
![License](https://img.shields.io/badge/license-AGPL--3.0-blue)

</div>

<div align="center">
  <em><strong>Characters, worlds, and conversations — beautifully unified in Softlore</strong></em>
</div>

<br>

<img src="./assets/demo_show.gif" style="width: 100%"/>

## Getting started & staying tuned with us

<div align="center">
  <strong>Star us, and you will receive all release notifications from GitHub without any delay!</strong>
</div>

<br>

<img src="./assets/welcome_star.gif" style="width: 100%" />

| What is Softlore |
| :---------------- |

Softlore is an open-source platform for creating AI characters, immersive worlds, and dynamic conversations. It's your creative studio for building personalized roleplay adventures — from emotional journeys to epic sagas. Everything runs in your browser: bring your own model endpoint, keep your data local, and take it with you whenever you like.

| Where your data lives |
| :---------------- |

You choose, and you can move it later:

- **Local (default)** — browser IndexedDB. Nothing leaves your machine; the app is a static site.
- **Your own server** — run `pnpm server` (zero dependencies, plain files on disk) to get accounts plus server-side storage, then point the app at it under *Settings → Storage*. Both directions are one click (`upload local data to server` / `download server data to local`), and exporting everything as Markdown or JSON is always available.

See [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) §9–10 for the server, Docker images and backup recipe.

| Experience & Play |
| :---------------- |

<div align="center">
  <a href="./docs/GETTING_STARTED.md">🧪 Run it locally</a>
</div>

| Version Information |
| :---------------- |

- **main**: Stable version branch, regularly builds desktop versions through pake.
- **dev**: Development version branch, with multiple commits daily.

| Quickly Start |
| :---------- |

For detailed installation and setup instructions, please refer to our [Getting Started Guide](./docs/GETTING_STARTED.md).

For detailed Vercel deployment instructions, please refer to the [Vercel Deployment Guide](./docs/VERCEL_DEPLOYMENT.md).

For the desktop build, see [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — the same static bundle runs as a PWA or inside Electron.

| Features |
| :------- |

- **Immersive Adventure Mode**: Create personalized worlds and make decisions that matter.
- **Visual Memory Management**: React Flow-powered session tracing and branching.
- **Character Cards & Lore**: Compatible with SillyTavern cards, manage everything in one place.
- **Powerful Plugin System**: Supports a rich plugin ecosystem, extensible features, and custom UI components. See [Plugin Development Guide](./public/plugins/HOW_TO_ADD_PLUGINS.md) for details.

| API Recommendations & Configuration |
| :-------------- |

**Recommended API Services**:
- **OpenAI**: Directly supports models using the OpenAI API format.
- **OpenRouter**: Recommended to use [OpenRouter](https://openrouter.ai/) for unified access to various models.
- **Relay Service Deployment**: Recommended [new-api](https://github.com/QuantumNous/new-api).
- **Local Deployment**: Supports local inference services like Ollama, LM Studio, etc.

| Softlore vs. Other AI Roleplay Platforms |
| :---------------------------------------- |

<table style="width: 100%;">
  <tr>
    <th align="center">Feature</th>
    <th align="center">Softlore</th>
    <th align="center">SillyTavern</th>
    <th align="center">AI Dungeon</th>
    <th align="center">fount</th>
  </tr>
  <tr>
    <td><strong>Open Source</strong></td>
    <td align="center">✅</td>
    <td align="center">✅</td>
    <td align="center">❌</td>
    <td align="center">❌</td>
  </tr>
  <tr>
    <td><strong>Beginner Friendly</strong></td>
    <td align="center">✅</td>
    <td align="center">❌ (complex setup)</td>
    <td align="center">✅ (but limited flow)</td>
    <td align="center">❌</td>
  </tr>
  <tr>
    <td><strong>Character Memory &amp; Tracking</strong></td>
    <td align="center">✅</td>
    <td align="center">⚠️ (plugin-based)</td>
    <td align="center">❌</td>
    <td align="center">❌</td>
  </tr>
  <tr>
    <td><strong>Worldbook Support</strong></td>
    <td align="center">✅</td>
    <td align="center">⚠️ (via extensions)</td>
    <td align="center">❌</td>
    <td align="center">❌</td>
  </tr>
  <tr>
    <td><strong>Long-term Conversation Support</strong></td>
    <td align="center">✅</td>
    <td align="center">✅</td>
    <td align="center">❌ (limited context)</td>
    <td align="center">❌</td>
  </tr>
  <tr>
    <td><strong>Offline / Local Deployment</strong></td>
    <td align="center">✅</td>
    <td align="center">✅</td>
    <td align="center">❌</td>
    <td align="center">❌</td>
  </tr>
  <tr>
    <td><strong>Visual Interface / UI Polish</strong></td>
    <td align="center">✅</td>
    <td align="center">❌ (minimal)</td>
    <td align="center">✅</td>
    <td align="center">❌</td>
  </tr>
  <tr>
    <td><strong>Infinite Branching Storylines</strong></td>
    <td align="center">✅</td>
    <td align="center">⚠️ (manual effort)</td>
    <td align="center">✅ (but unstable)</td>
    <td align="center">❌</td>
  </tr>
</table>

| License Overview |
| :--------------- |

This project consists of two distinct parts with independent licenses:

- 🔐 Code: AGPL-3.0 License — copyleft license requiring source code disclosure for network services, with mandatory GitHub attribution.
- 🔒 Content: CC BY-NC-SA 4.0 — non-commercial use only, with attribution and same-license sharing required.
- 🌐 Web Deployment: Must display visible link to https://github.com/Narratium/Narratium.ai

> For full license details, please refer to the [LICENSE](./LICENSE).


| Code Contributer |
| :--------------- |

[![Contributors](https://contrib.rocks/image?repo=yichangxue/Narratium.ai)](https://github.com/yichangxue/Narratium.ai/graphs/contributors)

| Others |
| :----- |

Thanks all Official Website Test API Sponsor

| Star Growth |
| :---------- |

[![Stargazers over time](https://starchart.cc/yichangxue/Narratium.ai.svg?variant=adaptive)](https://starchart.cc/yichangxue/Narratium.ai)

