# 操作指南

记录日常发文、封面、Telegram 同步、外观调整与组件扩展的实操步骤。架构约束见文末「组件契约」。

## 环境

**必须使用 Node 22**（Astro 7 拒绝在 Node 20 上启动）。`package.json` 的 `engines` 与 GitHub Workflows 均锁定为 22。

```bash
cd ~/Neomelt_blog && nvm use   # 读取 .nvmrc 切到 Node 22
npm run dev
```

## 架构速览

站点是 Astro 7 静态构建，输出 30 个静态路由页面、共享 hash JS/CSS 模块、优化图片，以及搜索索引、RSS、sitemap、友链动态和日常指纹。客户端不重渲染正文，仅运行主题、i18n、阅读设置、搜索、图片灯箱与按需懒加载的 Waline 评论。

- `src/blocks/registry.ts`：登记 16 个可放进页面区域的 block（含桌面常驻左栏 `widget/SidebarNav`、写作频率柱状图 `widget/WritingPulse`、`widget/BlogStats`、`widget/TagCloud`、`widget/SiteTech`、`behavior/ImageLightbox` 等）。固定 chrome、全局行为和依赖页面数据的组件（如 `TableOfContents`）由 layout / page 直接挂载。
- `src/skins/index.ts`：皮肤名与 `theme-color` 登记表，token 位于 `src/skins/<name>/tokens.css`。当前仅保留 `minimal` 皮肤，契约支持扩展新皮肤。
- `src/arrangements/index.ts`：文章列表排版的 5 种样式登记表，规则位于 `src/arrangements/<name>.css`，默认 `list`。
- `src/site.config.ts`：将 block、默认皮肤和排版装配到页面区域。桌面端（`>= 1100px`）由 `asideStart` 的 `SidebarNav` 接管导航并隐藏顶部 `#site-header`，窄屏回退到顶栏。
- `src/consts.ts`：集中维护 `SITE_TITLE`、`SITE_ORIGIN`（`https://www.neomelt.net/`）、`SITE_EMAIL` 与 `SITE_START_DATE`。
- `src/assets/`：仅保留站点级小图（`avatar.jpg`、`cover-og.png`、`cover.svg`）与 `covers/`、`banner/` 下的 `CREDITS.md` 署名文件；文章正文配图、封面池与背景图统一托管在 Cloudflare R2 图床 `https://img.neomelt.net/`（封面与背景图索引见 `src/data/media-pool.json`）。
- `src/i18n/ui.ts`：中英文词典打包为共享 ES Module，不再内联到每页 HTML。

完整结构见 [architecture/diagram.html](architecture/diagram.html) 与同目录 PNG。

### 列表展示与封面池职责

当前 `PostCard.astro` 为纯文字列表行，且博文默认不再配置单独的 `heroImage`（社交分享图统一回退至本地 `src/assets/cover-og.png`）。封面抓取/锁定脚本（`npm run covers` / `covers:lock`）与 `src/data/media-pool.json` 保留备用；若某篇文章需定制分享图，在 frontmatter 填 `heroImage: "https://img.neomelt.net/..."` 即可；后续若恢复列表封面，在 `PostCard.astro` 重新渲染 `.post-cover` 即可复用现有 `arrangements/*.css`。

---

## 本地音乐库

`widget/MusicPlayer` 已在 `src/blocks/registry.ts` 登记，按需加入 `src/site.config.ts` 的侧栏区域即可启用。曲目配置在 `src/data/playlist.ts`，音频文件放在 `public/music/library/`。

```bash
cp ~/Music/歌曲名.mp3 public/music/library/
```

```ts
{
  title: "歌曲名",
  artist: "歌手",
  src: "/music/library/歌曲名.mp3",
}
```

显示顺序即 `PLAYLIST` 顺序。删歌时同步删除 `public/music/library/` 对应文件，再跑 `npm run build` 检查。注意该目录音频会进入 Git 历史并作为公开静态资源分发。

---

## Telegram 日常页

`/log` 在构建时抓取公开 Telegram 频道（`t.me/s/<频道名>`），在 `src/site.config.ts` 配置：

```ts
export const telegramLog = {
  channel: "yohakunite", // 公开频道用户名，不带 @；设为空字符串关闭功能
  limit: 0, // 0 = 保留全部公开历史；正数 = 仅保留最新 N 条
  timeZone: "Asia/Shanghai",
};
```

- 本地临时切换频道可用环境变量 `TELEGRAM_LOG_CHANNEL` 覆盖（仅影响构建）。
- 图片在构建时下载并压缩至 `public/log-media/`，多图消息合成预览框，点击进入全屏缩放灯箱。
- `.github/workflows/telegram-log.yml` 每小时对比线上 `/log/latest.json` 指纹与频道内容：窗口内有新增、删除或编辑时分别触发 Vercel Deploy Hook 与 GitHub Pages 重建（仅浏览/点赞变化不触发；抓取失败跳过本轮）。

手动检查或触发同步：

```bash
node plugins/telegram-log/bin/check.mjs \
  --state https://www.neomelt.net/log/latest.json
gh workflow run "Telegram log refresh" --ref master
```

独立接口与限制见 [plugins/telegram-log/README.md](../plugins/telegram-log/README.md)。

---

## 友链体检

```bash
npm run friends:check
```

检查 `src/data/friends.ts` 中每个友链的 HTTP 状态、TLS 证书剩余天数、订阅可用性与最近更新时间。站点不可达或证书不足 14 天时退出码为 1。

- `ECONNRESET` / `timeout` 先换网络复测，排除本机网络问题。
- 订阅 404 时，去对方首页 `<head>` 查 `<link rel="alternate">` 获取真实订阅地址。

---

## 发文章

```bash
npm run new           # 交互式创建带 frontmatter 的 md（默认不写 heroImage）
```

常用参数：`--title`、`--slug`、`--desc`、`--tags`、`--category`、`--series`、`--pinned`、`--hidden`、`--type`（`tech` / `story`）、`--hero`、`--pubDate`、`--dry-run`。已有文章缺失 frontmatter 可用 `npm run watch:frontmatter` 自动补齐（不覆盖已有头信息）。

### 随笔版式

在 frontmatter 加 `type: story`（或新建时传 `--type story`）切换为居中标题与段落首行缩进。修改已有文章的 `type` 时，顺手写入 `updatedDate`（取 `git log --follow -1 --format=%aI -- <文件>`），避免“更新于”变成这次改版式的日期。

---

## 图床与封面管理

- **正文配图**：通过本机常驻的 `piclist.service`（监听 `127.0.0.1:36677`）上传至 Cloudflare R2（`https://img.neomelt.net/{Y}/{m}/{md5}.webp`，自动转 85% WebP、去 EXIF、跳过 `.svg`/`.gif`/`.webp`），在文章中直接写外链 Markdown 即可。
- **封面与背景池**：图床 URL 登记在 `src/data/media-pool.json`，署名记录保留在 `src/assets/covers/CREDITS.md` 与 `src/assets/banner/CREDITS.md`。

### 抓取与入池

```bash
npm run covers -- --ranking daily --take 8        # 排行榜：daily / weekly / monthly，可用 --date YYYYMMDD
npm run covers -- --search "<标签>" --take 8       # 按 Pixiv 标签抓取
npm run covers -- --review                        # 生成并打开 .cover-inbox/index.html 预览页
npm run covers -- --accept 148682428 147803538    # 裁成 1200×630 经 PicList 上传 R2、更新 media-pool.json 与署名并分配封面
```

- 候选图下载到 `.cover-inbox/`（不进 Git），默认过滤宽度 ≥1200 的横向全年龄单图，按作品 ID 去重；也支持直接传作品 ID 或 `--from covers.txt`。
- 执行 `--accept` 前需确保本机 `piclist.service` 正在运行（可通过 `PICLIST_UPLOAD_URL` 覆盖上传接口地址）。
- 常用选项：`--take 1–50`（默认 6）、`--concurrency 1–6`（默认 3）、`--accept --banner <ID...>`（保留原比例上传为背景图入池）、`--discard <ID...>`（删除候选并写入 `discarded.txt` 避免后续重复抓）、`--clean`（清理已入池副本）。
- **换掉某张封面**：从 `src/data/media-pool.json` 删除对应 ID，下载并 `--accept <新ID>`，或者执行 `npm run covers:lock` 自动补配。
- **版权提示**：`src/assets/covers/CREDITS.md` 记录所有插画署名与原链。当前仓库为 public；若转为 private，GitHub Pages 需要 GitHub Pro，Vercel 不受影响。

---

## 写文章时能用的

### 提示框（GitHub Alerts）

```markdown
> [!NOTE]
> 普通说明。

> [!TIP]
> 建议。

> [!WARNING]
> 警告。
```

支持 `NOTE`、`TIP`、`IMPORTANT`、`WARNING`、`CAUTION` 五种，其余保持普通引用。

### 系列文章

frontmatter 填写非空 `series`（如 `series: "网络与远程访问"`）即自动归组，文章底部显示“第 N / M 篇”与系列目录，`/series` 列出所有系列。系列内按发表时间从早到晚排序。

### 表格、代码块与分享图

宽表格、代码块与数学公式自动包一层横向滚动容器；`heroImage` 在构建时自动裁切为 `1200×630` JPEG 分享图。

### 组件

基于 `remark-directive`，仅用于 `.md` 文章（`.mdx` 未测试）。`:` 为行内，`::` 为单行，`:::` 包裹块级正文。

行内：

| 组件 | 写法 |
| :--- | :--- |
| 按键 | `:kbd[Ctrl+Shift+P]` |
| 悬停提示 | `:tip[术语]{tip="解释"}` |
| 防剧透 | `:blur[剧透内容]` |
| 徽章 | `:badge[新]{type="tip"}`（`info` / `tip` / `warning` / `danger`） |
| 复制 | `:copy[npm run build]` |

单行：

```md
::link-card{url="https://example.com" title="标题" desc="描述" icon="https://example.com/icon.png"}
```

块级：

```md
:::folding{title="点开看" open}
内容
:::

:::timeline
- **2024-08** 博客上线
- **2026-11** 加上组件
:::

:::card-list
- 第一张卡片
- 第二张卡片
:::

:::quote{cite="鲁迅"}
其实地上本没有路。
:::

:::poetry{title="静夜思" author="李白"}
床前明月光，
疑是地上霜。
:::

:::pic[图片说明]
![alt](https://img.neomelt.net/2026/12/example.webp)
:::

:::pic[长图或手机竖屏截图可加 collapse 默认收起]{collapse}
![alt](https://img.neomelt.net/2026/12/tall-screenshot.webp)
:::

:::chat{me="Neomelt"}
- 2026-11-01 03:00
- 朋友：在吗
- Neomelt: 在
:::

::::tabs
:::tab[npm]
`npm i`
:::
:::tab[pnpm]
`pnpm add`
:::
::::
```

- 嵌套时外层需多加一个冒号（如 `::::tabs`）。
- `folding` 标题也可写为 `:::folding[标题]`；`timeline` 每项开头粗体为时间；`chat` 按「名字：内容」书写，`me` 指定者靠右，无名字视为系统消息。
- 拼错或未注册的组件名按原文输出。

### 论文引用

标题后显示 `BibTeX` 徽标，悬停预览、点击固定并支持复制：

````md
:::bibref{title="AerialVLN: Vision-and-Language Navigation for UAVs" url="https://arxiv.org/abs/2308.06735"}

```bibtex
@inproceedings{liu2023aerialvln,
  title={AerialVLN: Vision-and-Language Navigation for UAVs},
  year={2023}
}
```

:::
````

`url` 可省略；需独占一行，置于列表项内时保持与列表文字对齐缩进。

### 视频与 Mermaid 图表

视频快捷嵌入（渲染为响应式 iframe）：

```md
@[video](https://www.youtube.com/watch?v=M7lc1UVf-VE)
@[youtube](M7lc1UVf-VE)
@[bilibili](https://www.bilibili.com/video/BV1xx411c7mD)
```

Mermaid 图表（仅含图表的页面按需加载，约 160 KB gzip；语法错误或 RSS 中回退为源码）：

````md
```mermaid
flowchart LR
  手机 -->|Tailscale| 家里的电脑 --> NAS
```
````

修改 `src/utils/` 下的 Markdown 插件后，本地执行 `npm run build -- --force` 清缓存重建。

---

## 外观与阅读设置

访客偏好存于 localStorage：`theme`（明暗）、`layout:v2`（文章列表排版）、`skin:v2`（皮肤）与 `reader-prefs`（字号、行高、正文宽度）。

桌面端（`>= 1100px`）由左侧 `SidebarNav` 底部入口打开阅读设置面板（`chrome/ReaderSettings`），窄屏由顶栏按钮打开。当前面板配置在 `src/data/reader-settings.ts` 中，包含字号、行高、正文宽度、语言与文章列表排版（排版选项由 `LAYOUTS` 自动派生；皮肤切换控件已于 v2.3.0 随单皮肤收敛移除）。

| 轴 | 可选值 | 声明处 |
| :--- | :--- | :--- |
| skin | `minimal`（唯一内置，可扩展） | `src/skins/index.ts` |
| layout | `list`（默认）/ `grid` / `feature` / `magazine` / `timeline` | `src/arrangements/index.ts` |
| 明暗 | `system`（默认）/ `light` / `dark` | 无需声明 |

修改默认值在 `src/site.config.ts` 的 `siteLayout`。

### 调整与新增皮肤

视觉参数位于 `src/skins/<skin>/tokens.css`。常用 token：

| token | 作用 |
| :--- | :--- |
| `--accent` | 主点缀色（需保证链接对底色对比度 ≥ 4.5:1） |
| `--paper-grain-opacity` | 平铺背景纹理不透明度（`0` 为关闭） |
| `--prose-width` | 正文版心宽度（默认 `82ch`，可被阅读设置滑块覆盖） |
| `--list-item-surface` | `transparent` 为分隔线列表，`var(--bg-card)` 为卡片 |
| `--aside-width` / `--rail-width` | 文章页与常规页侧栏宽度 |

新增皮肤：

```bash
# 1. 复制 token 表并改值（不得增删 token 名称）
cp -r src/skins/minimal src/skins/sepia

# 2. 在 src/skins/index.ts 的 SKIN_REGISTRY 增加一行 theme-color
#    sepia: { light: "#f4ecd8", dark: "#2b2620" },
```

类型与样式引入由 `SKIN_REGISTRY` 自动派生；若希望访客在阅读设置面板手动切换皮肤，还需在 `src/data/reader-settings.ts` 中加回皮肤控件并在 `src/i18n/ui.ts` 补齐 `skin.<name>` 译文。

### 新增文章列表排版

在 `src/arrangements/` 新增 `<name>.css`，并在同目录 `index.ts` 的 `LAYOUTS` 数组中加入名称（面板选项与样式引入自动派生）。

排版层放布局规则而非 token。`tests/arrangements/arrangements.test.ts` 强制要求：选中卡片的选择器必须包含 `.post-list`（写成 `html[data-layout="x"] .post-list .post-card`），以保证特异性高于 `PostCard` 自身的 `.post-card:last-child[data-astro-cid-...]`（0,3,0）。

---

## 添加组件与区域装配

仅适用于可放进区域且不依赖页面专属数据的 block（当前 `src/blocks/registry.ts` 共登记 15 个）。Header、Footer、ReaderSettings、CodeCopyButton、WalineCounter 由布局固定挂载，`view/` 及需要页面数据的组件（如 `TableOfContents`）由页面直接引入。

1. 在 `src/blocks/<目录>/` 新建组件，仅消费 `var(--x)`，不得写 `data-skin="..."` 分支。
2. 在 `src/blocks/registry.ts` 注册名称与组件。
3. 在 `src/site.config.ts` 的 `regions` 中填入名称或 `{ use, props, skins }`。

目录按**接口形状**划分：

| 目录 | 有 slot | 数据来源 | 挂载方式 |
| :--- | :--- | :--- | :--- |
| `surface/` | 有 | 视觉参数 | 任意位置包裹内容 |
| `widget/` | 无 | 自主查询 | `site.config.ts` 区域数组 |
| `view/` | 无 | 页面显式传参 | 页面代码 |
| `chrome/` | 无 | 配置 | `BaseLayout` 具名 slot |
| `decor/` | 无 | 视觉参数 | `backdrop` / `floating` 层 |
| `behavior/` | 无可见输出 | 无 | 挂载一次全局生效 |

页面区域顺序（从后往前）：`backdrop` → 页面内容 → `masthead` → `asideStart` / `asideEnd`（左右双侧栏，哪边非空哪边成列）→ `floating`。

配置中可用 `skins` 限定 block 仅在特定皮肤下显示（需为 `SKIN_REGISTRY` 中已登记的皮肤名）：

```ts
{ use: "decor/Backdrop", props: { imageIndex: 0, blur: 2 }, skins: ["minimal"] }
```

该节点仍会在构建期输出，并由 CSS 按 `data-skin` 切换显隐，避免运行时切换皮肤时缺失 DOM。

---

## 组件契约

以下三条由 `tests/skins/skins.test.ts` 强制守护：

1. **所有皮肤必须定义完全相同的 token 集合**：只能改取值，不能单边增删名称。
2. **禁止孤立 token**：定义但全站无人读取的 token 会令测试失败。
3. **`src/blocks/**` 内禁止出现皮肤名**：组件行为差异应通过 token 控制（例如组件读 `var(--card-hover-lift)`，不同皮肤各自取值），而不是在皮肤层覆盖组件内部类名。

`--*-rgb` 系列必须保持裸通道三元组格式（如 `58, 103, 166`），供全站 `rgba(var(--*-rgb), a)` 消费。

---

## 提交前检查

```bash
npx astro check    # 类型检查：0 error / 0 warning
npx vitest run     # 单测 + skin / arrangement 契约测试
npm run build      # 生产构建（30 页）
```
