# 早上好 · 2 分钟版 / Morning Brief

> 主人早上 8:30 看这一页就够了。8 项要求的完整证据在 `ASSESSMENT-2026-11-30.md`，逐轮流水在 `NIGHT-LOG.md`。
> ⚠️ 今晚 Agent Mail 的接口配额被用尽（收发都返回 429），所以有一封汇报邮件**没发出去**，正文存在
> `C:\Users\276085\.dsh\agent-mail-bridge\state\out\narratium-round5.md`，配额恢复后重发。

## 一、现在是什么状态

- 代码在本地 **12 个提交**，工作区干净，**一个都没 push**（本机没有任何 GitHub 凭据）。
- 8 项要求里 **6 项已闭环**，2 项卡在你手上（凭据、名字）。
- 这个 fork 已经**不依赖任何已消失的上游服务**，并且**不会再删你的数据**——这两条都有自动化证据（`scripts/verify-offline.mjs`，10/10）。

## 二、你需要做的三件事

### 1) 给 GitHub 写权限（10 分钟）

三选一，任选其一即可：

```powershell
# A. PAT（最快）：GitHub → Settings → Developer settings → Personal access tokens → 勾 repo
#    然后随便 push 一次，弹出的窗口里粘贴 token
# B. SSH
ssh-keygen -t ed25519
#    把 ~/.ssh/id_ed25519.pub 贴到 GitHub → Settings → SSH keys
# C. 装 gh CLI 后
gh auth login
```

验一下就能确认好了：

```powershell
cd 'D:\000_蒲博伟_01_个人文件\GitHub\261130 Narratium.ai\Narratium'
git push --dry-run origin main
```

### 2) 拍板项目名（1 分钟）

| 选项 | 中文 | 备注 |
|---|---|---|
| **Storyweft**（推荐） | 织纬 | 仓库名/npm/`.dev`/`.io` 实测全空；`.com` 被占 |
| Narrverse | 叙界 | 四个 TLD 全空，但与前名同词根 |
| Charstage | 角色剧场 | 四个 TLD 全空，直白 |

### 3) （可选）确认治理方向

`docs/handoff/GOVERNANCE-PROPOSAL.md`：建议弃用上游那份 `CLA.md`（它把所有贡献的商用/闭源权利授予了 Narratium），改 DCO。等你点头我再动。

## 三、想自己验一遍的话（3 条命令）

```powershell
cd 'D:\000_蒲博伟_01_个人文件\GitHub\261130 Narratium.ai\Narratium'
pnpm dev                                         # 打开 http://localhost:3000
# 或者对构建产物做离线冒烟（会自动用本机 Edge）：
pnpm build; npx serve out -l 3120                # 另开一个终端
npm install --no-save playwright-core
$env:NODE_PATH="node_modules"; node scripts/verify-offline.mjs
```

期望看到 `ALL CHECKS PASSED`（10 项）。

## 四、今晚实际改了什么（一句话版）

| 主题 | 结果 |
|---|---|
| 原站依赖 | 5 处死接口全部收口为可配置，未配置即静默降级；顺带修掉一个**无限重试死循环**（页面卡死真因） |
| 数据安全 | 修掉「迁移即删光角色卡」的高危 bug；旧字段改为读取兼容 |
| 安全 | 修掉模型生成 HTML 可读取 API Key 的 XSS（iframe 沙箱）；新增 `SECURITY.md` |
| 隐私 | 硬编码的第三方 GA ID 清零；Vercel Analytics 改显式开启 |
| 超时 | LLM 超时从 11.6 天改成 120 秒，并且真的传给客户端了 |
| 构建/CI | 锁文件三份→一份；CI 的 pnpm 8→12；release 作业补 tag 守卫；删掉每天必败的 upstream sync |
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

**给凭据**。给了之后，拆仓、改名、push 我都能一口气做完；不给的话，12 个提交只能躺在这台机器上。
