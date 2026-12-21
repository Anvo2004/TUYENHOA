// Ghi `publishedAt` (ngày đăng thật) cho các tin đã cào trước khi có trường này.
// Trên cổng 3cms của xã, `nid` = mốc tạo bài (mili giây) → publishedAt = new Date(nid).
// An toàn để chạy lại (chỉ sửa tin còn thiếu). Chạy: cd Backend && node scripts/backfill-news-published-at.js
const mongoose = require("mongoose");
const config = require("../src/config");
const News = require("../src/models/News");

async function main() {
  await mongoose.connect(config.mongoUri);
  const docs = await News.find({ $or: [{ publishedAt: null }, { publishedAt: { $exists: false } }] }).select("nid").lean();
  let n = 0;
  for (const d of docs) {
    if (!d.nid) continue;
    await News.updateOne({ _id: d._id }, { $set: { publishedAt: new Date(d.nid) } });
    n++;
  }
  console.log(`Đã ghi publishedAt cho ${n}/${docs.length} tin.`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
