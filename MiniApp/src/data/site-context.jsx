import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { setNavigationBarTitle } from "zmp-sdk/apis";
import API_BASE_URL from "./api-config.js";
import { setAllowedDomains } from "../utils/open-external.js";

// Toàn bộ thông tin nhận diện xã (tên, tỉnh, liên hệ, nội dung trang Dịch vụ, trợ lý...)
// nằm ở Backend (collection SiteInfo, sửa trong AdminWeb → "Nội dung MiniApp") — MiniApp
// KHÔNG ghi cứng. Đổi thông tin chỉ cần cập nhật ở AdminWeb, không phải build/deploy lại.
// Khi chưa tải xong hoặc backend chưa có dữ liệu, các chuỗi là "" và giao diện tự ẩn
// phần đó hoặc dùng từ chung ("UBND xã") thay vì hiện tên xã sai.
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");
const str = (v) => (typeof v === "string" ? v.trim() : "");
const list = (v) => (Array.isArray(v) ? v.filter((x) => (typeof x === "string" ? x.trim() : x)) : []);

function derive(info) {
  const b = info?.branding || {};
  const contact = info?.contact || {};
  const unit = str(b.unitType);
  const name = str(b.communeName);
  const phrase = name ? `${unit ? `${unit} ` : ""}${name}` : ""; // "xã ..."
  return {
    info: info || {},
    contact,
    zaloOA: info?.zaloOA || {},
    guide: info?.servicesGuide || {},
    assistant: info?.assistant || {},
    links: info?.links || {},
    names: {
      appName: str(b.appName),
      shortName: str(b.shortName),
      communeName: name,
      phrase,
      title: cap(phrase), // "Xã ..."
      office: str(contact.officeName) || (phrase ? `UBND ${phrase}` : ""),
      province: str(b.province),
      provinceShort: str(b.provinceShort),
      badge: str(b.badge),
      slogan: str(b.slogan),
      mergedFrom: list(b.mergedFrom),
      // Logo + kích thước/kiểu khung: khung "Logo MiniApp" ở AdminWeb (components/site-logo.jsx).
      logoUrl: str(b.logoUrl),
      logoWidth: b.logoWidth,
      logoHeight: b.logoHeight,
      logoShape: str(b.logoShape),
      // Ảnh nền đầu Trang chủ: khung "Ảnh banner Trang chủ" ở AdminWeb (th-ui.jsx).
      heroImages: list(b.heroImages),
    },
  };
}

const EMPTY = derive(null);
const SiteContext = createContext({ ...EMPTY, loaded: false });

export const SiteProvider = ({ children }) => {
  const [info, setInfo] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE_URL}/api/public/site-info`)
      .then((res) => res.json())
      .then((data) => {
        // Tên miền ngoài .gov.vn được phép mở — AdminWeb → "Tên miền khác được phép mở".
        setAllowedDomains(data?.links?.allowedDomains);
        setInfo(data || {});
      })
      .catch(() => setInfo({}))
      .finally(() => setLoaded(true));
  }, []);

  const value = useMemo(() => ({ ...derive(info), loaded }), [info, loaded]);

  // Tiêu đề tab/thanh tiêu đề Zalo theo tên app trong SiteInfo (app-config.json chỉ
  // là tên hiện lúc khởi động, theo tên đăng ký trên Zalo Mini App Console).
  const appName = value.names.appName;
  useEffect(() => {
    if (!appName) return;
    document.title = appName;
    try {
      setNavigationBarTitle({ title: appName })?.catch?.(() => {});
    } catch {
      // Ngoài Zalo (trình duyệt) không có thanh tiêu đề native — bỏ qua.
    }
  }, [appName]);
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
};

export const useSite = () => useContext(SiteContext);

// "tỉnh Quảng Trị" giữa câu (SiteInfo lưu "Tỉnh ..." viết hoa đầu).
export const lowerFirst = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : "");
