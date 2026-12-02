---
title: "用 HTTP Shortcuts 让手机 Gemini 读懂 X 链接"
description: "记录用 Android 的 HTTP Shortcuts 搭配 FxTwitter，从 X 分享菜单提取推文正文与长文并自动跳转 Gemini App 的过程和踩坑。"
pubDate: "2026-12-02T15:25:00+08:00"
pinned: false
hidden: false
category: "工程实践"
series: ""
tags: ["Android", "HTTP Shortcuts", "Gemini", "X", "效率工具"]
type: tech
---

> [!NOTE]
> 本文是在 AI 的帮助下共同完成的。

昨晚突然想给手机上的 Gemini 加一个类似桌面 Agent Skill 的能力：在 X 上刷到长推或者长文（X Articles），直接把链接扔给它，让它读完正文再翻译或者讨论。

试了一下发现直接发 `x.com` 链接基本没用，顺着把原因拆开，最后用 Android 开源应用 [HTTP Shortcuts](https://http-shortcuts.rmy.ch/) 凑了一套零服务器的方案出来。

## 问题与思路

主要是有两个硬约束：

1. X 的 `robots.txt` 把大多数爬虫一刀切拦在门外，页面本身又强依赖 JS 和登录态，AI 的联网能力直接去请求 `x.com`，拿到的大概率是一堵登录墙。
2. 手机上的官方 Gemini App 跑在封闭沙盒里，没有像桌面 Agent 那样暴露本地 Shell 或自定义工具调用入口。你唯一能用的输入口就是对话框本身。

既然 AI 没法自己进去抓，那就只能把抓取和清洗挪到进对话框之前，在系统层把链接先变成纯文本。

拆下来只需要三步：

1. 用免登录接口把推文转成结构化数据：这里用开源项目 FxEmbed 提供的 `api.fxtwitter.com`，给它推文 ID 就会返回包含正文、引用推文、媒体链接和 X 长文（`article.content.blocks`）的 JSON。
2. 用 HTTP Shortcuts 接管 Android 的系统分享菜单，收到 X 链接后发 GET 请求并跑一段 JS 洗成纯文本。
3. 复制到剪贴板，自动切回 Gemini App，点一下粘贴。

## 配置 HTTP Shortcuts

一共需要 2 个变量和 1 个快捷方式。

### 1. 建两个变量

右上角 `⋮ → 变量`，新建：

- `shared_url`：类型选 **文本输入（Text Input）**，在高级设置里勾选 **允许“分享…”（Allow 'Share…'）→ 文本**。
- `tweet_id`：类型选 **常量（Constant）**，默认值留空。

### 2. 建快捷方式

主界面点 `+ → 从头创建`：

- 名称：`提取推文给 Gemini`
- 请求方式：`GET`
- URL：`https://api.fxtwitter.com/i/status/{tweet_id}`（先填前面的纯文本网址，末尾的 `{tweet_id}` 点 `{}` 按钮插入，别手打；去掉中间的 `i/` 同样可用）
- 响应处理：成功时改为 **什么都不显示**，省得每次弹一屏原始 JSON

:::pic[HTTP Shortcuts 快捷方式配置总览，URL 末尾使用变量占位符 {tweet_id}]{collapse}
![HTTP Shortcuts 快捷方式配置总览](https://img.neomelt.net/2026/12/e8da33349c5434ac45891a6d0293fefd.webp)
:::

:::pic[响应处理设置：成功时静默运行，失败时显示详细错误信息]{collapse}
![响应处理设置页](https://img.neomelt.net/2026/12/901e4b5d65a477f2ba9e6929232db8dc.webp)
:::

如果配完 URL 还没写脚本就先点了右上角的 `▶` 测试，会收到 `{"code":404,"message":"Not found"}`。这是正常的，此时 `tweet_id` 为空，请求打到了 `.../status/`，至少说明网络已经通了。

### 3. 写两段脚本

**脚本编写 → 在执行前运行**，从分享过来的原始文本里抠出推文 ID：

```js
const raw = getVariable("shared_url") || "";
const match = raw.match(/status\/(\d+)/);
if (!match) {
  showToast("未识别到有效的 X 推文链接");
  abort();
}
setVariable("tweet_id", match[1]);
```

**脚本编写 → 执行成功**，把正文、X 长文、引用和媒体直链拼出来，复制并跳转 Gemini：

```js
const data = JSON.parse(response.body);
const t = data.tweet;
if (!t) {
  showToast("解析失败：未获取到推文正文");
  abort();
}

const lines = [];
lines.push(`作者：${t.author.name} (@${t.author.screen_name})`);

if (t.article && t.article.title) {
  lines.push(`标题：${t.article.title}`);
  if (t.article.content && t.article.content.blocks) {
    lines.push(
      t.article.content.blocks
        .map((b) => b.text)
        .filter(Boolean)
        .join("\n\n"),
    );
  } else if (t.article.preview_text) {
    lines.push(t.article.preview_text);
  }
} else if (t.text) {
  lines.push(`正文：\n${t.text}`);
}

if (t.quote) {
  lines.push("\n--- 引用推文 ---");
  lines.push(`原作者：${t.quote.author.name} (@${t.quote.author.screen_name})`);
  lines.push(t.quote.text || "");
}

if (t.media) {
  if (t.media.photos && t.media.photos.length > 0) {
    lines.push("\n--- 图片 ---");
    t.media.photos.forEach((p, i) => {
      lines.push(`图${i + 1}：${p.url}`);
      if (p.altText) lines.push(`图片描述：${p.altText}`);
    });
  }
  if (t.media.videos && t.media.videos.length > 0) {
    lines.push("\n--- 视频 ---");
    t.media.videos.forEach((v, i) => {
      lines.push(`视频${i + 1}（${v.duration || "?"}s）：${v.url}`);
    });
  }
}

lines.push(`\n原链接：${t.url}`);

copyToClipboard(lines.join("\n"));
showToast("推文已复制");
openUrl("https://gemini.google.com/app");
```

拿自己发的一条带图推文试跑，剪贴板里拿到的是这样：

```text
作者：Neomelt (@neo_melt)
正文：
My chaotic kitchen session actually turned out great, I just can't get the portions right.
A whole giant bowl of soup!

--- 图片 ---
图1：https://pbs.twimg.com/media/HYd-BUHbsAAHJQ3.jpg?name=orig
图2：https://pbs.twimg.com/media/HYd-M7Fa4AEOzO9.jpg?name=orig

原链接：https://x.com/neo_melt/status/2127808121393524978
```

## 图片链接的限制

上面两张 `pbs.twimg.com/...?name=orig` 链接已经贴进对话框了，但 Gemini 依然只能读到文字，看不到图里的内容。

原因很直接：

- 多模态模型看图需要真实的二进制像素进视觉编码器；粘贴进输入框的 URL 走的是纯文本通道，对模型来说只是一串字符串。
- 消费级客户端也不会看到外链图片就自动替你下载再喂给视觉模型，否则很容易引入 SSRF 和大文件滥用问题。

真要实现“只丢一个 X 链接就连图带字一起分析”，就得绕开官方 App，把 HTTP Shortcuts 拆成三个串联快捷方式：拉完 JSON 后，把下载图片请求的响应字符集强行改成 `ISO-8859-1` 保住二进制字节、把原图降档成 `name=medium` 防 OOM、用纯 JS 转 Base64，再自己拿 API Key 去调 Gemini API。

想了一下没必要。刷推时图本来就在手机屏幕上，想让 AI 看图直接截屏分享过去只要两秒，还能留在官方 App 的上下文里接着聊；长推、引用和 X 长文走这个快捷方式，分工够用，脚本里顺手提出来的 `?name=orig` 和视频地址还能当原图/视频直链用。

## HyperOS 上的几个坑

### 自动跳转 Gemini

最开始试了两种常规拉起方式，在小米 HyperOS 上都翻车了：

- 用 `sendIntent` 指定包名 `com.google.android.apps.bard`：触发 Android 11+ 的包可见性限制和系统后台拉起拦截，直接报 `No Activity found`。
- 改用 `android.intent.action.ASSIST`：如果手机默认数字助理没切到 Google 里的 Gemini，拉起来会掉进 Google 搜索页。

:::pic[使用 sendIntent 指定包名拉起 Gemini 时报 No Activity found，此时底部已提示推文已复制]{collapse}
![sendIntent 拉起 Gemini 报错](https://img.neomelt.net/2026/12/637a9dde05beecd4025ddd1555cf6ef4.webp)
:::

最后换成 `openUrl("https://gemini.google.com/app")`，走系统原生的 App Links 接管，反而不挑包名权限。对应改两处系统设置就行（英文版 HyperOS，长按桌面图标进 **App info**）：

1. **HTTP Shortcuts**：`Other permissions` 里把 `Display pop-up windows while running in the background` 设为 `Always allow`，顺手打开 `Background autostart`。
2. **Gemini**：`Open by default` 里打开 `Open supported links`，确认 `Supported web addresses` 已勾选 `gemini.google.com`。

:::pic[Gemini 的 Open by default 设置页，开启 Open supported links 并确认已验证 gemini.google.com]{collapse}
![Gemini 默认打开链接设置](https://img.neomelt.net/2026/12/dafb3ebe23b8944792c9c7d378d59382.webp)
:::

### 分享菜单里找不到入口

X 点分享默认弹出的是站内分享栏，要点左下角的 **`Share via...`** 才会出 Android 系统分享面板。HTTP Shortcuts 在系统面板里通常显示为蓝底白箭头的 **`Send to...`（发送到...）**，不是应用名。

顺手在快捷方式的 **触发器与执行设置** 里保持 **在前台运行**，勾选 **Direct Share / 在主应用长按快捷菜单中显示**，保存一次让系统刷新注册。

:::pic[触发器与执行设置：保持前台运行、勾选 Direct Share 快捷菜单项，下方同时可见快捷工具栏启动开关]{collapse}
![触发器与执行设置页](https://img.neomelt.net/2026/12/c55edac60fe7de23417126852e0ff9e3.webp)
:::

### HyperOS 没法置顶图标

HyperOS 砍掉了原生安卓长按分享图标 Pin 的功能，如果入口刚好卡在第二屏开头，每次都要横滑一下。要么多用几次等系统按频率自动往前排，要么直接复制一份改成控制中心开关触发：

:::folding[备选：Copy link + 控制中心快捷开关]
1. 在变量里新建 `clip_url`，类型选 **剪贴板内容（Clipboard Content）**。
2. 长按原有快捷方式选 **复制（Duplicate）**，改个名比如 `剪贴板提取推文`。
3. 把副本「执行前运行」里的 `getVariable("shared_url")` 改成 `getVariable("clip_url")`。
4. 在 **触发器与执行设置** 中勾选 **允许通过快捷工具栏启动** 并保存。
5. 下拉控制中心点编辑，把 HTTP Shortcuts 开关拖到第一屏顺手的位置。

以后在 X 里点 **Share → Copy link**，下拉点一下开关就能跑，位置完全自己固定。
:::

## 边界

- 免登录接口抓不到锁推账号、带年龄/敏感内容标记的推文以及完整评论区，这类直接长截图。
- 目前用的是公共节点 `api.fxtwitter.com`。FxEmbed 是 MIT 开源的，以后如果公共节点限流或者不稳定，可以直接部署一份到 Cloudflare Workers 上，把 URL 里的域名换掉就行。
