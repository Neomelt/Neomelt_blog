# Neomelt Blog

基于 Astro 7 的个人静态博客。

- **主站**：https://www.neomelt.net （Vercel）
- **冷备**：https://neomelt.github.io/Neomelt_blog/ （GitHub Pages）
- **图床**：https://img.neomelt.net （Cloudflare R2 + 边缘缓存）
- **文档入口**：日常维护见 [docs/operations.md](docs/operations.md)，版本变更见 [CHANGELOG.md](CHANGELOG.md)，仓库外配置变更（Cloudflare / Vercel / GitHub 设置等）记在 [docs/ops-log.md](docs/ops-log.md)。

## 架构概览

![Neomelt Blog 架构图](docs/architecture/diagram.png)

图源为自包含 SVG 页面 [docs/architecture/diagram.html](docs/architecture/diagram.html)。修改后用浏览器打开该文件，点右上角 `⋯` → `🖼️ PNG` 即可重新导出 `diagram.png`。

站点采用构建期 `registry + slots` 装配（非运行时插件）：

- `src/blocks/` 只实现组件功能（当前 `registry.ts` 登记 16 个可放区域的 block）
- `src/skins/` 只声明 CSS token（当前仅保留 `minimal` 皮肤，契约支持扩展）
- `src/arrangements/` 只声明文章列表的 5 种排版规则（默认 `list`）
- `src/site.config.ts` 负责把 block、皮肤与排版装配到页面区域

构建期从 `src/content/blog/` 生成文章、归档、标签、系列、RSS、sitemap 与全文搜索索引；同步抓取公开 Telegram 频道生成 `/log` 与 `/log/latest.json`（每小时由 `.github/workflows/telegram-log.yml` 对比指纹按需重建），并聚合友链 RSS 生成 `/friend-circle.json`、本地化友链头像到 `public/avatars/`。客户端仅承担主题、语言、阅读设置、搜索、图片灯箱与按需懒加载的 Waline 评论（`comments.neomelt.net`）。

## 目录结构

```text
.
├── .github/workflows/       # Pages 部署、CI 检查、Telegram 频道定时同步
├── docs/
│   ├── architecture/        # 架构图源 (.html) 与导出图 (.png)
│   ├── operations.md        # 操作指南：发文、封面、组件、外观与契约
│   └── ops-log.md           # 仓库外运维记录（Cloudflare / Vercel / GitHub 等）
├── plugins/telegram-log/    # Telegram 频道抓取、媒体本地化与时间线组件
├── public/                  # 原样静态资源（字体、头像缓存、本地音频、第三方脚本）
├── scripts/                 # 发文、封面抓取、友链体检与 frontmatter 补齐脚本
├── src/
│   ├── arrangements/        # 5 种文章列表排版 CSS 与登记表
│   ├── assets/              # 站点级小图（avatar / cover-og）与封面/背景署名 CREDITS.md
│   ├── blocks/              # 按接口形状分目录的组件库与 registry.ts
│   ├── components/          # 非 block 体系组件（BaseHead、SearchModal、Region）
│   ├── content/blog/        # 博客 Markdown / MDX 正文
│   ├── data/                # 友链、R2 封面/背景清单（media-pool.json）、歌单与阅读设置
│   ├── i18n/                # 中英文 UI 字典（打包为共享 ES Module）
│   ├── layouts/             # BaseLayout / BlogPost / PolicyPage
│   ├── pages/               # 路由页面与 api/search.json、rss.xml 等端点
│   ├── scripts/             # 文章页交互脚本（标签页、复制、BibTeX、Mermaid）
│   ├── skins/               # 皮肤 token 与 SKIN_REGISTRY
│   ├── styles/              # global.css 与 md-components.css（仅消费 token）
│   ├── types/               # 布局与站点类型定义
│   ├── utils/               # 工具函数与 remark / rehype 插件
│   ├── consts.ts            # 全局常量（SITE_TITLE / SITE_ORIGIN / SITE_EMAIL 等）
│   ├── content.config.ts
│   ├── env.d.ts
│   └── site.config.ts       # 站点装配入口
├── tests/                   # 单元测试与皮肤 / 排版契约检查
├── astro.config.mjs
├── CHANGELOG.md
└── package.json
```

## 常用命令

**需要 Node 22**（Astro 7 拒绝在 Node 20 上启动）。仓库根目录有 `.nvmrc`，执行 `nvm use` 即可。

| 命令 | 作用 |
| :--- | :--- |
| `npm run dev` | 本地开发服务器 |
| `npm run build` | 生产构建（输出 `dist/`） |
| `npm run preview` | 本地预览构建产物 |
| `npm run test` | 运行 Vitest 单测与皮肤 / 排版契约测试 |
| `npx astro check` | 类型检查（应保持 0 error） |
| `npm run new` | 交互式创建文章并生成 frontmatter（支持 `--title`、`--type story` 等参数） |
| `npm run watch:frontmatter` | 监听 `src/content/blog/`，为缺失 frontmatter 的文章自动补齐 |
| `npm run covers` | 抓取 Pixiv 封面候选到 `.cover-inbox/`（`--review` 预览，`--accept` 入池） |
| `npm run covers:lock` | 为缺少封面的文章自动分配封面 |
| `npm run friends:check` | 检查友链可访问性、TLS 证书剩余天数与 RSS 订阅状态 |

## 内容约定速查

- **文章与插图**：正文放 `src/content/blog/`；正文配图、封面池与背景图统一托管在 Cloudflare R2 图床 `https://img.neomelt.net/`（通过本机 PicList 自动转 85% WebP、去 EXIF 并按 `{Y}/{m}/{md5}` 归档，封面与背景索引见 `src/data/media-pool.json`）。仅头像、字体、音频等需要固定同源 URL 的小文件放 `public/`。
- **随笔与隐藏**：frontmatter 加 `type: story` 切换为居中标题与首行缩进版式；加 `hidden: true` 可隐藏文章且不生成公开页。
- **正文扩展**：支持 GitHub Alert、`remark-directive` 组件（折叠、时间线、标签页、论文引用等）、Mermaid 图表，以及 `@[video](...)` / `@[youtube](...)` / `@[bilibili](...)` 视频嵌入。详细写法见 [docs/operations.md](docs/operations.md#写文章时能用的)。
- **Telegram 日常页 & 本地音乐库**：`/log` 通过 `src/site.config.ts` 的 `telegramLog` 配置（详见 [plugins/telegram-log/README.md](plugins/telegram-log/README.md)）；音乐播放器 `widget/MusicPlayer` 按需挂入侧栏区域即可启用，歌单见 `src/data/playlist.ts`（详见 [docs/operations.md](docs/operations.md#本地音乐库)）。

## 致谢

- 架构图模板与导出工具改自 [Cocoon AI Architecture Diagram Skill](https://github.com/Cocoon-AI/architecture-diagram-generator)（MIT License）。
- 正文组件、随笔版式、文章过渡与友链体检思路参考自 [纸鹿摸鱼处](https://github.com/L33Z22L11/blog-v3)（MIT License）。
