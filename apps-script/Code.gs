/**
 * Nhận kết quả bài làm từ trang ôn luyện và ghi vào Google Sheet.
 * 1. Tạo Google Sheet mới → Tiện ích mở rộng → Apps Script → dán toàn bộ file này.
 * 2. Triển khai → Tùy chọn triển khai mới → Loại: Ứng dụng web
 *    - Thực thi với tư cách: Tôi      - Người có quyền truy cập: Bất kỳ ai
 * 3. Sao chép URL Web App, dán vào resultEndpoint trong config.js.
 */
function doPost(e) {
  var d = JSON.parse(e.postData.contents);
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("KetQua")
        || SpreadsheetApp.getActiveSpreadsheet().insertSheet("KetQua");
  if (sh.getLastRow() === 0) {
    sh.appendRow(["Thời gian", "MSSV", "Họ tên", "Lớp", "Môn", "Đề", "Chương", "Số câu", "Đúng", "Bỏ trống",
                  "Điểm /10", "Thời gian làm (giây)", "Theo mức độ", "Hết giờ"]);
    sh.setFrozenRows(1);
  }
  sh.appendRow([new Date(), d.user, d.name, d.cls, d.course, d.label, (d.chapters || []).join(", "),
                d.n, d.right, d.skip, d.score, d.secs, d.byLv, d.timeout ? "Có" : ""]);
  return ContentService.createTextOutput("ok");
}
