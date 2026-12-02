# 运维日志

记录仓库外部的配置变更（Cloudflare / Vercel / GitHub 仓库设置 / 旧 DNSPod 等）。这些改动不体现在代码 diff 里，统一在这里留痕。

## 2026-12-02 搭建 Cloudflare R2 图床（`img.neomelt.net`）并迁移博客图片

**背景**：博客文章配图、封面池与背景图此前直接存放在仓库 `src/assets/` 下（约 6.6 MB），且正文本地图在 RSS 全文输出里存在 `__ASTRO_IMAGE_` 占位符问题。借助刚迁入 Cloudflare 的 `neomelt.net` 域名，搭建自有 R2 图床兼作博客与 Obsidian 通用外链。

**变更清单（仓库外）**：

| 位置 | 变更 |
| :--- | :--- |
| Cloudflare R2 | 新建 Bucket `neomelt-img`（APAC），关闭 `r2.dev` 公开地址；Custom Domain 绑定 `img.neomelt.net`（自动配置 DNS 与 HTTPS） |
| Cloudflare Cache Rules（`neomelt.net`） | 新增规则 `Cache img.neomelt.net`：`Hostname equals img.neomelt.net` → `Eligible for cache`，Edge TTL 与 Browser TTL 均覆盖为长缓存（`max-age=31536000`），命中边缘缓存不消耗 R2 Class B 读取额度 |
| Cloudflare R2 API Token | 新建最小权限 Account API Token `piclist-img`（仅 `neomelt-img` 桶的 `Object Read & Write`） |
| 本机 PicList（Arch + Hyprland） | 安装 `piclist-bin`，配置 AWS S3 对接 R2（`s3ForcePathStyle=true` + 禁用 URL 桶前缀）；图片处理开启 85% 自动转 WebP、移除 EXIF、跳过 `.svg`/`.gif`/`.webp`、自定义命名 `{Y}/{m}/{md5}`；通过 `~/.local/share/applications/piclist.desktop` 与 `~/.config/systemd/user/piclist.service` 注入 `--password-store=gnome-libsecret` 并随 `graphical-session.target` 静默常驻，监听 `36677` 上传接口 |

**仓库内变更**：

- 批量上传全部 41 个本地图片（13 张正文配图 + 26 张封面 + 2 张背景图）至 `https://img.neomelt.net/2026/12/`，删除对应本地二进制文件（保留 `CREDITS.md` 署名）
- 新增 `src/data/media-pool.json` 维护封面池与背景图 URL；更新 `content.config.ts`、`BaseHead.astro`、`BaseLayout.astro`、`BlogPost.astro`、`site.config.ts`、`Backdrop.astro`、`Banner.astro`、`utils/cover.ts` 兼容远程图床 URL
- 更新 `scripts/fetch-covers.mjs` 与 `scripts/lock-covers.mjs`：当 `src/data/media-pool.json` 存在时，`--accept` 自动经本机 PicList Server 上传并写入清单与文章 frontmatter

**验证**（2026-12-02）：

- `curl -sD - -o /dev/null https://img.neomelt.net/2026/12/ee650c4ba987a0319e54fb8e468a7767.webp` 返回 `HTTP/2 200`、`content-type: image/webp`、`cache-control: max-age=31536000`、`cf-cache-status: HIT`
- `npm test` 102/102 通过，`node scripts/lock-covers.mjs --dry-run` 15/15 锁定无漂移，`npm run build` 构建 30 页通过，且 `dist/rss.xml` 零 `__ASTRO_IMAGE_` 残留

---

## 2026-11-30 ~ 2026-12-01 主站与评论后端域名迁移（`neomelt.cloud` → `neomelt.net`）

**背景**：腾讯云注册的 `neomelt.cloud` 将在一个月后到期，`.cloud` 注册局批发价偏高（续费约 ¥169/年），且无国内 ICP 备案需求。决定趁体量尚小时切换至成本价更低、通用兼容性与 `.com` 持平的 `.net` 后缀。

**变更清单（仓库外）**：

| 位置 | 变更 |
| :--- | :--- |
| Cloudflare Registrar | 新注册 `neomelt.net`（成本价 `$11.86/年`，首年与续费同价） |
| Cloudflare DNS（`neomelt.net`） | 新增 CNAME：`@`、`www` → `586483cfd7e19750.vercel-dns-017.com`；`comments` → `comments-db` 专属 CNAME。**全部关闭代理（灰色 `DNS only`）**，避免与 Vercel 证书校验冲突及国内绕路 Cloudflare 免费节点 |
| Vercel `blog` 项目 → Domains | 新增 `www.neomelt.net`（Production）与 `neomelt.net`（308 → `www.neomelt.net`） |
| Vercel `blog` 项目 → Env | `PUBLIC_WALINE_SERVER_URL` → `https://comments.neomelt.net` |
| Vercel `comments-db` 项目 → Domains | 新增 `comments.neomelt.net`（Production）；过渡期暂保留 `comments.neomelt.cloud` |
| Vercel `comments-db` 项目 → Env | `SECURE_DOMAINS` 更新为 `www.neomelt.net,neomelt.net,comments.neomelt.net,www.neomelt.cloud,neomelt.cloud,comments.neomelt.cloud,neomelt.github.io`；`SITE_URL` 更新为 `https://www.neomelt.net`，并 Redeploy |
| GitHub 仓库 Secret | `PUBLIC_WALINE_SERVER_URL` → `https://comments.neomelt.net`（GitHub Pages 构建链路） |
| Vercel 账号整理 | 注销误建的空白 Google 登录账号，将原绑 QQ 邮箱的主账号主邮箱切换为 Gmail，并绑定 Google / GitHub 登录与 2FA |

**仓库内对应提交**：`ebe6e19`（站点源站 / RSS / robots）、`1d427b5`（页面链接 / 友链卡片 / i18n）、`aace950`（`telegram-log.yml` 默认状态地址）。

**验证**（2026-12-01）：

- 不挂代理直连 `https://neomelt.net` 正常 308 跳转至 `https://www.neomelt.net`，HTTPS 证书生效
- `comments-db` 更新 `SECURE_DOMAINS` / `SITE_URL` 并 Redeploy 后，新域名文章页历史评论与阅读计数恢复正常

**过渡期待办**（旧域名约 1 个月后到期）：

1. ✅ 2026-12-01 已完成：在 Vercel `blog` 项目 → Domains 将 `www.neomelt.cloud` 与 `neomelt.cloud` 均设为 308 永久重定向至 `www.neomelt.net`，到期前旧链接、旧头像与旧 RSS 平滑过渡。
2. 确认腾讯云控制台已关闭 `neomelt.cloud` 自动续费，保留解析记录至自然过期。
3. ✅ 2026-12-01 已完成：已通过邮件、友链评论区与 GitHub 通知全部 10 位挂有旧域名的友链邻居更新主站链接、头像与 RSS；已更新 GitHub 个人资料主页链接。
4. 旧域名过期后：从 `comments-db` 的 Domains 与 `SECURE_DOMAINS` 清理 `*.neomelt.cloud`；按需在 `comments-db` 的 Vercel WAF 规则中为 `comments.neomelt.net` 同步补配封禁策略。

---

## 2026-07-18 评论后端迁移至自定义域名（修复大陆无法访问）

**问题**：Waline 评论后端原地址 `comments-db-one.vercel.app`，`*.vercel.app` 域名在大陆被 DNS 污染/SNI 阻断，导致不挂代理时评论区无法加载（主站正常，因为走自定义域名）。

**修复**：给评论后端绑定自定义域名，绕开对 `vercel.app` 的域名级封锁（GFW 封的是域名，不是 Vercel 的 Anycast IP）。

具体变更（均在仓库外）：

| 位置                                | 变更                                                                            |
| ----------------------------------- | ------------------------------------------------------------------------------- |
| Vercel `comments-db` 项目 → Domains | 新增 `comments.neomelt.cloud`（Production）                                     |
| DNSPod `neomelt.cloud`              | 新增 CNAME：`comments` → `9d62719f6da5d6ea.vercel-dns-017.com`（项目专属值）    |
| GitHub 仓库 secret                  | `PUBLIC_WALINE_SERVER_URL` → `https://comments.neomelt.cloud`（Pages 构建链路） |
| Vercel 前端项目 env                 | `PUBLIC_WALINE_SERVER_URL` → 同上，并 Redeploy                                  |

代码零改动：serverURL 完全来自 `PUBLIC_WALINE_SERVER_URL` 环境变量（当时在 `src/components/`，v2.0.0 架构调整后移至 `src/blocks/view/Comments.astro` 与 `src/blocks/behavior/WalineCounter.astro`）。

**验证**（2026-07-18）：

- `www.neomelt.cloud` 与 `neomelt.github.io/Neomelt_blog/` 页面内联的 serverURL 均为新域名
- 新域名 API 带前端 Origin 请求返回 `{"errno":0,...}`，管理后台路径 200
- 旧地址 `comments-db-one.vercel.app` 仍保留为别名，未删除

**遗留待办**：

1. ✅ 2026-07-25 已配置：`SECURE_DOMAINS=neomelt.cloud,www.neomelt.cloud,comments.neomelt.cloud,neomelt.github.io`（含镜像域，见下一条日志的部署过程）。生效验证：四个白名单 Origin 均 200；伪造 Origin 与无 Origin/Referer 的直连均 403；`/ui/` 可达。浏览器同源请求靠 Referer 兜底放行。若本地 `npm run dev` 评论区 403，往值里追加 `localhost` 即可。
2. ✅ 2026-07-25 已决策：**维持单入口**。apex 308 → www，唯一生产源为 Vercel；GitHub Pages 镜像不绑自定义域名，仅作 `neomelt.github.io/Neomelt_blog/` 冷备（Actions 持续自动部署），Vercel 长时间故障时手动分发该地址。理由：流通链接全是 www，裸域镜像保护不了它们，双入口只增加维护面（GH 构建 base 路径、CNAME、版本时差、SECURE_DOMAINS 多一项）；将来若真要高可用，升级路径是 Vercel 前套 Cloudflare，而非 apex 分流。文章已加更新注记。

## 2026-07-25 评论后端部署源重建（修复孤儿部署）

**问题**：配置 SECURE_DOMAINS 时发现 Vercel `comments-db` 项目 Redeploy 报
"The provided GitHub repository can't be found"——当初 vercel.com/new 建项目时
生成的 GitHub 源仓库已被删除，项目成了孤儿部署：线上服务正常，但**永远无法产生
新部署**，任何配置变更（环境变量、版本升级、换库）都被堵死。

**修复**：

| 步骤       | 内容                                                                                                                                                                          |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 重建源仓库 | 新建私有仓库 `Neomelt/comments-db`，按官方模板 `walinejs/waline/example` 重建（index.cjs + vercel.json + package.json 等 6 文件），`@waline/vercel` 钉 `1.41.3` 不用 `latest` |
| 重新关联   | Vercel 项目 Settings → Git → Connect `Neomelt/comments-db`                                                                                                                    |
| 触发部署   | 关联后未自动触发，向 main 推空提交触发，构建成功                                                                                                                              |

**验证**（2026-07-25）：SECURE_DOMAINS 随新部署生效（矩阵见待办 #1）；评论数据在
数据库中不受部署影响。注意这次部署实质是服务端升级到 1.41.3（原版本因源丢失不可
考，仅知同为 thinkjs 4 世代）；如有异常，Vercel Deployments 里 Promote 上一个部署
即可回滚。今后升级方式：改仓库里 package.json 的版本号并 push。

## 2026-08-22 评论区垃圾广告 IP 封禁（Vercel WAF）

**问题**：`150.251.158.99`（AS26383 Baxet Group，东京机房 VPS）于 2026-08-13 向评论区
连发 3 条广告（推广 `520menghuan.pages.dev`）。特征表明是批量扫描 Waline 实例的群发
脚本，非定向攻击：一条评论内容是工具自身的目标清单文件名 `waline_targets.txt`（填充
bug 泄露），另一条是同文案的编码错乱版（疑似按 GBK 直发）。现有防线均拦不住：
SECURE_DOMAINS 只校验 Origin/Referer 字符串（脚本可伪造合法值）；IPQPS 默认 60s，
三条间隔均 >9min。

**处置**：Vercel WAF 边缘封禁（Dashboard → `comments-db` 项目 → Firewall →
Configure → IP Blocking），两条规则：

| IP             | Host                                                                 |
| -------------- | -------------------------------------------------------------------- |
| 150.251.158.99 | comments.neomelt.cloud                                               |
| 150.251.158.99 | comments-db-one.vercel.app（旧别名仍在线，扫描器清单里存的可能是它） |

选 WAF 而非 Waline 自带黑名单的理由：边缘拦截不消耗函数调用量、整站生效、免改码
重部署。备选方案留档：`Neomelt/comments-db` 的 index.cjs 传
`disallowIPList: ['150.251.158.99']` 亦可（已对照 1.41.3 源码
`src/controller/comment.js:123-133`：非管理员命中即 403，但只拦发评论接口）。

**验证**（2026-08-22）：规则发布后，两域名带合法 Referer 的评论 API 均仍 200（未误伤
正常流量）。对目标 IP 的实际拦截**未验证**（本机无法伪装来源 IP），待 Firewall 页
blocked 计数或该 IP 是否再发评论来确认。

**遗留待办**：

1. 管理后台 `/ui` 清理已落库的 3 条垃圾评论（标垃圾或删除，喂给反垃圾系统优先标垃圾）。
2. 预期脚本换 IP 再来：届时不再追加单 IP，升级为 `COMMENT_AUDIT=true`（全评论先审
   后显）或确认 Akismet 生效。
3. 旧别名 `comments-db-one.vercel.app` 是否直接删除（大陆本就不可达，留着多一个被扫
   面）——待定。

## 2026-08-29 Vercel 漏投一次部署（四个 commit 滞留）

**问题**：11:01 推送四个 commit（`ed89515` / `e5b9da2` / `6760153` / `cee116d`）后，
主站 46 分钟没有任何变化。Vercel Deployments 列表里**没有对应条目**——不是构建失败
（列表里一条 Error 都没有），是 GitHub 集成压根没触发这次部署。上一条 `faab7a6`
（同一天 10:17）部署正常，前一天也有 8 条，所以集成本身没坏，属于偶发漏投。

**判据**（先分清是 CDN 缓存还是源站没更新）：

```bash
curl -sD - -o /dev/null https://www.neomelt.cloud/about/ | grep -iE 'age|x-vercel-cache|last-modified'
# x-vercel-cache: HIT 且 last-modified 始终不变 → 源站没更新，跟缓存无关
```

再用 GitHub Pages 那份冷备做三方对照，确认产物本身没问题：

```bash
ls dist/_astro/BaseLayout*.js                                   # 本地构建产物名
curl -sI https://neomelt.github.io/Neomelt_blog/_astro/<同名>   # 冷备：200 = 产物正确
curl -sI https://www.neomelt.cloud/_astro/<同名>                # 主站：404 = 卡在 Vercel
```

当时三方结果是：本地与冷备同为 `BaseLayout…C-Pw0cPg.js` 且 200，主站 404。

**处置**：Vercel 控制台的 Redeploy 只会重跑旧 commit，解决不了「新 commit 没部署」。
需要一次新的 deployment 事件，最省事的办法就是再推一个 commit——本条日志的提交即用于
此，一举两得。

**留档的一行判据**（判断线上是否已是新版）：

```bash
curl -s https://www.neomelt.cloud/ | grep -c uiTranslations
# 3 = 旧版（翻译字典还内联在 HTML 里）；0 = 新版已上线
```

这条只在字典外部化（`cee116d`）前后有区分度，日后失效。通用做法仍是比对
`/_astro/` 下带 hash 的文件名。

**注意**：`gh api repos/.../pages/builds/latest` 返回的是 legacy build API 的陈年记录
（会显示 2025 年的构建），**不反映 Actions 部署**，别拿它判断上线状态。
