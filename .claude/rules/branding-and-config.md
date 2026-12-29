# Rebrand sang một xã khác (fork lần nữa)

Dự án này là fork MINIAPP_THANGDIEN → MINIAPP_TRALIEN → MINIAPP_TUYENHOA — codebase này KHÔNG
multi-tenant (không có `tenantId`/field phân biệt xã trong model), mỗi xã là
1 checkout riêng. Nếu cần fork MINIAPP_TUYENHOA này sang xã khác, các điểm
chạm cần sửa (đã áp dụng khi tạo dự án này từ Trà Liên):

| File | Cần sửa |
|---|---|
| `docker-compose.yml` | `container_name`, tên network |
| `.github/workflows/deploy.yml`, `sync-lich-cup-dien.yml` | tên workflow, đường dẫn VPS (`/var/www/...`), tên PM2 process, mã `EVNCPC_ORG_CODE`/`SUBORG_CODE` |
| `Backend/package.json`, `MiniApp/package.json`, `Frontend/AdminWeb/package.json` | trường `name` |
| `Backend/src/config/index.js` | `jwtSecret` fallback, `publicUrl` fallback, `vanBanSourceUrl`, `newsSourceUrl`, `evncpc.*`, `cgy1022.defaultEmail` — **không đoán URL/mã của xã mới, để rỗng + TODO nếu chưa xác nhận** |
| `Backend/src/app.js` | thẻ `zalo-platform-site-verification` (riêng theo domain, không tái dùng) |
| `MiniApp/zmp-cli.json`, `MiniApp/.env.example` | `appId` (Zalo Mini App ID — đăng ký mới trong Zalo Mini App Console) |
| `MiniApp/app-config.json` | `title`/`headerTitle` |
| `MiniApp/src/data/api-config.js` | domain Backend production (hardcode, không qua .env) |
| `MiniApp/vite.config.js` | `preview.allowedHosts` |
| `MiniApp/src/static/*`, `Frontend/AdminWeb/src/images/*`, `Backend/public/brand/*` | logo, ảnh banner **mặc định** (dùng khi cán bộ chưa tải ảnh ở AdminWeb → Nội dung MiniApp; `public/brand/hero/` và `public/brand/logo-<xã>.png` là bản sao để AdminWeb xem trước — đổi tên file logo thì sửa `DEFAULT_FILE` trong `routes/siteLogo.js`) |
| `Backend/scripts/seed-site-content.js` | `SITE_INFO` (tên, liên hệ, toạ độ, OA, trợ lý...), Dân số, Du lịch, Văn hóa — **dữ liệu thật của xã mới**, ghi nguồn; chưa xác minh thì để rỗng + TODO |
| `Backend/src/data/villages.js`, `di-tich.js`, `lanh-dao.js` | danh mục thôn/di tích/lãnh đạo của xã mới (xoá dữ liệu xã cũ) |

### KHÔNG cần sửa khi fork (đọc từ SiteInfo — sửa ở AdminWeb → "Nội dung MiniApp")

Từ 21/12/2026 các file sau không còn chuỗi riêng của xã: `MiniApp/src/components/th/th-ui.jsx`
(thanh thương hiệu, ảnh đầu trang), mọi `MiniApp/src/pages/*.jsx`, `MiniApp/index.html`,
`Frontend/AdminWeb/src/components/layout/Sidebar.jsx`, `LoginPage.jsx` (toạ độ + ranh giới),
`DashboardPage.jsx`, `Frontend/AdminWeb/index.html`, `Backend/src/app.js` (trang
`/dieu-khoan-su-dung`), `routes/publicFeedback.js` (lời cảm ơn Zalo), `services/cgy1022Service.js`,
`services/assistantService.js` (prompt), `routes/publicLookup.js` (reverse-geocode), nguồn văn bản.
Sau khi deploy xã mới: điền các ô ở AdminWeb → "Nội dung MiniApp" (hoặc seed DB mới).

## Nguyên tắc khi rebrand

- Chuỗi nhận diện xã (tên, slug container/package) — tìm-thay an toàn, mechanical.
- URL/mã của bên thứ ba đặc thù theo xã (cổng thông tin điện tử, mã điện lực
  EVN CPC, tài khoản CGY1022) — **KHÔNG suy ra bằng tìm-thay** (vd.
  `thangdien.danang.gov.vn` → `tralien.danang.gov.vn` gần như chắc chắn sai,
  domain đó có thể không tồn tại). Để rỗng + comment TODO, dựa vào
  `docs/SETUP_CHECKLIST.md` để xác nhận với xã trước khi điền.
- Nội dung mẫu/dữ liệu đã cào (tin tức, ảnh) của xã cũ — xoá hẳn, không đổi
  tên rồi giữ lại (nội dung KHÔNG áp dụng cho xã mới, kể cả sau khi đổi tên).
