// Nạp CẶP TOKEN ZALO OA MỚI vào bảng riêng `zalo_tokens` (models/ZaloToken.js).
// Chỉ cần khi refresh token đã chết hẳn (AdminWeb/log báo gia hạn lỗi -14014
// liên tục nhiều giờ). Bình thường KHÔNG cần: Backend tự gia hạn trước khi hết hạn.
//
// CHỈ CHẠY TRÊN VPS (không chạy ở máy local: 2 nơi cùng dùng 1 refresh token sẽ làm hỏng token):
//   1. Lấy cặp token mới của OA (Zalo for Developers → ứng dụng → Official Account API).
//   2. Ghi vào Backend/.env: ZALO_OA_TOKEN=... và ZALO_REFRESH_TOKEN=...
//   3. cd Backend && node scripts/set-zalo-token.js
// Backend đang chạy tự nhận token mới trong ~1 phút (đọc lại bảng), không cần restart.
const mongoose = require("mongoose");
const config = require("../src/config");
const ZaloToken = require("../src/models/ZaloToken");

const EXPIRES_IN_MS = 90000 * 1000; // token OA mới cấp còn ~25 giờ
const mask = (t) => (t ? `${t.slice(0, 6)}…${t.slice(-4)} (${t.length} ký tự)` : "(trống)");

async function main() {
  const accessToken = config.zalo.oaToken;
  const refreshToken = config.zalo.refreshToken;
  if (!accessToken || !refreshToken) {
    console.error("Thiếu ZALO_OA_TOKEN hoặc ZALO_REFRESH_TOKEN trong .env — không làm gì.");
    process.exit(1);
  }
  await mongoose.connect(config.mongoUri);
  const old = await ZaloToken.findOne({ name: "oa" }).lean();
  if (old && old.refreshToken === refreshToken) {
    console.log("Refresh token trong .env TRÙNG bản đang có trong DB — có thể chưa thay token mới. Vẫn ghi lại.");
  }
  const expiresAt = new Date(Date.now() + EXPIRES_IN_MS);
  await ZaloToken.findOneAndUpdate(
    { name: "oa" },
    {
      $set: {
        accessToken,
        refreshToken,
        expiresAt,
        source: "manual",
        failCount: 0,
        lastError: "",
        lastErrorAt: null,
        lockUntil: null,
        lockId: "",
      },
    },
    { upsert: true }
  );
  console.log("Đã nạp token mới vào bảng zalo_tokens:");
  console.log("  access_token :", mask(accessToken));
  console.log("  refresh_token:", mask(refreshToken));
  console.log("  hết hạn      :", expiresAt.toISOString());
  console.log("Backend tự dùng token mới trong ~1 phút (không cần restart).");
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
