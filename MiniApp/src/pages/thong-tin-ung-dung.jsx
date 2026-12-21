import React from "react";
import { Page, Header, Box } from "zmp-ui";
import { openExternal } from "../utils/open-external.js";
import logo from "../static/logo-tuyenhoa.png";
import { useSite, lowerFirst } from "../data/site-context.jsx";

// Nguồn tư liệu hiển thị ở cuối trang. Bộ icon 3D và logo là của bộ giao diện
// "Tuyên Hóa Số" (không cần ghi công bên thứ ba); phông Be Vietnam Pro theo
// giấy phép SIL Open Font License.
const CREDITS = [
  { label: "Bộ icon & giao diện", value: "Bộ Xanh dương (thiết kế riêng cho ứng dụng)" },
  { label: "Phông chữ", value: "Be Vietnam Pro (SIL OFL)" },
];

const ThongTinUngDungPage = () => {
  const { names } = useSite();
  const office = names.office || "UBND xã";
  return (
  <Page className="page-about">
    <Header title="Thông tin ứng dụng" />

    <Box className="section">
      <div className="about-card">
        <img className="about-card__logo" src={names.logoUrl || logo} alt="" />
        {names.appName && <div className="about-card__name">{names.appName}</div>}
        <div className="about-card__desc">
          Ứng dụng chính quyền số của {office}
          {names.province ? `, ${lowerFirst(names.province)}` : ""}
        </div>
        <div className="about-card__version">Phiên bản 1.0.0</div>
      </div>

      <div className="about-block">
        <div className="about-block__title">Nguồn tư liệu & hình ảnh</div>
        {CREDITS.map((item) => (
          <button
            key={item.label}
            type="button"
            className="about-row"
            onClick={item.href ? () => openExternal(item.href) : undefined}
            disabled={!item.href}
          >
            <span className="about-row__label">{item.label}</span>
            <span className="about-row__value">{item.value}</span>
          </button>
        ))}
      </div>

      <p className="about-note">
        Mọi góp ý về ứng dụng xin gửi qua mục Phản ánh hoặc liên hệ trực tiếp
        UBND xã.
      </p>
    </Box>
  </Page>
  );
};

export default ThongTinUngDungPage;
