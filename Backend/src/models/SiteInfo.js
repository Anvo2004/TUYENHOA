const mongoose = require("mongoose");

// Singleton — 1 document chứa MỌI thông tin nhận diện của xã hiển thị trong MiniApp,
// AdminWeb và tin nhắn Zalo. Sửa ở AdminWeb → "Nội dung MiniApp"; KHÔNG ghi cứng
// tên/liên hệ của xã trong code. Khối mới PHẢI khai báo ở đây (Mongoose bỏ key lạ),
// thêm ô sửa vào GROUPS (SiteContentPage.jsx) và đường dẫn vào KEYS
// (scripts/backfill-site-info-keys.js).
const siteInfoSchema = new mongoose.Schema({
  // { officeName, address, phone, hotline, hotline2, email, website, workHours, mapUrl, pcttPhone,
  //   chairman: { name, title, phone }, policeStation: { name, address, phone } }
  contact: { type: mongoose.Schema.Types.Mixed, default: {} },
  zaloOA: { type: mongoose.Schema.Types.Mixed, default: {} }, // { id, name, description }
  digitalTransform: { type: mongoose.Schema.Types.Mixed, default: {} }, // { title, tags, href }
  // Nhận diện xã: { appName, shortName, unitType ("xã"|"phường"), communeName, province,
  //   provinceShort, badge, slogan, mergedFrom: [string], logoUrl, heroImages: [url],
  //   latitude, longitude, boundarySearch }
  branding: { type: mongoose.Schema.Types.Mixed, default: {} },
  // Trang Dịch vụ: { perks: [string], steps: [{ title, desc }] }
  servicesGuide: { type: mongoose.Schema.Types.Mixed, default: {} },
  // Trợ lý AI: { name, topics: [string], suggestions: [string] }
  assistant: { type: mongoose.Schema.Types.Mixed, default: {} },
  // Liên kết ngoài dùng trong app (icon "Tiện ích" nằm ở AppLink): { traCuuHoSo }
  links: { type: mongoose.Schema.Types.Mixed, default: {} },
  updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("SiteInfo", siteInfoSchema);
