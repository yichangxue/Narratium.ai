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

