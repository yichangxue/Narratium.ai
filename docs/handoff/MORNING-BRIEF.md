# 早上好 · 2 分钟版 / Morning Brief

> 主人早上 8:30 看这一页就够了。8 项要求的完整证据在 `ASSESSMENT-2026-11-30.md`，逐轮流水在 `NIGHT-LOG.md`。
> ⚠️ 今晚 Agent Mail 的**整个接口配额被用尽**：发信、收信监听、连 `agently-cli +me` 都返回 429，所以有一封汇报邮件**没发出去**、监听器也停了。
> 正文存在 `C:\Users\276085\.dsh\agent-mail-bridge\state\out\narratium-round5.md`，配额恢复后重发；**这段时间邮箱不会唤醒我**。

## 一、现在是什么状态

- 代码在本地 **23 个提交**（`git log --oneline 0558a2f..HEAD` 可看全量），工作区干净，**一个都没 push**（本机 SSH 公钥还没加到 GitHub，见下一节）。
- 8 项要求里 **5 项完全闭环**；第 1（push 验证）、5（改名执行）、7（拆仓执行）三处的"最后一公里"都卡在两个动作上：**加公钥**、**定名字**。
- 这个 fork 已经**不依赖任何已消失的上游服务**、**不会再删你的数据**、**聊天仍然可用**——三条都有自动化证据（见第三节的四个脚本）。

## 二、你需要做的三件事

### 1) 给 GitHub 写权限（真的只要 1 分钟）

**好消息**：你机器上**已经有 SSH 密钥**（`~/.ssh/id_ed25519`，2026-11-05 生成），`~/.ssh/config` 也已经把 `github.com` 指到 `ssh.github.com:443`（绕墙那套配好了）。
现在只差最后一步：**把这把公钥加到 GitHub**。

实测现状：`ssh -T git@github.com` → `Permission denied (publickey)`，说明这把钥匙 GitHub 还不认识。

把那行公钥贴进 <https://github.com/settings/ssh/new>（标题随便写，比如 `workstation`）：

```
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOZZWCYv7udsfqec140yZLShsWYzio+Xzxik8vPk49Ly pubowei@qq.com
```

⚠️ 注意：这行公钥的注释是 `pubowei@qq.com`，但你的仓库账号是 `yichangxue`。**确认你把公钥加到了 `yichangxue` 这个账号**（或者告诉我应该用哪个账号）。

加完之后告诉我，我把 remote 切到 SSH 并验证：

```powershell
cd 'D:\000_蒲博伟_01_个人文件\GitHub\261130 Narratium.ai\Narratium'
git remote set-url origin git@github.com:yichangxue/Narratium.ai.git
ssh -T git@github.com          # 期望：Hi yichangxue! You've successfully authenticated...
git push --dry-run origin main # 期望：Everything up-to-date
```

> 如果你更想用 PAT 而不是 SSH，也行（GitHub → Settings → Developer settings → Personal access tokens → 勾 `repo`），但没必要，钥匙都现成了。

### 2) 拍板项目名（1 分钟）

| 选项 | 中文 | 备注 |
|---|---|---|
| **Storyweft**（推荐） | 织纬 | 仓库名/npm/`.dev`/`.io` 实测全空；`.com` 被占 |
| Narrverse | 叙界 | 四个 TLD 全空，但与前名同词根 |
| Charstage | 角色剧场 | 四个 TLD 全空，直白 |

### 3) （可选）确认治理方向

`docs/handoff/GOVERNANCE-PROPOSAL.md`：建议弃用上游那份 `CLA.md`（它把所有贡献的商用/闭源权利授予了 Narratium），改 DCO。等你点头我再动。

## 三、想自己验一遍的话

先构建并起一个静态服务（**这个终端会一直占着**）：

```powershell
cd 'D:\000_蒲博伟_01_个人文件\GitHub\261130 Narratium.ai\Narratium'
pnpm build
npx serve out -l 3120
```

另开一个终端跑验证（脚本会自动用本机 Edge，不需要下载浏览器）：

```powershell
cd 'D:\000_蒲博伟_01_个人文件\GitHub\261130 Narratium.ai\Narratium'

# playwright-core 装到临时目录，避免在仓库里生成 package-lock.json 弄脏工作区
npm install --prefix "$env:TEMP\dsh-verify" playwright-core
$env:NODE_PATH="$env:TEMP\dsh-verify\node_modules"
$env:BASE="http://localhost:3120"

# 1) 离线不变量：不依赖上游 / 不删数据 / 无源时走本地导入（12 项）
node scripts/verify-offline.mjs

# 2) 登录 + 导入角色卡（8 项）
node scripts/verify-user-journey.mjs

# 3) 发消息 → 模型回复 → thinking/建议解析（10 项；脚本自带假 OpenAI 端点）
node scripts/verify-chat.mjs

# 4) 「配了远程角色市场」这条路（6 项，见 DEPLOYMENT.md 第 6 节，需要单独构建）
```

三份都应为 `... OK` / `ALL CHECKS PASSED`，合计 **36 项断言**，全程不需要真实 API Key 和外网。

## 四、今晚实际改了什么（一句话版）

| 主题 | 结果 |
|---|---|
| 原站依赖 | 5 处死接口全部收口为可配置，未配置即静默降级；顺带修掉一个**无限重试死循环**（页面卡死真因）；无市场来源时改为引导本地导入 |
| 核心功能 | **游客登录 + 导入角色卡**已用无头浏览器端到端跑通（合成 SillyTavern 卡 → 列表出现 → IndexedDB 落库），脚本 `scripts/verify-user-journey.mjs` |
| 聊天链路 | **发消息 → 模型回复 → thinking/建议解析**也已跑通（脚本自带假 OpenAI 端点，不需要任何真实 Key），`scripts/verify-chat.mjs` |
| 数据安全 | 修掉「迁移即删光角色卡」的高危 bug；旧字段改为读取兼容 |
| 安全 | 修掉模型生成 HTML 可读取 API Key 的 XSS（iframe 沙箱）；新增 `SECURITY.md` |
| 隐私 | 硬编码的第三方 GA ID 清零；Vercel Analytics 改显式开启 |
| 超时 | LLM 超时从 11.6 天改成 120 秒，并且真的传给客户端了 |
| 构建/CI | 锁文件三份→一份；CI 的 pnpm 8→12；release 作业补 tag 守卫；删掉每天必败的 upstream sync |
| 依赖瘦身 | 删掉 10 个零引用依赖（含 `better-sqlite3`/`zod`/`marked` 等），锁文件净减 1018 行，安装包数 1000+ → 969 |
| 部署 | Vercel / 自建 / Docker 三条路都核对过；Linux 上真跑通 `--frozen-lockfile` + `build`；修掉 `serve -s` 深链回首页的坑 |
| 文档 | `NEXT-SESSION.md`（接手入口）、`PROJECT-BRIEF.md`（660 行架构简报）、`DEPLOYMENT.md`、`SECURITY.md`、`FORK-NOTICE.md`、`NAMING.md`、`LICENSE-REVIEW.md`、`REPO-STRATEGY.md`、`GOVERNANCE-PROPOSAL.md` |

## 五、本鱼没做完 / 没验的

| 项 | 原因 | 后续 |
|---|---|---|
| `git push` | 缺凭据 | 你给凭据后一条命令验证 |
| 新仓库 + 改名 | 等名字 + 凭据 | 步骤已写好（`REPO-STRATEGY.md`、`NAMING.md`） |
| Docker 镜像 | 本机没有 Docker | Dockerfile 每一步已在 WSL2 里等价验证 |
| 邮件 | Agent Mail 配额 429 | 配额恢复后重发，并重启监听 |

## 六、如果只想挑一件先做

**给凭据**。给了之后，拆仓、改名、push 我都能一口气做完；不给的话，这二十几个提交只能躺在这台机器上。
