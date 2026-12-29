const express = require("express");
const config = require("../config");
const { isAllowedExternalUrl, getAllowedDomains } = require("../utils/linkPolicy");
const { prepareMiniAppLinks } = require("../utils/miniAppLinks");
const catDienService = require("../services/catDienService");
const vanBanService = require("../services/vanBanTuyenHoaService");
const newsScrapeService = require("../services/newsScrapeService");
const { getSiteIdentity } = require("../services/siteIdentity");
const TroCapSchedule = require("../models/TroCapSchedule");
const LichYTe = require("../models/LichYTe");
const Notice = require("../models/Notice");
const Village = require("../models/Village");
const DiTich = require("../models/DiTich");
const LanhDao = require("../models/LanhDao");
const DanSo = require("../models/DanSo");
const DuLich = require("../models/DuLich");
const VanHoa = require("../models/VanHoa");
const SiteInfo = require("../models/SiteInfo");
const ThuTucHanhChinh = require("../models/ThuTucHanhChinh");
const AppLink = require("../models/AppLink");

const router = express.Router();

// ===== Tin cào từ trang TTĐT xã (services/newsScrapeService.js) =====
// ?kind=tin-tuc (mặc định) | chi-dao (Thông tin chỉ đạo điều hành) | pctt (tin thiên tai)
const NEWS_KINDS = ["tin-tuc", "chi-dao", "pctt"];
router.get("/news", async (req, res) => {
  const kind = NEWS_KINDS.includes(req.query.kind) ? req.query.kind : "tin-tuc";
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);
  const items = await newsScrapeService.listNews(limit, kind);
  res.json({ items });
});

// ===== Lịch cắt điện =====
router.get("/lich-cup-dien", async (req, res) => {
  const { station, dateFrom, dateTo } = req.query;
  const items = await catDienService.getOutages({ station, dateFrom, dateTo });
  res.json({ items });
});

router.get("/lich-cup-dien/tram", async (req, res) => {
  const stations = await catDienService.listStations();
  const status = await catDienService.getSyncStatus();
  res.json({
    stations,
    lastSyncedAt: status?.lastRunAt || null,
    lastSyncCount: status?.lastCount ?? null,
  });
});

// VPS này không tới được cskh-api.cpc.vn (bị chặn ở tầng mạng). Một GitHub
// Actions cron job gọi EVN CPC từ hạ tầng GitHub rồi đẩy dữ liệu thô về đây,
// xác thực bằng secret dùng chung thay vì JWT (đây là máy gọi máy, không phải
// admin đăng nhập).
router.post("/lich-cup-dien/ingest", async (req, res) => {
  if (!config.evncpc.ingestSecret) {
    console.error("[CatDien] Ingest bị từ chối: LICH_CUP_DIEN_INGEST_SECRET chưa cấu hình trên Backend");
    return res.status(503).json({ error: "Ingest secret chưa được cấu hình" });
  }
  if (req.headers["x-ingest-secret"] !== config.evncpc.ingestSecret) {
    console.warn("[CatDien] Ingest bị từ chối: secret gửi lên không khớp");
    return res.status(401).json({ error: "Sai secret" });
  }
  const { items, subOrgCode } = req.body;
  if (!Array.isArray(items)) {
    return res.status(400).json({ error: "Thiếu mảng items" });
  }
  const count = await catDienService.ingestOutages(items, subOrgCode);
  res.json({ ok: true, count });
});

// ===== Văn bản - Chính sách =====
router.get("/van-ban", async (req, res) => {
  const { category, q, page } = req.query;
  const result = await vanBanService.listVanBan(category, q, page);
  res.json(result);
});

// ===== Thông báo trợ cấp xã hội =====
// Tra cứu theo tháng/năm — khớp với cách citizen tra cứu (chọn tháng, bấm tìm),
// không phải chỉ liệt kê "sắp tới" như trước.
router.get("/tro-cap", async (req, res) => {
  const now = new Date();
  const m = parseInt(req.query.thang) || now.getMonth() + 1;
  const y = parseInt(req.query.nam) || now.getFullYear();

  const from = new Date(Date.UTC(y, m - 1, 1, -7, 0, 0, 0));
  const to = new Date(Date.UTC(y, m, 0, 16, 59, 59, 999));

  const items = await TroCapSchedule.find({ ngayChiTra: { $gte: from, $lte: to } })
    .sort({ ngayChiTra: 1 })
    .limit(200)
    .lean();
  res.json({ items });
});

// ===== Lịch y tế =====
// Tra cứu theo tháng/năm, cùng pattern với /tro-cap ở trên (dữ liệu nhập tay
// qua AdminWeb, không có nguồn đồng bộ tự động).
router.get("/lich-y-te", async (req, res) => {
  const now = new Date();
  const m = parseInt(req.query.thang) || now.getMonth() + 1;
  const y = parseInt(req.query.nam) || now.getFullYear();

  const from = new Date(Date.UTC(y, m - 1, 1, -7, 0, 0, 0));
  const to = new Date(Date.UTC(y, m, 0, 16, 59, 59, 999));

  const items = await LichYTe.find({ ngayKham: { $gte: from, $lte: to } })
    .sort({ ngayKham: 1 })
    .limit(200)
    .lean();
  res.json({ items });
});

// ===== Thông báo khác =====
router.get("/thong-bao", async (req, res) => {
  const items = await Notice.find().sort({ createdAt: -1 }).limit(30).lean();
  res.json({ items });
});

// ===== Thôn xóm =====
router.get("/thon-xom", async (req, res) => {
  const items = await Village.find().sort({ thuTu: 1, ten: 1 }).lean();
  res.json({ items });
});

// ===== Di tích lịch sử - văn hóa (tra cứu, lọc ?q= theo tên/địa chỉ/mô tả) =====
router.get("/di-tich", async (req, res) => {
  const q = String(req.query.q || "").trim();
  const filter = {};
  if (q) {
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ ten: regex }, { diaChi: regex }, { tomTat: regex }, { moTa: regex }];
  }
  const items = await DiTich.find(filter).sort({ thuTu: 1, ten: 1 }).lean();
  res.json({ items });
});

// ===== Lãnh đạo xã (tiện ích "Lãnh đạo xã") =====
router.get("/lanh-dao", async (req, res) => {
  const items = await LanhDao.find().sort({ thuTu: 1, hoTen: 1 }).lean();
  res.json({ items });
});

// ===== Danh mục thủ tục hành chính (xem trước, KHÁC tra cứu hồ sơ theo mã) =====
// Hỗ trợ ?q= để lọc theo tên/lĩnh vực — dùng chung cho trang danh mục và ô
// tìm kiếm ở Trang chủ.
router.get("/thu-tuc-hanh-chinh", async (req, res) => {
  const { q = "" } = req.query;
  const filter = {};
  if (q) {
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ tenThuTuc: regex }, { linhVuc: regex }];
  }
  const items = await ThuTucHanhChinh.find(filter).sort({ order: 1, tenThuTuc: 1 }).lean();
  res.json({ items });
});

// ===== Icon/liên kết MiniApp (Tiện ích nhanh, Dịch vụ, Cổng dịch vụ công) =====
// ?section=quick_link | gov | econ | service | portal | data — xem AppLink.js để biết ý nghĩa.
router.get("/app-links", async (req, res) => {
  const { section } = req.query;
  const filter = {};
  if (section) filter.section = section;
  const [items, extra] = await Promise.all([AppLink.find(filter).sort({ order: 1, label: 1 }).lean(), getAllowedDomains()]);
  // Chốt chặn thứ 2: dù dữ liệu cũ còn liên kết không hợp lệ, MiniApp cũng không nhận được.
  res.json({ items: prepareMiniAppLinks(items).filter((it) => !it.href || isAllowedExternalUrl(it.href, extra)) });
});

// ===== Dân số / Du lịch / Văn hóa (singleton content, sửa qua admin route) =====
router.get("/dan-so", async (req, res) => {
  const doc = (await DanSo.findOne().lean()) || {};
  // Cùng danh mục mà tab Công dân dùng để chọn thôn, không dùng số nhập tay cũ.
  const soThon = await Village.countDocuments();
  res.json({ ...doc, soThon });
});

router.get("/du-lich", async (req, res) => {
  const doc = (await DuLich.findOne().lean()) || {};
  res.json(doc);
});

router.get("/van-hoa", async (req, res) => {
  const doc = (await VanHoa.findOne().lean()) || {};
  res.json(doc);
});

router.get("/site-info", async (req, res) => {
  const doc = (await SiteInfo.findOne().lean()) || {};
  res.json(doc);
});

// ============================================================
// Dịch toạ độ GPS (nút "Lấy vị trí tự động" ở Phản ánh - Kiến nghị) thành địa
// chỉ đọc được, qua Nominatim (OpenStreetMap) — GỌI TỪ BACKEND, không phải từ
// MiniApp, vì WebView Zalo Mini App thật chỉ cho fetch tới domain đã khai báo
// (cùng lý do MiniApp không tự cào tin/gọi Nominatim trực tiếp được — xem
// comment đầu newsScrapeService.js). MiniApp chỉ cần gọi domain Backend đã
// khai báo sẵn.
//
// Chỉ lấy phần chi tiết nhỏ (thôn/đường) từ Nominatim rồi tự ghép "xã Trà
// Liên, TP. Đà Nẵng" — KHÔNG dùng thẳng field hành chính cấp huyện/tỉnh của
// Nominatim vì dữ liệu OSM cho khu vực mới sáp nhập (2025) nhiều khả năng
// chưa cập nhật, có thể vẫn ghi tên xã cũ (Trà Đông/Trà Nú/Trà Kót) gây
// nhầm lẫn cho người dân.
function pickLocalDetail(address = {}) {
  const candidates = [
    address.hamlet,
    address.village,
    address.suburb,
    address.quarter,
    address.hamlet_ward,
    address.road,
  ].filter(Boolean);
  return candidates[0] || "";
}

router.get("/reverse-geocode", async (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ error: "Thiếu hoặc sai toạ độ lat/lng" });
  }

  // "Xã ..., Tỉnh ..." từ SiteInfo — không ghi cứng tên xã; chưa có thì chỉ dùng kết quả OSM.
  const FALLBACK = (await getSiteIdentity()).location;
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=jsonv2&accept-language=vi&zoom=16`;
    const r = await fetch(url, {
      headers: { "User-Agent": "UBND-Xa-MiniApp/1.0" },
    });
    const data = await r.json();
    const detail = pickLocalDetail(data.address);
    const address = detail ? [detail, FALLBACK].filter(Boolean).join(", ") : data.display_name || FALLBACK;
    res.json({ address });
  } catch (err) {
    console.warn("[ReverseGeocode] Lỗi:", err.message);
    res.json({ address: FALLBACK });
  }
});

module.exports = router;
