require("dotenv").config();
const path = require("path");

module.exports = {
  port: process.env.PORT || 4000,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET || "tuyenhoa-jwt-secret-2026",

  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },

  upstash: {
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  },

  zalo: {
    appId: process.env.ZALO_APP_ID,
    appSecret: process.env.ZALO_APP_SECRET,
    oaToken: process.env.ZALO_OA_TOKEN,
    refreshToken: process.env.ZALO_REFRESH_TOKEN,
    // Khoá bí mật OA (oa.zalo.me → Cài đặt → Bảo mật) — dùng để xác thực chữ ký
    // webhook (X-ZEvent-Signature), KHÁC với ZALO_APP_SECRET. Để trống thì
    // webhook vẫn nhận request bình thường, chỉ bỏ qua bước xác thực chữ ký.
    oaSecretKey: process.env.ZALO_OA_SECRET_KEY || "",
    // ID Official Account — MiniApp dùng cho nút Quan tâm/Bỏ quan tâm OA ở tab
    // Công dân. Trống thì ẩn nút (xem docs/SETUP_CHECKLIST.md).
    oaId: process.env.ZALO_OA_ID || "",
  },

  corsOrigin: process.env.CORS_ORIGIN || "*",

  // CŨ — tên miền ngoài .gov.vn được phép mở giờ khai báo ở AdminWeb → Nội dung MiniApp →
  // "Tên miền khác được phép mở" (SiteInfo.links.allowedDomains). Biến này (nếu còn) vẫn được
  // cộng thêm để không mất cấu hình đang chạy. Xem utils/linkPolicy.js.
  allowedLinkDomains: process.env.ALLOWED_LINK_DOMAINS || "",

  // URL công khai của Backend — để tạo LINK TUYỆT ĐỐI cho file gửi qua Zalo OA
  // (Zalo cần URL đầy đủ https://...; link tương đối bị bọc thành zalo.me/nf).
  publicUrl: process.env.PUBLIC_URL || "https://tuyenhoaapi.dxvtech.vn",

  // ===== Trợ lý số (Claude API) — tự tắt (503) nếu thiếu API key =====
  anthropic: {
    apiKey: process.env.ANTHROPIC_API_KEY || "",
    model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5",
  },

  // Thư mục chứa media tĩnh nặng (video Kỹ năng PCTT) — nằm ngoài git, phục vụ
  // qua express.static, không bị đụng tới bởi git pull / npm ci khi deploy.
  mediaDir: process.env.MEDIA_DIR || path.join(__dirname, "..", "..", "media"),

  // ===== Lịch cắt điện (EVN CPC public API) =====
  // TODO: chưa xác định điện lực phụ trách xã Tuyên Hóa (Quảng Trị, thuộc EVN CPC)
  // — để trống orgCode/subOrgCode/XENVN_URL thì đồng bộ tự bỏ qua (xem
  // docs/SETUP_CHECKLIST.md). Không đoán mã.
  evncpc: {
    apiUrl: process.env.EVNCPC_API_URL || "https://cskh-api.cpc.vn/api/remote/outages/area",
    orgListUrl:
      process.env.EVNCPC_ORG_LIST_URL || "https://cskh-api.cpc.vn/api/remote/organizations",
    orgCode: process.env.EVNCPC_ORG_CODE || "",
    subOrgCode: process.env.EVNCPC_SUBORG_CODE || "",
    // GitHub Actions cron job (sync-lich-cup-dien.yml) gọi EVN CPC từ hạ tầng
    // GitHub rồi đẩy dữ liệu qua route ingest này (VPS có thể bị chặn gọi thẳng
    // cskh-api.cpc.vn — xem README của workflow).
    ingestSecret: process.env.LICH_CUP_DIEN_INGEST_SECRET || "",
    // Nguồn chính: cào trang bên thứ 3 xenvn.com (đăng lại lịch cắt điện EVN).
    // Xã Tuyên Hóa thuộc Điện lực Tuyên Hóa (PC Quảng Bình cũ, mã pc01ee) — lấy
    // từ trang tỉnh https://xenvn.com/lich-cup-dien/tinh-quang-binh-quang-tri/
    // (do xã cung cấp, đã kiểm tra 16/11/2026). Trang gồm mọi trạm của điện lực
    // (nhiều xã) — MiniApp có bộ lọc Khu vực.
    xenvnUrl: process.env.XENVN_URL || "https://xenvn.com/lich-cup-dien/dien-luc-tuyen-hoa-pc01ee/",
  },

  // ===== Văn bản - Chính sách =====
  // TODO: chưa xác nhận cổng thông tin điều hành của xã Tuyên Hóa — để trống
  // thì vanBanTuyenHoaService tự bỏ qua đồng bộ (không cào nhầm site khác).
  vanBanSourceUrl: process.env.VAN_BAN_SOURCE_URL || "",

  // ===== Tin tức + Chỉ đạo điều hành (trang TTĐT xã, nền 3cms Quảng Trị) =====
  // Do xã cung cấp 16/11/2026. Parser: services/newsScrapeService.js.
  newsSourceUrl: process.env.NEWS_SOURCE_URL || "https://tuyenhoa.quangtri.gov.vn/tin-tuc-su-kien",
  chiDaoSourceUrl:
    process.env.CHI_DAO_SOURCE_URL || "https://tuyenhoa.quangtri.gov.vn/thong-tin-chi-ao-ieu-hanh",

  // ===== Cổng góp ý 1022 (gopy.danang.gov.vn) — đồng bộ phản ánh sang hệ thống thành phố =====
  // Xác thực: HTTP Basic Auth. Bắt buộc User-Agent trình duyệt (WAF chặn UA lạ).
  // Thiếu baseUrl/username/password thì tính năng tự tắt (isConfigured=false).
  // Hệ thống của TP Đà Nẵng — KHÔNG áp dụng cho xã Tuyên Hóa (tỉnh Quảng Trị),
  // để trống. Khi tắt, mã phản ánh do hệ thống tự cấp (feedbackCodeService.js).
  cgy1022: {
    baseUrl: process.env.CGY1022_BASE_URL || "",
    username: process.env.CGY1022_USERNAME || "",
    password: process.env.CGY1022_PASSWORD || "",
    gopyPath: process.env.CGY1022_GOPY_PATH || "/api/gopy",
    userId: process.env.CGY1022_USER_ID || "0",
    defaultEmail: process.env.CGY1022_DEFAULT_EMAIL || "",
    // QUAN TRỌNG: nguonGopY phải khớp CHÍNH XÁC giá trị đã đăng ký sẵn phía 1022
    // cho tài khoản đang dùng — gửi giá trị lạ → 404 "does not exist" (đã gặp
    // thật ở Thăng Điền/Đại Lộc, nơi chỉ "Zalo" được đăng ký sẵn).
    nguon: process.env.CGY1022_NGUON || "Góp ý Zalo",
    // JSON map tên danh mục → linhVucId của 1022, VD: {"Môi trường": 4}
    linhVucMap: process.env.CGY1022_LINHVUC_MAP || "{}",
    linhVucDefault: process.env.CGY1022_LINHVUC_DEFAULT || "",
  },

  // ===== Tự động đăng tin cào lên Zalo OA (Nội dung dạng Bài viết) =====
  // Dùng CHUNG token OA của zaloToken.js (KHÔNG tạo token store riêng — tránh
  // 2 nơi refresh đá nhau làm hỏng token production). Tắt mặc định; bật bằng
  // ZALO_ARTICLE_ENABLED=true trên VPS sau khi đã chạy backfill để không dồn
  // tin cũ lên OA.
  // Luồng tự động (tạo bài OA, gửi thẻ tin) chỉ nhận tin đăng trong N ngày gần nhất —
  // tin cũ hơn chỉ gửi được khi cán bộ bấm gửi tay ở AdminWeb.
  newsAutoMaxAgeDays: Number(process.env.NEWS_AUTO_MAX_AGE_DAYS) > 0 ? Number(process.env.NEWS_AUTO_MAX_AGE_DAYS) : 3,
  zaloArticle: {
    enabled: (process.env.ZALO_ARTICLE_ENABLED || "false").toLowerCase() === "true",
    // Ảnh cover mặc định khi tin không có ảnh (Zalo Article bắt buộc có cover)
    defaultCover: process.env.ZALO_ARTICLE_DEFAULT_COVER || "",
    // Cờ RIÊNG cho bước broadcast (gửi bài đã tạo tới toàn bộ follower) — tách
    // khỏi "enabled" (chỉ tạo bài) vì cần quyền Zalo khác + rủi ro cao hơn hẳn
    // (không thể thu hồi sau khi gửi). Bật bằng ZALO_BROADCAST_ENABLED=true.
    broadcastEnabled: (process.env.ZALO_BROADCAST_ENABLED || "false").toLowerCase() === "true",
  },
};
