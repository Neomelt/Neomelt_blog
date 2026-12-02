# 变更日志

记录对读者可感知的变化，以及会影响开发与扩展方式的架构调整。细碎的措辞和内容更新见 `git log`。

版本号仅作本文分节标记，本项目不发布到 npm。

## v2.3.2 — 2026-12-02

### Cloudflare R2 图床迁移

- 搭建自有 Cloudflare R2 图床（`img.neomelt.net`，APAC + Cloudflare Cache Rules 1 年强缓存），将原有 41 个本地图片（13 张正文配图、26 张封面与 2 张背景图）全部迁至图床，`src/assets/` 从约 `6.9 MB` 降至 `332 KB`；同时修复了 RSS 全文输出中本地正文图残留 `__ASTRO_IMAGE_` 占位符的问题。
- 新增 `src/data/media-pool.json` 维护封面与背景图 URL；`BaseHead`、`BlogPost`、`Backdrop`、`Banner`、`content.config.ts` 与 `site.config.ts` 兼容远程图床 URL。
- `scripts/fetch-covers.mjs` 与 `scripts/lock-covers.mjs` 适配本机 PicList HTTP 上传接口（`127.0.0.1:36677/upload`），入池自动裁切上传并登记至 `media-pool.json`（保留 `CREDITS.md` 署名）。

### 右侧栏技术信息

- 新增 `widget/SiteTech` 侧栏模块并挂载到右侧栏底部（完整支持中英文切换），展示驱动框架（Astro）、部署平台（Vercel / 冷备自动切 GitHub Pages）、图片存储（Cloudflare R2）与评论系统（Waline）。

## v2.3.1 — 2026-12-01

### 域名与部署迁移

- 主站域名由 `www.neomelt.cloud` 迁移至 `www.neomelt.net`（`neomelt.net` 308 跳转至 `www.neomelt.net`），注册与 DNS 迁至 Cloudflare（灰云仅 DNS，直连 Vercel）。
- 同步更新全站规范源站（`astro.config.mjs`、`src/consts.ts`）、RSS、`robots.txt`、关于页、友链卡片、中英文文案及 Telegram 同步工作流的默认检查地址。
- Waline 评论后端迁移至 `comments.neomelt.net`，并同步更新 `SECURE_DOMAINS`、`SITE_URL` 及前后端环境变量（详见 [docs/ops-log.md](docs/ops-log.md)）。

### 友链与样式

- 为 MareSera、ysymyth、evil0knight 补齐友链 RSS 订阅地址。
- 正文插图组件 `:::pic`（`.md-pic`）改为左对齐，调整上下间距与图注透明度、行高。

## v2.3.0 — 2026-11-20

### 外观、导航与排版

- 全站切换为浅色无框排版，移除旧版 `anime` 皮肤及阅读设置面板中的皮肤切换项（保留 `SKIN_REGISTRY` 契约以便后续扩展）。
- 首页改为双栏介绍与最新 Telegram 动态并排；文章列表移除卡片缩略图，改为左侧年份 + 书目虚线导引 + 悬浮高亮当前行；`/posts` 新增类型（技术 / 随笔）与分类筛选栏。
- 桌面端（`>= 1100px`）启用左侧常驻导航 `widget/SidebarNav`；右侧栏新增近 12 个月写作频率柱状图 `widget/WritingPulse`，下线日历挂件。
- 扩宽文章阅读栏（`880px`）、正文版心（`82ch`）与正文字号（`1.12rem`）；文章页右侧目录栏新增返回顶部与直达评论按钮。
- 图片灯箱支持滚轮缩放、双指捏合、拖拽平移及长图一键「适应宽度」。

### 性能优化

- **按需懒加载 Waline（首屏减少约 `370 KB`）**：`WalineCounter` 改为约 `1 KB` 的纯 REST 计数请求，首页与列表页不再下载 `343 KB` 的 `waline.umd.js`；文章页通过 `IntersectionObserver` 在滚动接近评论区时才加载脚本与样式。
- **消除重复内联脚本（单页 HTML 减约 `38 KB`，全站减约 `1.1 MB`）**：将 `SearchModal`、`ReaderSettings`、`Header`、`CodeCopyButton`、`Footer` 五处 `define:vars` 内联脚本改为共享可缓存的 ES Module，并在站内导航间复用已加载的搜索索引。
- **资源与渲染减负**：移除未使用的全屏背景插画产物（`dist/_astro/` 减约 `883 KB`）；侧栏头像经 Astro 图片管线压缩为 `92×92` WebP（`36 KB` → 约 `2 KB`）；背景噪点由实时 `<feTurbulence>` 滤镜改为 `180×180` 平铺纹理，降低高分屏滚动重绘开销。

### 修复与文案

- 统一导航与栏目标题为直白命名，统一全站联系邮箱常量为 `SITE_EMAIL`。
- 修复文章页阅读设置「正文宽度」滑块被样式覆盖的问题；升级 `skin:v2` / `layout:v2` 存储键，避免切换明暗模式时被旧存储状态锁死。
- 补全英文词典缺失键，更新架构图与项目文档。

## v2.2.0 — 2026-11-01

- 新增 Markdown 组件：折叠、链接卡片、时间线、标签页、聊天记录等，见操作指南「组件」。
- 新增 Mermaid 图表。
- 论文引用改为 `:::bibref` 写法，不再需要 MDX。
- 新增随笔版式（`type: story`）。
- 从列表进入文章时，标题有过渡动画。
- 新增 `npm run friends:check`；修正 3 个友链订阅地址，移除 2 个失效友链。

## v2.1.6 — 2026-11-01

- 重写封面脚本：按排行榜或标签抓取候选，在预览页挑选后用 `--accept` 入池、`--discard` 丢弃，见操作指南「加封面」。

## v2.1.5 — 2026-10-31

### 论文引用

- 新增 `BibRef` 组件：MDX 文章里的论文标题后跟一个 BibTeX 徽标，鼠标悬停预览、点击固定，可以一键复制；手机上点按打开。用法见操作指南「论文引用」。

### 修复

以下两处只影响 `.mdx` 文章。此前站内没有 MDX 文章，线上尚未出现。

- MDX 文章的 RSS 全文会退回成 MDX 源码：内容层只给 Markdown 预渲染 HTML。现在由 RSS 端点渲染 MDX，图片和站内链接转成绝对地址。
- KaTeX 样式表改为按语法树里有没有公式节点来决定是否加载。MDX 文章原先只要正文出现 `$`（例如代码块里的 shell 提示符）就会加载这份阻塞渲染的样式表。

## v2.1.4 — 2026-10-18

### 音乐播放器

- 清空原有曲目后，将 12 首精选本地音乐登记到侧栏播放器。
- README 与操作指南补充音乐文件和播放器歌单的维护说明。

## v2.1.3 — 2026-09-25

### 文案

- 重写「日常」页的标题说明与部分界面文案，并将页面主标题、面包屑和 SEO 标题统一为“片刻”（v2.3.0 起已恢复为直白的「日常」）。

## v2.1.2 — 2026-09-25

### Telegram 日常页

- 多图消息改为横向媒体预览：首图铺满预览框并按比例裁切，中央显示媒体数量，点击后可在全屏查看器中按原比例浏览和切换同组图片。
- 首张媒体预览优先加载并同步解码，减少进入日常页时的黑色占位闪现。
- Telegram 同步检查覆盖页面配置的全部保留范围（默认 `limit: 0`，不限制条数），范围内的新增、删除和编辑均会触发站点重建。
- 补充 README、插件文档和操作指南，记录媒体展示、`latest.json` 指纹、手动工作流和故障跳过行为。

## v2.1.1 — 2026-09-06

### 外观修复

- 文章卡片在封面缺失时显示渐变面板与文章首字母兜底（优先级：文章 `heroImage` → 封面池 → 渐变兜底）。

## v2.1.0 — 2026-08-29

两条轴对称了：加一个皮肤和加一个排版都降为两步声明，各自有契约测试守护。同时修复一处监听器泄漏、减少资源浪费，并将 `astro check` 清零。

### 架构

- **皮肤声明收口**：`src/skins/index.ts` 的 `SKIN_REGISTRY` 成为唯一声明处，类型、样式引入与契约检查全部由它派生。
- **文章列表 5 种排版拆出组件**：拆分为 `src/arrangements/<name>.css`，加新排版只需两步，组件内排版分支归零。
- 排版层放规则而非 token（因为改的是布局模型而非同布局取值），详见 `src/arrangements/index.ts`。
- 新增 4 条排版契约测试（组件不出现排版名、规则自带作用域、选择器特异性下限、登记表与磁盘一致）；皮肤泄漏检查改为正则。

### 修复

- **修复阅读设置面板事件监听器泄漏**：站内导航不再重复绑定事件。
- **修复英文访客首屏闪烁中文**：翻译脚本由 `<body>` 内联改为打包 deferred module，在首次绘制前完成语言应用。
- 修复 `magazine` 排版首卡因 Astro scoped CSS 作用域不匹配而未生效的规则。

### 性能

- **字体减少 121 KB**：仅引入实际使用的两张 LXGW WenKai 样式表，并改串行 `@import` 为并行加载。
- **全站 HTML 体积由 995 KB 降至 686 KB（gzip）**：529 条翻译不再通过 `define:vars` 内联到每页，改为共享模块。
- **构建产物由 21 MB 降至 17 MB**：文章配图移入 `src/assets/blog/`，消除 `public/` 下未被引用的一份原图复制。

### 工程

- `astro check` 由 18 个 error 清零；新增 `src/env.d.ts` 声明挂在 `window` 上的运行时槽位。
- GitHub Actions 升级到维护中的大版本（checkout v7、setup-node v7、configure-pages v6、upload-pages-artifact v5、deploy-pages v5），并显式开启 `include-hidden-files` 避免 `.nojekyll` 丢失。
- Node 版本要求升级至 22（Astro 7 最低要求）。

### 外观

- 新访客默认使用 `anime` 皮肤与 `feature` 排版（`anime` 皮肤已于 v2.3.0 移除）。
- Header 与页面其余部分使用一致的半透明样式。

## v2.0.0 — 2026-08-27

block / skin 架构：组件库只保留功能实现，视觉切换靠参数化配置与装配文件。详见 `docs/operations.md`。
