const mongoose = require("mongoose");

// Cặp token Zalo OA (access + refresh) — bảng riêng, 1 document `name: "oa"`.
// CHỈ utils/zaloToken.js đọc/ghi bảng này (tự gia hạn trước khi hết hạn); nạp
// cặp token mới bằng tay: scripts/set-zalo-token.js. Không trả token ra API.
// Trước 22/12/2026 token nằm trong collection `settings` (3 key
// tuyenhoa_zalo_*) — zaloToken.js tự chuyển sang đây ở lần chạy đầu.
const ZaloTokenSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, default: "oa" },
    accessToken: { type: String, default: "" },
    refreshToken: { type: String, default: "" },
    expiresAt: { type: Date, default: null }, // hết hạn access token (Zalo trả expires_in)
    refreshedAt: { type: Date, default: null }, // lần đổi token thành công gần nhất
    source: { type: String, default: "" }, // env | settings | refresh | manual
    refreshCount: { type: Number, default: 0 },
    failCount: { type: Number, default: 0 }, // số lần gia hạn lỗi liên tiếp
    lastError: { type: String, default: "" },
    lastErrorAt: { type: Date, default: null },
    // Khoá chống 2 tiến trình cùng gia hạn: Zalo xoay refresh_token mỗi lần đổi,
    // tiến trình thứ 2 dùng refresh_token cũ → -14014 làm chết token.
    lockUntil: { type: Date, default: null },
    lockId: { type: String, default: "" },
  },
  { timestamps: true, collection: "zalo_tokens" }
);

module.exports = mongoose.model("ZaloToken", ZaloTokenSchema);
