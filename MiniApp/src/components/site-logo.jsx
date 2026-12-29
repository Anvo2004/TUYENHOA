import React from "react";
import { useSite } from "../data/site-context.jsx";
import defaultLogo from "../static/logo-tuyenhoa.png";

// Logo của xã — ảnh, kích thước, kiểu khung đều đổi ở AdminWeb → Nội dung MiniApp →
// khung "Logo MiniApp" (Backend/src/routes/siteLogo.js, lưu SiteInfo.branding). Không có
// giá trị thì dùng logo đóng gói sẵn, 46×46, khung tròn.
//
// - variant "bar":  thanh thương hiệu (đầu Trang chủ + các tab chính) — đúng chiều rộng ×
//                   chiều cao cán bộ chỉnh (khoá tỉ lệ ở AdminWeb thì không méo).
// - variant "sm":   đầu trang con, Trợ lý — cùng tỉ lệ, cao 30px.
// - variant "card": thẻ Liên hệ / Công dân — cùng tỉ lệ, cao 52px (hoặc `height` truyền vào).
// Logo quá dài thì giới hạn chiều rộng = 2 × chiều cao. AdminWeb (LogoManager.jsx) mô
// phỏng đúng các cỡ này — đổi ở đây thì đổi cả bên đó.
const LIMITS = { min: 30, max: 80 };
const DEFAULTS = { width: 46, height: 46 };
const HEIGHTS = { sm: 30, card: 52 };

const sizeOr = (v, fallback) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= LIMITS.min && n <= LIMITS.max ? n : fallback;
};

export function logoBox(names, variant = "bar", heightOverride) {
  const w = sizeOr(names.logoWidth, DEFAULTS.width);
  const h = sizeOr(names.logoHeight, DEFAULTS.height);
  if (variant === "bar") return { width: w, height: h };
  const target = heightOverride || HEIGHTS[variant] || HEIGHTS.card;
  let width = Math.round((target * w) / h);
  let height = target;
  if (width > target * 2) {
    width = target * 2;
    height = Math.round((width * h) / w);
  }
  return { width, height };
}

export default function SiteLogo({ variant = "bar", height: heightOverride, style, alt = "" }) {
  const { names } = useSite();
  const { width, height } = logoBox(names, variant, heightOverride);
  const round = names.logoShape !== "free";
  return (
    <img
      src={names.logoUrl || defaultLogo}
      alt={alt}
      width={width}
      height={height}
      // Khung tròn: viền trắng + bóng như thiết kế (.th-logo). Giữ nguyên hình: không cắt,
      // không viền/nền — logo nền trong suốt hiện đúng hình.
      className={round ? `th-logo${variant === "sm" ? " th-logo--sm" : ""}` : "th-logo-free"}
      style={{ flex: `0 0 ${width}px`, width, height, objectFit: round ? "cover" : "contain", ...style }}
    />
  );
}
