# 项目改名方案 / Renaming

> 要求来源：原消息第 5 项「接手维护后，该项目需要改名，请取一个合适的名称」。
> 日期：2026-11-30。候选名的占用情况是**实测**的（GitHub 用户、`yichangxue/<repo>`、npm 包、`.com/.app/.dev/.io` DNS），不是凭印象。

## 1. 推荐结论

**首选：Storyweft（中文：织纬）**

推荐理由：
- `weft`（纬线）与项目本体高度契合：角色卡与世界书是经线，对话与剧情走向是纬线，整个应用就是一台「织故事的织机」；分支对话树、世界书、预设这些核心功能全在这个意象里。
- 与 `Narratium` 无词根重叠，不会让人误以为是原品牌，避开了 `LICENSE` §3 的品牌条款。
- GitHub 用户名、`yichangxue/storyweft` 仓库名、npm 包名全部空闲；`storyweft.dev` / `storyweft.io` 空闲（`.com` 已被占，若有域名洁癖见下方次选）。

**次选（按侧重不同）**

| 名称 | 中文 | 适用场景 | 实测占用 |
|---|---|---|---|
| **Narrverse** | 叙界 | 想要四个 TLD 全干净、名字直白 | GitHub 用户 / npm / `.com/.app/.dev/.io` **全空** |
| **Charstage** | 角色剧场 | 想强调「角色扮演」而非「叙事」 | GitHub 用户 / npm / 四个 TLD **全空** |
| **Storyveil** | 叙幕 | 偏好玄幻氛围词 | `.com` 被占，`.app/.dev/.io` 空 |

不建议：
- `Inkloom`、`TaleLoom`、`MythWeaver`、`Storyforge`、`PersonaForge`、`StoryLoom`、`Inkflow` —— 均已被占用（产品/仓库/npm 至少一处冲突）。
- 任何仍带 `Narratium` 字样的变体（`narratium-webui` 之类）—— 直接撞品牌条款。

## 2. 实测数据

第一轮（GitHub 用户 / npm 包 / `.com`）：

| 候选 | GitHubUser | npm | .com |
|---|---|---|---|
| talevox | free | free | TAKEN |
| charstage | free | free | free |
| storyhall | free | free | TAKEN |
| inkflow | TAKEN | TAKEN | TAKEN |
| loomtale | free | free | TAKEN |
| mythrune | free | free | TAKEN |
| narrverse | free | free | free |
| fablecast | free | free | TAKEN |
| personaforge | TAKEN | TAKEN | TAKEN |
| storyforge | TAKEN | TAKEN | TAKEN |
| inkloom | free | free | TAKEN |
| charweave | free | free | free |
| roleweave | free | free | TAKEN |
| talebloom | free | free | TAKEN |
| storyloom | TAKEN | TAKEN | TAKEN |

第二轮（包含 `yichangxue/<repo>` 是否已存在，这一列才是我实际要建的仓库）：

| 候选 | GitHubUser | yichangxue/repo | npm |
|---|---|---|---|
| storyweft | free | free | free |
| talevane | free | free | free |
| storyveil | free | free | free |
| versehall | free | free | free |
| charvox | free | free | free |
| talespire | TAKEN | free | free |
| inkweft | TAKEN | free | free |
| narratale | TAKEN | free | free |
| loreloom | TAKEN | free | free |
| quillverse | TAKEN | free | free |
| rolecraft | TAKEN | free | TAKEN |
| dreamweave | TAKEN | free | free |
| storytide | TAKEN | free | free |
| storyloft | TAKEN | free | free |
| storysmith | TAKEN | free | free |

TLD 抽检：

| 名称 | .com | .app | .dev | .io |
|---|---|---|---|---|
| storyweft | TAKEN | TAKEN | free | free |
| narrverse | free | free | free | free |
| charstage | free | free | free | free |
| charweave | free | free | free | free |
| talevane / storyveil / versehall / charvox | TAKEN | free | free | free |

> 注：DNS 只反映「是否已解析」，不等于可以注册。真要买域名还需查注册局。

## 3. 改名要动的地方（共 55 处 `Narratium` 命中，其中真正需要改的约 20 处）

**必须改（用户可见的品牌）**

| 文件 | 内容 |
|---|---|
| `package.json:2` | `"name": "Narratium"` |
| `package.json:15-17` | `pake-*` 脚本里的 `--name Narratium` |
| `public/manifest.json:2-3` | PWA 的 `name` / `short_name` |
| `app/layout.tsx:21-44,80` | 页面标题、描述、OG、metadata |
| `app/metadata.ts:4-5` | 首页 title / description |
| `app/i18n/locales/zh.json:911-912,956-957` | 欢迎语、下载弹窗文案 |
| `app/i18n/locales/en.json:907-908,952-953` | 同上（英文） |
| `components/HomeContent.tsx:96` | 首页大字标题 |
| `components/Sidebar.tsx:86-89` | 侧栏 Logo 与文字 |
| `components/LoadingTransition.tsx:363-365` | 加载页 Logo |
| `public/plugins/dialogue-stats/manifest.json:6`、`main.js:313` | 示例插件作者名 |
| `scripts/build-pwa.js:75,104` | PWA 分发包名称 |
| `pake` 图标 / `public/logo*.png`、`banner.png` | 品牌素材需换新 |

**不要改（会造成用户数据丢失或功能损坏）**

| 位置 | 原因 |
|---|---|
| `hooks/useTour.ts:13-14`、`app/character/page.tsx:557,790,794` | `localStorage` 键名，改名会让老用户的新手引导重新弹出 |
| `components/DownloadCharacterModal.tsx:43-47` | `localStorage` 缓存键 |
| `function/data/google-control.ts:112,127` | Google Drive 备份文件夹名 `NarratiumBackup`，改名会导致找不到旧备份 |
| `function/data/export-import.ts:40` | 导出文件名前缀（只是文件名，可视情况改） |
| `components/Sidebar.tsx:383` | **指向原仓库的署名链接，必须保留**（见 `LICENSE-REVIEW.md`） |

**判断原则**：用户看得见的品牌 → 改；塞在存储里当标识符用的 → 留着并在文档里说明；署名链接 → 保留。

## 4. 执行顺序建议

1. 先在新仓库落地（第 7 项），再改品牌，避免在 fork 上制造一堆与上游无关的 diff；
2. 一次性改完上表「必须改」的部分 + 换 Logo/favicon；
3. 在 `README` 顶部加一句来源声明：`Storyweft is an independent fork of Narratium.ai (archived upstream), maintained since 2026-12.`
4. 页脚保留 `Powered by Narratium.ai` 链接；
5. 旧名残留用 `git grep -i narratium` 复核一遍。

## 4.1 一键改名脚本（已备好）

`scripts/rename-project.mjs` 覆盖上表「必须改」的 12 个文件、35 行，带**保护规则**与 dry-run：

```powershell
# 先看会改什么（不写盘）
node scripts/rename-project.mjs --name Storyweft --dry-run

# 确认无误后执行
node scripts/rename-project.mjs --name Storyweft --apply
```

脚本会自动做三件事：替换品牌名（12 个文件）、把 `public/logo-narratium.png` 改名为 `logo-storyweft.png`、**跳过**下面这些行并在输出里逐条列出让你复核：

| 跳过对象 | 原因 |
|---|---|
| `localStorage` 里的键（`narratium_tour_completed` 等） | 改名会让老用户的新手引导/缓存状态全部重置 |
| Google Drive 备份目录 `NarratiumBackup` | 改名会让用户找不到已有备份 |
| `github.com/Narratium/Narratium.ai` 署名链接 | `LICENSE` 强制要求保留 |

实测 dry-run（`--name Storyweft`）：改 35 行 / 12 文件，保护规则拦下 1 行（署名链接）。
**脚本刻意不碰** README、docs、Logo 图片本身 —— 那些需要判断或美术资源，见脚本结尾的提示。

---

## 第二轮候选（2026-12-01 上午，按「情感陪伴 + 吸引集美」重新筛）

> 上一轮的 Storyweft / Narrverse / Charstage 偏"叙事工具"调性，不够软。这一轮按
> 主人邮件里的定位（情感陪伴、女孩子会喜欢、要跟原「叙梦」区分开）重挑。
> 实测：npm 包名 + 四个 TLD 的 DNS 解析（`True` = 已被占用）。

| 英文名 | 中文 | npm | .com | .app | .io | .dev | 感觉 |
|---|---|---|---|---|---|---|---|
| **Softlore** | **絮语** | 空 | 空 | 空 | 空 | 空 | 温柔的故事/低语，四个域名全空 |
| **Petalune** | **月瓣** | 空 | 占 | 空 | 空 | 空 | 花瓣+月亮，最"集美"的一支 |
| Caelune | 月穹 | 空 | 占 | 占 | 空 | 空 | 天空+月亮，偏清冷 |
| Lunelle | 小月 | 空 | 占 | 占 | 空 | 空 | 可爱，像人名 |
| Serenya | 瑟琳娅 | 空 | 占 | 占 | 占 | 空 | 西幻音译，偏小说角色名 |
| Yumira | 梦见 | 空 | 占 | 占 | 占 | 空 | 日系，夢+看见 |

### 推荐

**首选 `Softlore` /「絮语」** —— 四个域名全空 + npm 空，含义正好是"轻柔的低语/故事"，
既贴情感陪伴，又不撞「叙梦」；英文好念好拼，做仓库名、包名、域名都不别扭。

**次选 `Petalune` /「月瓣」** —— 如果更想要"一眼少女向"的观感，这个更甜；
代价是 `.com` 被占（`.app/.io/.dev` 都空）。

主人说"由你来定"，那我就定 **Softlore / 絮语**，除非你更想要月瓣那种甜度——
说一声 `petalune` 我就换，脚本一条命令的事（`scripts/rename-project.mjs`）。

### 为什么不用这几类名字（避坑记录）

- **带 narrat-/story- 词根**：容易和原项目/上游混淆，也搜不到自己。
- **纯英文生僻词**（velette / velora 等）：读不出来，口碑传播吃亏。
- **中文拼音直译**（xuyu / xumeng）：拼音域名早就被扫光了，且不好念。
