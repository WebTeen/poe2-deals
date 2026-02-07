import fs from "node:fs/promises";
import path from "node:path";
import { DateTime } from "luxon";

const SHOP_URL = "https://www.pathofexile.com/shop/category/specials";
const ITEM_URL_PREFIX = "https://www.pathofexile.com/shop/item/";
const TIMEZONE_PT = process.env.DEALS_TIMEZONE || "America/Los_Angeles";
const RESET_HOUR = Number.parseInt(process.env.DEALS_RESET_HOUR || "21", 10);
const RESET_MINUTE = Number.parseInt(process.env.DEALS_RESET_MINUTE || "5", 10);
const SCHEDULER_POLL_MINUTES = Number.parseInt(process.env.SCHEDULER_POLL_MINUTES || "5", 10);
const FETCH_TIMEOUT_MS = Number.parseInt(process.env.FETCH_TIMEOUT_MS || "25000", 10);
const CACHE_FILE = process.env.CACHE_FILE || path.join(process.cwd(), "data", "deals-cache.json");
const REQUEST_UA =
  process.env.REQUEST_UA ||
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

const globalState = globalThis.__poeDealsState || {
  cacheLoaded: false,
  cache: null,
  refreshPromise: null,
  schedulerStarted: false,
  schedulerTimer: null
};

globalThis.__poeDealsState = globalState;

function withDefaults(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

function nowPt() {
  return DateTime.now().setZone(TIMEZONE_PT);
}

function latestResetAt(reference = nowPt()) {
  let reset = reference.set({
    hour: withDefaults(RESET_HOUR, 21),
    minute: withDefaults(RESET_MINUTE, 5),
    second: 0,
    millisecond: 0
  });

  if (reference < reset) {
    reset = reset.minus({ days: 1 });
  }

  return reset;
}

function nextResetAt(reference = nowPt()) {
  let reset = reference.set({
    hour: withDefaults(RESET_HOUR, 21),
    minute: withDefaults(RESET_MINUTE, 5),
    second: 0,
    millisecond: 0
  });

  if (reference >= reset) {
    reset = reset.plus({ days: 1 });
  }

  return reset;
}

function isStale(cache) {
  if (!cache?.meta?.updatedAt) {
    return true;
  }

  const updatedAt = DateTime.fromISO(cache.meta.updatedAt).setZone(TIMEZONE_PT);
  if (!updatedAt.isValid) {
    return true;
  }

  return updatedAt < latestResetAt(nowPt());
}

function classifyCategory(name) {
  const lower = String(name || "").toLowerCase();

  if (lower.includes("stash")) return "Stash Tab";
  if (lower.includes("pet")) return "Pet";
  if (lower.includes("portal")) return "Portal";
  if (
    ["armour", "helmet", "body", "gloves", "boots", "wing", "cloak", "back"].some((token) =>
      lower.includes(token)
    )
  ) {
    return "Armour/Back";
  }
  if (lower.includes("skill") || lower.includes("effect")) return "Skill Effect";

  return "Cosmetic";
}

function poe2Status(name) {
  const lower = String(name || "").toLowerCase();
  if (lower.includes("skill") || lower.includes("effect")) {
    return {
      compatible: false,
      warning: "技能特效：请确认 PoE2 是否保留此技能"
    };
  }

  return {
    compatible: true,
    warning: ""
  };
}

function detailUrl(itemId) {
  return `${ITEM_URL_PREFIX}${encodeURIComponent(itemId)}`;
}

function extractItemsFromHtml(html) {
  const match = html.match(/items:\s*(\[[\s\S]*?\])\s*,\s*friends:/);
  if (!match) {
    throw new Error("无法从页面提取 items JSON，页面结构可能已变化");
  }

  return JSON.parse(match[1]);
}

async function fetchDealsFromOrigin() {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(SHOP_URL, {
      headers: {
        "user-agent": REQUEST_UA,
        "accept-language": "en-US,en;q=0.9"
      },
      cache: "no-store",
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`PoE 商城请求失败: ${response.status}`);
    }

    const html = await response.text();
    const items = extractItemsFromHtml(html);

    const deals = items
      .filter((item) => item?.id && item?.name && Number.isFinite(item?.cost))
      .map((item) => {
        const status = poe2Status(item.name);
        return {
          id: item.id,
          name: item.name,
          price: item.cost,
          original_price: Number.isFinite(item.originalCost) ? item.originalCost : null,
          image: item.largeImageUrl || item.imageUrl || "",
          detail_url: detailUrl(item.id),
          category: classifyCategory(item.name),
          poe2_status: status
        };
      });

    if (deals.length === 0) {
      throw new Error("抓取完成但商品列表为空");
    }

    return deals;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function loadCacheFromDisk() {
  if (globalState.cacheLoaded) {
    return globalState.cache;
  }

  globalState.cacheLoaded = true;

  try {
    const raw = await fs.readFile(CACHE_FILE, "utf8");
    const parsed = JSON.parse(raw);

    if (parsed?.meta?.updatedAt && Array.isArray(parsed?.deals)) {
      globalState.cache = parsed;
      return parsed;
    }
  } catch {
    // no cache yet
  }

  globalState.cache = null;
  return null;
}

async function persistCache(cache) {
  await fs.mkdir(path.dirname(CACHE_FILE), { recursive: true });
  await fs.writeFile(CACHE_FILE, JSON.stringify(cache, null, 2), "utf8");
}

export async function refreshDeals(trigger = "manual") {
  if (globalState.refreshPromise) {
    return globalState.refreshPromise;
  }

  globalState.refreshPromise = (async () => {
    const deals = await fetchDealsFromOrigin();
    const updatedAt = nowPt();

    const cache = {
      deals,
      meta: {
        source: SHOP_URL,
        trigger,
        count: deals.length,
        timezone: TIMEZONE_PT,
        updatedAt: updatedAt.toUTC().toISO(),
        updatedAtPt: updatedAt.toISO(),
        nextRefreshAt: nextResetAt(updatedAt).toUTC().toISO()
      }
    };

    globalState.cacheLoaded = true;
    globalState.cache = cache;
    await persistCache(cache);
    return cache;
  })().finally(() => {
    globalState.refreshPromise = null;
  });

  return globalState.refreshPromise;
}

async function refreshIfNeeded(trigger) {
  await loadCacheFromDisk();

  if (!globalState.cache || isStale(globalState.cache)) {
    try {
      await refreshDeals(trigger);
    } catch (error) {
      console.error("[scheduler] refresh failed:", error?.message || error);
    }
  }
}

export function startScheduler() {
  if (globalState.schedulerStarted) {
    return;
  }

  globalState.schedulerStarted = true;

  const intervalMs = Math.max(1, withDefaults(SCHEDULER_POLL_MINUTES, 5)) * 60 * 1000;
  globalState.schedulerTimer = setInterval(() => {
    void refreshIfNeeded("scheduler");
  }, intervalMs);

  if (typeof globalState.schedulerTimer.unref === "function") {
    globalState.schedulerTimer.unref();
  }

  void refreshIfNeeded("startup");
}

export async function getDeals({ forceRefresh = false, trigger = "request" } = {}) {
  startScheduler();
  await loadCacheFromDisk();

  if (forceRefresh) {
    return refreshDeals(trigger);
  }

  if (!globalState.cache) {
    return refreshDeals(trigger);
  }

  if (isStale(globalState.cache)) {
    try {
      return await refreshDeals(trigger);
    } catch (error) {
      console.error("[getDeals] refresh failed, fallback to stale cache:", error?.message || error);
      return globalState.cache;
    }
  }

  return globalState.cache;
}

export async function getCacheMeta() {
  await loadCacheFromDisk();

  const latestReset = latestResetAt(nowPt());
  return {
    hasCache: Boolean(globalState.cache),
    stale: globalState.cache ? isStale(globalState.cache) : true,
    latestResetAt: latestReset.toUTC().toISO(),
    nextResetAt: nextResetAt(nowPt()).toUTC().toISO(),
    cacheMeta: globalState.cache?.meta || null
  };
}
