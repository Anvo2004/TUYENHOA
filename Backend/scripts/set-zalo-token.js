// Nạp CẶP TOKEN ZALO OA MỚI vào DB (collection Setting) khi refresh token cũ đã bị Zalo
// vô hiệu (log "[zaloToken] proactive refresh failed ... -14014 Invalid refresh token").
// zaloToken.js chỉ đọc ZALO_OA_TOKEN / ZALO_REFRESH_TOKEN từ .env ở LẦN ĐẦU (DB trống);
// sau đó luôn dùng bản trong DB — nên sửa .env thôi là chưa đủ.
//
// CHỈ CHẠY TRÊN VPS (không chạy ở máy local: 2 nơi cùng dùng 1 refresh token sẽ làm hỏng token):
//   1. Lấy cặp token mới của OA (Zalo for Developers → ứng dụng → Official Account API).
//   2. Ghi vào Backend/.env: ZALO_OA_TOKEN=... và ZALO_REFRESH_TOKEN=...
//   3. cd Backend && node scripts/set-zalo-token.js
//   4. pm2 restart tuyenhoa-backend --update-env   (token được cache trong bộ nhớ)
const mongoose = require("mongoose");
const config = require("../src/config");
const Setting = require("../src/models/Setting");

const KEYS = {
  accessToken: "tuyenhoa_zalo_access_token",
  refreshToken: "tuyenhoa_zalo_refresh_token",
  expiresAt: "tuyenhoa_zalo_expires_at",
};
const EXPIRES_IN_MS = 90000 * 1000; // token OA mới cấp còn ~25 giờ (như zaloToken.js)
const mask = (t) => (t ? `${t.slice(0, 6)}…${t.slice(-4)} (${t.length} ký tự)` : "(trống)");

async function main() {
  const accessToken = config.zalo.oaToken;
  const refreshToken = config.zalo.refreshToken;
  if (!accessToken || !refreshToken) {
    console.error("Thiếu ZALO_OA_TOKEN hoặc ZALO_REFRESH_TOKEN trong .env — không làm gì.");
    process.exit(1);
  }
  await mongoose.connect(config.mongoUri);
  const old = await Setting.findOne({ key: KEYS.refreshToken }).lean();
  if (old && old.value === refreshToken) {
    console.log("Refresh token trong .env TRÙNG bản đang có trong DB — có thể chưa thay token mới. Vẫn ghi lại.");
  }
  const expiresAt = String(Date.now() + EXPIRES_IN_MS);
  for (const [key, value] of [[KEYS.accessToken, accessToken], [KEYS.refreshToken, refreshToken], [KEYS.expiresAt, expiresAt]]) {
    await Setting.findOneAndUpdate({ key }, { value }, { upsert: true });
  }
  console.log("Đã nạp token mới vào DB:");
  console.log("  access_token :", mask(accessToken));
  console.log("  refresh_token:", mask(refreshToken));
  console.log("  hết hạn      :", new Date(Number(expiresAt)).toISOString());
  console.log("Tiếp theo: pm2 restart tuyenhoa-backend --update-env");
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
