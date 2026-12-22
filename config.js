// ===== CẤU HÌNH TRANG ÔN LUYỆN — giảng viên chỉ cần sửa file này =====
window.APP_CONFIG = {
  siteTitle: "Ôn luyện Toán",
  subtitle: "Bộ môn Toán · Trường Đại học FPT Cần Thơ",

  // "roster": đăng nhập bằng MSSV + mật khẩu có trong data/students.json
  // "open"  : chỉ nhập MSSV + họ tên, không cần mật khẩu
  loginMode: "roster",

  // Dán URL Web App của Google Apps Script (xem apps-script/Code.gs) để
  // gửi kết quả từng bài làm về Google Sheet của giảng viên. Để trống = không gửi.
  resultEndpoint: "",

  // Tỉ lệ câu khi sinh viên chọn mức "Tổng hợp"
  mixRatio: { biet: 0.4, hieu: 0.3, vandung: 0.3 },

  // Số giây gợi ý cho mỗi câu khi bật đồng hồ
  secondsPerQuestion: { biet: 60, hieu: 90, vandung: 150 },

  // Số câu mặc định
  defaultCount: 10
};
