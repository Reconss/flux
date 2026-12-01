# navigation（Flux）SEO 实施记录

日期：2026-12-01
对应：Developer item #6 / Architect SEO 方案第 3 节

## 1. 旧版 `flux.html` 处理

**现状**：`flux.html` 是旧版导航页，仍有 Google Fonts 外链、旧域名风险，与首页内容重复。

**处理**：将 `flux.html` 替换为轻量重定向页：
- `meta robots = noindex, nofollow`，避免与首页重复收录
- `link rel=canonical` 指向首页
- `<meta http-equiv="refresh">` + `location.replace('index.html')` 双保险跳转
- `robots.txt` 增加 `Disallow: /flux.html`
- 删除原 66KB 旧页面（含 Google Fonts 外链与重复站点数据）

**说明**：纯静态站点无服务端重写能力，无法发 301；采用 meta refresh + JS + canonical + noindex + robots 组合，作为等效的最佳兜底方案。

## 2. 域名统一与单一来源

**核实过程**：
- 仓库无 README / 部署配置（无 `vercel.json` / `_redirects` / `netlify.toml`）
- git 历史与代码中仅出现 `https://flux-flaxen.vercel.app`（index.html JSON-LD、robots.txt、sitemap.xml）
- 实测 `curl -I https://flux-flaxen.vercel.app/` 连接超时，无法验证是否仍为生产域名

**决策**（经 coordinator 确认）：不猜域名，以占位常量方式实施；正式域名列为待 owner / Architect 决策。

**实施**：
- 新增 `seo-config.json` 作为域名单一来源（当前值为历史值 `https://flux-flaxen.vercel.app/`）
- 新增 `tools/sync-domain.mjs` 把域名同步到 5 处：
  - `index.html`：`canonical` / `og:url` / `twitter:url` / JSON-LD `WebSite.url`
  - `go.html`：`canonical`（页面 noindex）
  - `flux.html`：`canonical`（重定向页 noindex）
  - `sitemap.xml`：`<loc>`
  - `robots.txt`：`Sitemap:` 声明
- `node tools/sync-domain.mjs --check` 为 CI 校验模式，域名不同步时退出码 1

**上线前必须**：由 owner/Architect 确认正式域名 → 修改 `seo-config.json` 的 `siteUrl` → 运行 `node tools/sync-domain.mjs` → 提交。

## 3. `go.html` 跳转页策略

- 已有 `meta robots = noindex, nofollow`，本次加强为 `noindex, nofollow, noarchive`
- 增加 `link rel=canonical` 指向首页
- 主 CTA `<a id="goNow">` 的 `rel` 从 `noopener nofollow` 改为 `noopener noreferrer sponsored`（`go.js` 同步）
- `robots.txt` 保持 `Disallow: /go.html`
- 随机抽查：所有卡片链接指向 `go.html?u=...`（`main.js goUrl()`），`go.html` 的推荐卡/相关站链接也指向 `go.html?u=...`，最终外链由主 CTA 承载并带 sponsored

**说明**：跳转页本身 noindex + robots 禁止抓取，外链权重通过 `sponsored` 明确声明为推荐/广告性质，避免传递不当权重。

## 4. 可抓取分类锚点

- 首页侧边栏分类项全部为 `href="#"` + inline JS，爬虫无法发现分类入口
- 在首页底部新增 `<nav class="seo-cats">`，包含 15 个分类的静态 `<a href="index.html?cat=xxx">` 链接
- `main.js loadFromURL()` 已支持 `?cat=` 参数，链接可正常定位到分类
- 维持单页 sitemap（本仓库无静态分类页）

## 5. 结构化数据与描述统计（P2 建议，本次不批量改）

统计对象：`data.js` + `config.js` 合并后的 769 个站点。

| 指标 | 数值 |
|---|---|
| 站点总数 | 769 |
| 本地真实图标 | 769 / 769（100%，无占位图标） |
| 描述缺失 | 235（30.6%） |
| 描述重复组 | 3 组 / 7 个站点 |
| 描述含"平台" | 56 |
| 描述含"免费" | 35 |
| 描述含"工具" | 28 |
| 描述含"在线观看" | 11 |
| 描述含"出品" | 7（如"OpenAI 出品…"） |
| 重名站点 | 0 |

重复描述示例：
- `动漫番剧在线观看。` × 3
- `The best free Mockups from the Web` × 2
- `Use our FREE photos to tell your story!` × 2

**结构化数据建议**：
- 现有 JSON-LD 仅 `WebSite`，无 `ItemList` / `SoftwareApplication`
- 卡片链接全部指向 `go.html`（noindex），直接在首页给卡片加 `ItemList` + `SoftwareApplication` 的收益有限
- 建议 P2：为每个站点创建静态详情页（`site/<id>.html` 或类似），详情页用 `SoftwareApplication` 结构化数据、包含独立描述与图标；首页用 `ItemList` 引用详情页 URL；详情页外链指向 `go.html?u=...` 并带 `sponsored`
- 建议 P2：补齐 235 个缺失描述，优先按分类生成有区分度的模板并人工抽查；处理 3 组重复描述

## 6. 验收证据（本地）

- `node tools/sync-domain.mjs --check` → `域名同步校验通过`
- `node --check main.js go.js data.js config.js` → 全部通过
- 临时改域名测试：5 个文件全部同步成功，恢复后校验通过
- `flux.html` 重定向页：`noindex` + `canonical` + meta refresh + JS replace 四重保障

## 7. 遗留问题（需 owner / Architect 决策）

1. **正式域名**：`flux-flaxen.vercel.app` 无法访问验证，需确认后改 `seo-config.json` 并运行同步脚本。
2. **301 替代**：纯静态站点无法发真实 301，`flux.html` 采用 meta refresh + JS 跳转。若部署平台支持重写规则，建议补真 301。
3. **P2 结构化数据 / 描述去重**：本次未批量修改 769 条站点数据，建议后续按第 5 节方案实施。
