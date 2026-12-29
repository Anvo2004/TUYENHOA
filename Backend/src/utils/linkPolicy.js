const config = require("../config");
const SiteInfo = require("../models/SiteInfo");

// Chính sách kiểm duyệt Zalo Mini App (mục 4.1 "Điều hướng liên kết trang thứ 3",
// go.zalo.me/cskiemduyetZMA): Mini App của Cơ quan Nhà nước chỉ được mở liên kết tới tên
// miền .gov.vn, hoặc tên miền có chủ thể đăng ký là CQNN (kể cả báo đài địa phương) / đã
// được Zalo chấp thuận. Các dự án anh em từng bị TỪ CHỐI vì "DaNang AI" (danangai.1022.vn)
// và "Cổng dữ liệu" (congdulieu.vn).
//
// Tên miền thêm (không đuôi .gov.vn, đã xác minh chủ thể) do cán bộ khai báo ở AdminWeb →
// Nội dung MiniApp → "Liên kết dùng trong app" → "Tên miền khác được phép mở"
// (SiteInfo.links.allowedDomains). MiniApp đọc cùng danh sách đó (utils/open-external.js).
// Biến môi trường cũ ALLOWED_LINK_DOMAINS (nếu còn trong .env) vẫn được cộng vào để không
// mất cấu hình đang chạy — nên chuyển hết sang AdminWeb rồi xoá biến đó.

const TTL_MS = 60 * 1000;
let cache = null;
let cachedAt = 0;

function normalizeDomains(list) {
  const arr = Array.isArray(list) ? list : String(list || "").split(/[\s,;]+/);
  const out = arr
    .map((d) =>
      String(d || "")
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .replace(/[/?#].*$/, "")
        .replace(/^\*\./, "")
        .replace(/^www\./, "")
        .replace(/^\.+/, "")
    )
    .filter(Boolean);
  return [...new Set(out)];
}

const envDomains = () => normalizeDomains(config.allowedLinkDomains);

/** Danh sách tên miền thêm (đã chuẩn hoá), cache 60 giây; PUT /api/site-info gọi invalidate(). */
async function getAllowedDomains() {
  if (cache && Date.now() - cachedAt < TTL_MS) return cache;
  try {
    const info = await SiteInfo.findOne().select("links").lean();
    cache = normalizeDomains([...normalizeDomains(info?.links?.allowedDomains), ...envDomains()]);
    cachedAt = Date.now();
  } catch (err) {
    console.error("[linkPolicy] Không đọc được SiteInfo:", err.message);
    if (!cache) return envDomains();
  }
  return cache;
}

function invalidate() {
  cache = null;
  cachedAt = 0;
}

/**
 * Kiểm tra đồng bộ. `extra` = danh sách đã lấy bằng getAllowedDomains(); không truyền thì
 * dùng bản cache gần nhất (hoặc chỉ biến môi trường nếu chưa đọc DB lần nào).
 */
function isAllowedExternalUrl(url, extra) {
  let host;
  try {
    const u = new URL(String(url));
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    host = u.hostname.toLowerCase();
  } catch {
    return false;
  }
  if (host === "gov.vn" || host.endsWith(".gov.vn")) return true;
  const list = extra || cache || envDomains();
  return list.some((d) => host === d || host.endsWith(`.${d}`));
}

/** Bản async: tự lấy danh sách tên miền thêm. */
async function checkExternalUrl(url) {
  return isAllowedExternalUrl(url, await getAllowedDomains());
}

module.exports = { isAllowedExternalUrl, checkExternalUrl, getAllowedDomains, normalizeDomains, invalidate };
