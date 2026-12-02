import type { SiteLayout } from "./types/layout";
import { SITE_EMAIL } from "./consts";

/**
 * The assembly file. What the site is made of, and which skin paints it.
 *
 * Blocks hold function only - none of them knows which skin is active.
 * Everything below is either a name from src/blocks/registry.ts or a
 * parameter, which is the whole switching mechanism: to change how the
 * site looks or what is on it, edit this file, not a component.
 *
 * Regions paint back to front: backdrop, page, floating.
 * Adding a block: write it, register it, name it here.
 */
import type { ImageMetadata } from "astro";
import mediaPool from "./data/media-pool.json";

/**
 * Decorative cover art, unrelated to post content.
 *
 * Remote URLs live in src/data/media-pool.json (hosted on Cloudflare R2);
 * any local files dropped in src/assets/covers/ are still picked up as well.
 *
 * Empty pool means no covers, and cards fall back to a deterministic gradient
 * panel derived from the post id.
 */
const coverModules = import.meta.glob<{ default: ImageMetadata }>(
  "/src/assets/covers/*.{webp,jpg,jpeg,png,avif}",
  { eager: true },
);

export const coverPool: (ImageMetadata | string)[] = [
  ...Object.entries(mediaPool.covers)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, url]) => url),
  ...Object.keys(coverModules)
    .sort()
    .map((key) => coverModules[key]!.default),
];

/**
 * Who the site belongs to. Consumed by widget/Profile and available to any
 * other block that wants it - the footer still carries its own copy of these
 * links, which is worth unifying at some point.
 */
export const profile = {
  name: "Neomelt",
  /** Root-absolute, under public/. */
  avatar: "/head.jpg",
  /**
   * i18n key, so the bio follows the language toggle. Its own key rather than
   * the homepage intro it used to borrow: a card that sits beside every page
   * wants one line, and a full self-introduction reads as filler by the
   * second page.
   */
  bioKey: "profile.bio" as const,
  links: [
    { label: "GitHub", url: "https://github.com/Neomelt", icon: "github" },
    {
      label: "Bilibili",
      url: "https://space.bilibili.com/1025251137",
      icon: "bilibili",
    },
    { label: "Email", url: `mailto:${SITE_EMAIL}`, icon: "mail" },
  ],
} as const;

/**
 * Banner art, kept separate from coverPool on purpose: the masthead showing
 * the same illustration as one of the cards below it reads as an accident.
 * Remote URLs live in src/data/media-pool.json; local files in
 * src/assets/banner/ are also picked up if present.
 *
 * Empty pool means the banner falls back to its gradient.
 */
const bannerModules = import.meta.glob<{ default: ImageMetadata }>(
  "/src/assets/banner/*.{webp,jpg,jpeg,png,avif}",
  { eager: true },
);

export const bannerPool: (ImageMetadata | string)[] = [
  ...Object.entries(mediaPool.banners)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, url]) => url),
  ...Object.keys(bannerModules)
    .sort()
    .map((key) => bannerModules[key]!.default),
];

/**
 * The "日常" page: short posts pulled from a public Telegram channel at build
 * time (plugins/telegram-log). Empty channel = feature off: no nav link, and
 * /log shows an empty state. A non-empty TELEGRAM_LOG_CHANNEL environment
 * value overrides the value here, which is how a local build can point at
 * another channel without editing this file.
 */
export const telegramLog = {
  channel: "yohakunite",
  /** Posts kept on the page; 0 means the whole public channel history. */
  limit: 0,
  /** Zone the timestamps are printed in; the build machine runs on UTC. */
  timeZone: "Asia/Shanghai",
};

export const siteLayout = {
  // Editorial Monograph minimalist skin + hanging-year bibliography list.
  skin: "minimal",
  layout: "list",

  regions: {
    backdrop: [],

    masthead: [],

    asideStart: ["widget/SidebarNav"],

    asideEnd: [
      "widget/WritingPulse",
      "widget/BlogStats",
      { use: "widget/TagCloud", props: { limit: 18 } },
      "widget/SiteTech",
    ],

    floating: [
      { use: "decor/ReadingProgress", props: { height: "3px" } },
      { use: "decor/BackToTop" },
      "behavior/ImageLightbox",
    ],
  },
} satisfies SiteLayout;

/*
 * Backdrop takes `imageIndex`, a position in bannerPool - drop a file in
 * src/assets/banner/ and place "decor/Backdrop" in `regions.backdrop` when a
 * full-bleed background skin is desired.
 */
