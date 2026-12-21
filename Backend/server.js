const mongoose = require("mongoose");
const config = require("./src/config");
const app = require("./src/app");
const catDienService = require("./src/services/catDienService");
const vanBanService = require("./src/services/vanBanTuyenHoaService");
const newsScrapeService = require("./src/services/newsScrapeService");
const zaloNewsService = require("./src/services/zaloNewsService");
const newsCardService = require("./src/services/newsCardService");
const { startCgy1022Retry } = require("./src/services/cgy1022RetryService");
const { startCgy1022StatusPolling } = require("./src/services/cgy1022StatusService");
const { ensureVillages } = require("./src/services/villageService");
const zaloToken = require("./src/utils/zaloToken");

async function main() {
  await mongoose.connect(config.mongoUri);
  console.log("[server] MongoDB connected");
  await ensureVillages();

  app.listen(config.port, () => {
    console.log(`[server] Listening on port ${config.port}`);
  });

  // Nạp token Zalo OA + hẹn giờ tự gia hạn NGAY khi khởi động — không chờ lời gọi
  // Zalo đầu tiên (trước đây nếu không có ai gọi Zalo sau restart thì không gia hạn).
  zaloToken.ensureInit().catch((err) => console.error("[zaloToken] Khởi tạo lỗi:", err.message));

  catDienService.startAutoSync();
  vanBanService.startAutoSync();
  newsScrapeService.startAutoSync();
  zaloNewsService.startAutoPost();
  newsCardService.startAutoSend();
  startCgy1022Retry();
  startCgy1022StatusPolling();
}

main().catch((err) => {
  console.error("[server] Fatal startup error:", err);
  process.exit(1);
});
