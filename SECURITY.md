# 安全说明 / Security Notes

> 这份文档记录本 fork 已修复的安全问题、仍然存在的固有风险，以及对外部署时的注意事项。
> 最后更新：2026-12-01（夜间维护轮次 2）

## 1. 已修复

### 1.1 角色卡「迁移」会删光用户数据（数据丢失，高危）

**位置**：`app/character-cards/page.tsx` 的 `migrateDataStructure()`（原 `:160-200`）

上游为了把字段 `parsed_content` 改名成 `parsedContent`，实现的"迁移"是：

```ts
if (localStorage.getItem("characterCardsDataMigration") !== "completed") {
  for (const character of characters) {
    await deleteCharacter(character.id);   // 连带删对话树/世界书/正则脚本/头像
  }
  localStorage.setItem("characterCardsDataMigration", "completed");
}
```

为什么危险：
- 标记存在 **localStorage**，数据存在 **IndexedDB**。用户清一次浏览器数据、换一个浏览器、开隐私窗口，标记就没了；
- 标记一丢，下次打开页面就**把全部角色卡连同聊天记录、世界书、正则脚本、头像一起删干净**；
- 整个过程没有确认框、没有备份、不可撤销。

**修复**：删除该删除循环；字段改名改为在读取路径上兼容（`LocalCharacterDialogueOperations.getDialogueTreeById` 里 `node.parsedContent ?? node.parsed_content`）。迁移函数现在只记录标记，不碰数据。

### 1.2 模型生成的 HTML 可以窃取 API Key（XSS，高危）

**位置**：`components/ChatHtmlBubble.tsx`（原 `:618` 与 `:1021`）

两处 iframe 都是 `sandbox="allow-scripts allow-same-origin"`。按规范，`srcDoc` 文档在同时具备这两个权限时可以**移除自身的 sandbox**，等价于「没有沙箱」：模型输出里的任意 `<script>` 能在本页同源下执行，读取 `localStorage` 里的 API Key、发起带凭据的请求。

**修复**：去掉 `allow-same-origin`，只保留 `allow-scripts`。生成的 HTML 仍在沙箱内执行脚本（富文本卡片要动效），但处于不透明源，拿不到本页数据。高度自适应本来就走 `postMessage` 协议（`__chatBubbleHeight`），不受影响；原来通过 `contentDocument` 直接测量高度的路径会失败——那里本来就包在 try/catch 里。

> 行为差异：如果某张角色卡里的 HTML 依赖同源能力（例如自己读写 localStorage），现在会失效。这是有意的取舍。

### 1.3 React Server Components 漏洞（CVE-2025-55182 等）——已升级

**发现了什么**：Vercel 在本仓库自动建了一个分支 `vercel/react-server-components-cve-vu-6iq4wt`，
把 `next` 从 15.2.4 提到 15.2.8。查证后确认这不是误报：

| 编号 | 影响 | 修复版本 |
|---|---|---|
| [CVE-2025-55182](https://nextjs.org/blog/CVE-2025-66478)（React2Shell） | RSC 反序列化**免认证远程代码执行**，CVSS 10.0，已被 CISA 列入在野利用 | next 15.0.5 / 15.1.9 / 15.2.6+ |
| CVE-2025-55183 | Server Actions 编译源码泄露（15.0+） | 同上区间 |
| CVE-2025-55184 / CVE-2025-67779 | Server Components 拒绝服务（后者的首个修复不完整） | 15.2.8+ |
| WS-2026-0139 | `use cache` 返回值导致的免认证 RCE | **≥ 15.5.28** |

**我们的暴露面**：生产构建是 `output: "export"` 的**纯静态站点**，没有 Node 运行时、也没有
RSC 端点，所以**已部署的静态站不可利用**。但仍然处理了，因为：

- `pnpm dev` 起的是真实开发服务器（本机访问，风险低但没必要留）；
- 谁把项目改成非静态部署（或在服务器上跑 Next）就会直接暴露；
- 这类漏洞的补丁成本极低，没有理由不补。

**做了什么**：`next` 15.2.4 → **15.5.29**（不是 Vercel 分支给的 15.2.8，因为后续公告要求 ≥15.5.28）；
`eslint-config-next` 同步到 15.5.29 保持一致。

**验证**：`tsc` / `lint` / `vitest` / `build` 全绿，浏览器回归 5 套全过
（离线不变量、用户旅程、聊天往返、备份往返、手机端布局）。

**教训**：这类自动分支容易被当成噪音忽略。这次是顺手看了一眼分支名才捡到的——
**定期 `git ls-remote` 看一眼远端分支，比等公告便宜。**

## 2. 仍然存在的固有风险（架构决定，改起来是大事）

| 风险 | 说明 | 缓解建议 |
|---|---|---|
| `NEXT_PUBLIC_*` 全部公开 | `NEXT_PUBLIC_API_KEY` 会被内联进 JS，任何访客都能读出来 | 公开部署时**不要**填你的私钥；让每个用户填自己的 Key，或自建带鉴权的反代 |
| 无服务端、无多用户隔离 | 纯静态站点，谁访问都能用；没有账号体系（原账号后端已停运，只剩游客模式） | 放在内网/加 Basic Auth 反代；或只在本地用 |
| 数据全在浏览器 | 清缓存 = 数据没了；没有服务端备份 | 定期用内置导出功能备份（设置 → 导出），或接 Google Drive 备份（需自备 OAuth 凭据） |
| 插件系统可加载任意 JS | `public/plugins/*/main.js` 直接执行 | 只装自己信任的插件；不要把第三方插件目录整体拷进来 |
| 第三方 API 中转 | 模型请求直连你填的 base URL，若用了不可信中转，对话内容会被中转方看到 | 用官方 API 或自建 new-api 之类 |
| 依赖偏旧 | `next-pwa@5`、`@langchain@0.3` 等；`npm audit` 会有告警 | 后续排期升级；升级前先跑通构建三件套 |
| PWA 全局运行时缓存 | `next.config.ts` 的 `runtimeCaching` 用了 `urlPattern: /^https?.*/`，把**所有 GET 请求**（含第三方 API 的 GET）都纳入 NetworkFirst 缓存；请留意 `NetworkFirst` 默认只处理 GET，POST 的聊天请求不受影响，但 API 响应会被写进浏览器缓存 | 若要更严格：把 pattern 收窄到本站静态资源，或给跨域请求单独配置 `cacheableResponse` |

## 2.5 关于 PWA 缓存的补充说明

上面那条值得单独解释，因为容易被误判成"聊天发不出去"：

- `runtimeCaching` 的条目没有指定 `method`，workbox 路由默认只匹配 **GET**；
- 聊天回复走 POST（流式），所以不会被缓存层拦截；
- 但模型列表、GitHub 探测之类的 GET 响应会进 `offlineCache`，离线时可能拿到过期数据；
- 发布新版本时，`skipWaiting: true` 会让新 SW 立刻接管，个别用户可能短暂拿到新旧混合的 chunk —— 遇到"白屏/样式错乱"先让用户强制刷新。

## 3.5 可选后端（`server/`）的安全边界

`server/` 是**可选**组件：不跑它，前端就是一个纯静态站，没有服务端攻击面。一旦跑起来
（尤其是放到公网），它就是一个真实的账号服务，请按下面几条对待。

### 已经做了的

| 项 | 现状 |
|---|---|
| 口令存储 | `scrypt` + 每用户独立 salt；比较用 `timingSafeEqual` |
| 会话令牌 | 32 字节随机数，**磁盘上只存它的 sha256**；即使 `data/` 目录泄露也拿不到可用令牌 |
| 用户枚举 | 登录失败时"用户不存在"与"口令错"返回**完全相同**的响应 |
| 暴力破解 | `/api/login` 按 IP 限速（默认 10 次失败 / 5 分钟），超限 **429 + Retry-After**；**限流期间口令正确也拒绝** |
| 批量建号 | `/api/register` 同样限速（默认 20 / 5 分钟） |
| 路径穿越 | blob key 白名单正则，拒绝 `..` 与多级路径 |
| 请求体积 | JSON 32 MB、blob 16 MB 上限，超限 413 |
| 数据隔离 | 每个用户一个目录，读写都带 `username` 前缀，跨用户拿不到别人的数据 |

### 你必须自己决定的

- **聊天内容不加密**（按需求如此，为了"方便读取/导出"）。因此**服务器磁盘/备份介质的
  访问控制就是全部保护**——别把 `data/` 放进公开可读的对象存储。
- **`ALLOWED_ORIGINS` 默认是 `*`**。放公网前改成你的前端域名，否则任何站点都能用用户的
  浏览器会话打你的 API（前提是用户已登录且攻击者能诱导其浏览器发请求）。
- **没有邮箱验证与找回密码**。忘了口令就只能在服务器上手工处理（`data/users.json`）。
  自用/邀请制可以接受，开放注册前请想清楚。
- **限流是单进程内存的**：重启清零、多实例各自计数。真要抗分布式爆破得上反向代理层
  （nginx `limit_req`、Caddy）或 Cloudflare。
- **建议前面再挂一层 HTTPS**（Caddy 自动证书最省事）。本服务只监听 HTTP。

### 部署前自查

- [ ] `ALLOWED_ORIGINS` 已收紧到自己的前端域名
- [ ] 前面有 HTTPS（反向代理或 CDN）
- [ ] `data/` 目录权限只给服务账号，且**不在**任何公开可访问的路径下
- [ ] 备份是加密存放的（内容本身不加密，靠介质保护）
- [ ] 若开放注册，考虑在反向代理层再加一道速率限制

## 3. 对外部署检查清单

- [ ] `.env` 里**没有**填入你自己的 API Key（或确认你愿意承担被刷的后果）
- [ ] 站点前面有访问控制（Basic Auth / IP 白名单 / 内网）
- [ ] 页脚保留了 `Powered by Narratium.ai` 署名（许可证要求，见 `docs/handoff/LICENSE-REVIEW.md`）
- [ ] 不会把用户对话/角色卡公开（本应用不收集，但你自建的中转可能记录）
- [ ] 若开启了 Google Drive 备份，OAuth 回调地址填的是你自己的域名

## 4. 上报

本项目为个人维护的开源 fork，没有正式的安全响应流程。发现问题的处理方式：直接开 issue 或在仓库讨论区说明，附复现步骤。
