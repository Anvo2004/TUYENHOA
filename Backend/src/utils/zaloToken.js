const crypto = require("crypto");
const config = require("../config");
const ZaloToken = require("../models/ZaloToken");
const Setting = require("../models/Setting");

// ============================================================
// Token Zalo OA — NƠI DUY NHẤT gọi Zalo đổi token. Mọi nơi khác (zaloApi,
// zaloArticle...) chỉ gọi getAccessToken()/refreshAccessToken() ở đây.
//
// Lưu ở bảng riêng `zalo_tokens` (models/ZaloToken.js). Tự gia hạn:
//   - hẹn giờ gia hạn trước khi hết hạn REFRESH_BEFORE_MS (+ jitter),
//   - getAccessToken() thấy sắp/đã hết hạn → gia hạn ngay,
//   - Zalo báo -216 (token hết hạn) → nơi gọi gọi refreshAccessToken().
// Gia hạn lỗi thì thử lại sau 5–10 phút, KHÔNG xoá token đang có.
//
// Chống làm chết token: Zalo xoay refresh_token mỗi lần đổi → nếu 2 nơi cùng
// đổi, nơi thứ 2 dùng refresh_token đã bị xoay → -14014. Nên: (1) trong 1 tiến
// trình gộp mọi lần gia hạn đồng thời thành 1 (single-flight); (2) giữa các
// tiến trình dùng khoá trong DB (lockUntil); (3) trước khi gọi Zalo luôn đọc
// lại DB — tiến trình khác/script set-zalo-token.js vừa ghi token mới thì dùng
// luôn, không đổi nữa.
// ============================================================

const NAME = "oa";
const LEGACY_KEYS = {
  accessToken: "tuyenhoa_zalo_access_token",
  refreshToken: "tuyenhoa_zalo_refresh_token",
  expiresAt: "tuyenhoa_zalo_expires_at",
};

const DEFAULT_EXPIRES_IN_MS = 90000 * 1000; // ~25h — dùng khi Zalo không trả expires_in
const REFRESH_BEFORE_MS = 2 * 60 * 60 * 1000;
const LOCK_MS = 60 * 1000;
const TIMEOUT_MS = 15000;
const OAUTH_URL = "https://oauth.zaloapp.com/v4/oa/access_token";
const INSTANCE = crypto.randomBytes(6).toString("hex");

let cache = { accessToken: null, refreshToken: null, expiresAt: 0 };
let refreshTimer = null;
let initPromise = null;
let refreshPromise = null;
let lastSync = 0;
const SYNC_MS = 60 * 1000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function adopt(doc) {
  cache = {
    accessToken: doc.accessToken || null,
    refreshToken: doc.refreshToken || null,
    expiresAt: doc.expiresAt ? new Date(doc.expiresAt).getTime() : 0,
  };
}

async function readDoc() {
  return ZaloToken.findOne({ name: NAME }).lean();
}

// Lần đầu: chuyển từ 3 key cũ trong `settings`, không có thì lấy .env.
async function initialValues() {
  const [a, r, e] = await Promise.all(
    [LEGACY_KEYS.accessToken, LEGACY_KEYS.refreshToken, LEGACY_KEYS.expiresAt].map((key) =>
      Setting.findOne({ key }).lean()
    )
  );
  if (a?.value && r?.value) {
    return {
      accessToken: a.value,
      refreshToken: r.value,
      expiresAt: new Date(Number(e?.value) || Date.now() + DEFAULT_EXPIRES_IN_MS),
      source: "settings",
    };
  }
  if (config.zalo.oaToken && config.zalo.refreshToken) {
    return {
      accessToken: config.zalo.oaToken,
      refreshToken: config.zalo.refreshToken,
      expiresAt: new Date(Date.now() + DEFAULT_EXPIRES_IN_MS),
      source: "env",
    };
  }
  return null;
}

async function loadFromStore() {
  let doc = await readDoc();
  if (!doc) {
    const init = await initialValues();
    if (init) {
      // $setOnInsert: 2 tiến trình cùng khởi động thì chỉ 1 bản được ghi.
      doc = await ZaloToken.findOneAndUpdate(
        { name: NAME },
        { $setOnInsert: { name: NAME, ...init } },
        { upsert: true, new: true, lean: true }
      );
      console.log(`[zaloToken] Đã tạo bảng zalo_tokens từ ${init.source === "env" ? ".env" : "settings (key cũ)"}`);
    }
  }
  if (doc) adopt(doc);
  else console.warn("[zaloToken] Chưa có token Zalo OA (bảng zalo_tokens trống, .env trống) — tích hợp OA tắt");
  scheduleRefresh();
}

function ensureInit() {
  if (!initPromise) {
    initPromise = loadFromStore().catch((err) => {
      initPromise = null; // lỗi DB tạm thời → lần gọi sau thử lại
      throw err;
    });
  }
  return initPromise;
}

function scheduleRefresh(delayOverride) {
  if (refreshTimer) clearTimeout(refreshTimer);
  if (!cache.refreshToken) return;
  const jitter = Math.floor(Math.random() * 5 * 60 * 1000);
  const delay =
    delayOverride ?? Math.max(cache.expiresAt - REFRESH_BEFORE_MS - Date.now() + jitter, 60 * 1000);
  // setTimeout tối đa ~24,8 ngày; token sống ~25h nên không chạm giới hạn.
  refreshTimer = setTimeout(() => {
    refreshAccessToken().catch((err) => {
      console.error("[zaloToken] proactive refresh failed:", err.message);
      scheduleRefresh((5 + Math.random() * 5) * 60 * 1000);
    });
  }, Math.min(delay, 2 ** 31 - 1));
  if (typeof refreshTimer.unref === "function") refreshTimer.unref();
}

const nearExpiry = (expiresAt) => Date.now() > expiresAt - REFRESH_BEFORE_MS;

// Single-flight trong tiến trình.
function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = doRefreshAccessToken().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

async function acquireLock() {
  const now = new Date();
  const doc = await ZaloToken.findOneAndUpdate(
    { name: NAME, $or: [{ lockUntil: null }, { lockUntil: { $lt: now } }] },
    { $set: { lockUntil: new Date(now.getTime() + LOCK_MS), lockId: INSTANCE } },
    { new: true, lean: true }
  );
  return doc; // null = tiến trình khác đang gia hạn
}

async function releaseLock(update = {}) {
  await ZaloToken.updateOne(
    { name: NAME, lockId: INSTANCE },
    { ...update, $set: { ...(update.$set || {}), lockUntil: null, lockId: "" } }
  );
}

async function doRefreshAccessToken() {
  await ensureInit();
  const before = cache.refreshToken;

  // Token trong DB đã được nơi khác thay (tiến trình khác vừa gia hạn, hoặc cán
  // bộ chạy set-zalo-token.js) → dùng luôn, không gọi Zalo.
  let doc = await readDoc();
  if (!doc || !doc.refreshToken) throw new Error("Chưa có refresh token Zalo OA trong bảng zalo_tokens");
  if (doc.refreshToken !== before && !nearExpiry(new Date(doc.expiresAt).getTime())) {
    adopt(doc);
    scheduleRefresh();
    return cache.accessToken;
  }

  doc = await acquireLock();
  if (!doc) {
    // Tiến trình khác đang đổi token: chờ nó xong rồi dùng kết quả.
    for (let i = 0; i < LOCK_MS / 2000; i++) {
      await sleep(2000);
      const cur = await readDoc();
      if (cur && !cur.lockUntil) {
        adopt(cur);
        scheduleRefresh();
        return cache.accessToken;
      }
    }
    throw new Error("Tiến trình khác đang gia hạn token Zalo quá lâu");
  }
  adopt(doc); // bản mới nhất, đọc trong cùng lệnh lấy khoá

  let data;
  try {
    const res = await fetch(OAUTH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", secret_key: config.zalo.appSecret },
      body: new URLSearchParams({
        app_id: config.zalo.appId,
        grant_type: "refresh_token",
        refresh_token: doc.refreshToken,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    data = await res.json();
  } catch (err) {
    await releaseLock({
      $set: { lastError: `Lỗi mạng khi gia hạn: ${err.message}`, lastErrorAt: new Date() },
      $inc: { failCount: 1 },
    });
    throw err;
  }

  if (!data.access_token) {
    // KHÔNG xoá token đang có khi Zalo báo -14014 ("Invalid refresh token"): ngày
    // 2026-10-05 Zalo trả lỗi này suốt ~10 tiếng rồi lại chấp nhận ĐÚNG refresh
    // token đó → lỗi phía Zalo, token vẫn còn hiệu lực. Giữ nguyên để tự hồi phục.
    const msg = "Zalo refresh_token exchange failed: " + JSON.stringify(data);
    await releaseLock({ $set: { lastError: msg, lastErrorAt: new Date() }, $inc: { failCount: 1 } });
    throw new Error(msg);
  }

  const expiresInMs = Number(data.expires_in) * 1000 || DEFAULT_EXPIRES_IN_MS;
  const update = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || doc.refreshToken,
    expiresAt: new Date(Date.now() + expiresInMs),
    refreshedAt: new Date(),
    source: "refresh",
    failCount: 0,
    lastError: "",
    lastErrorAt: null,
  };
  await releaseLock({ $set: update, $inc: { refreshCount: 1 } });
  adopt(update);
  console.log(`[zaloToken] Đã gia hạn token Zalo OA, hết hạn ${update.expiresAt.toISOString()}`);
  scheduleRefresh();
  return cache.accessToken;
}

// Đọc lại bảng tối đa 1 lần/phút: token do tiến trình khác vừa gia hạn, hoặc cán
// bộ vừa nạp bằng set-zalo-token.js, được dùng ngay — không cần restart.
async function syncFromStore() {
  if (Date.now() - lastSync < SYNC_MS) return;
  lastSync = Date.now();
  try {
    const doc = await readDoc();
    if (doc && doc.accessToken && doc.accessToken !== cache.accessToken) {
      adopt(doc);
      scheduleRefresh();
    }
  } catch (err) {
    console.warn("[zaloToken] Không đọc lại được bảng zalo_tokens:", err.message);
  }
}

async function getAccessToken() {
  await ensureInit();
  await syncFromStore();
  if (nearExpiry(cache.expiresAt)) {
    try {
      return await refreshAccessToken();
    } catch (err) {
      console.error("[zaloToken] on-demand refresh failed, using stale token:", err.message);
    }
  }
  return cache.accessToken;
}

// Trạng thái cho AdminWeb — KHÔNG trả token.
async function getTokenStatus() {
  await ensureInit().catch(() => {});
  const doc = await readDoc();
  if (!doc) return { configured: false };
  const expiresAt = doc.expiresAt ? new Date(doc.expiresAt) : null;
  return {
    configured: Boolean(doc.accessToken && doc.refreshToken),
    expiresAt,
    expired: expiresAt ? expiresAt.getTime() <= Date.now() : true,
    refreshedAt: doc.refreshedAt,
    source: doc.source,
    refreshCount: doc.refreshCount || 0,
    failCount: doc.failCount || 0,
    lastError: doc.lastError || "",
    lastErrorAt: doc.lastErrorAt,
    updatedAt: doc.updatedAt,
  };
}

// Mã lỗi Zalo nghĩa là access token hết hạn/bị thu hồi → gia hạn rồi thử lại 1 lần.
// -216: hết hạn; -220: "access_token is expired or removed" (gặp thật 21/12/2026).
const TOKEN_ERRORS = new Set([-216, -220]);
const isTokenError = (code) => TOKEN_ERRORS.has(Number(code));

module.exports = { getAccessToken, refreshAccessToken, ensureInit, getTokenStatus, isTokenError };
