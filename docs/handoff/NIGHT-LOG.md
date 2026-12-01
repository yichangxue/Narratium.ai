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
