# Ôn luyện Toán — FPT University Cần Thơ

Trang web tĩnh (chạy miễn phí trên **GitHub Pages**) để sinh viên đăng nhập, ôn luyện trắc nghiệm theo **chương** và **mức độ Biết – Hiểu – Vận dụng**, được chấm điểm ngay, xem đáp án và nhận xét bài làm.

Ngân hàng câu hỏi **chỉ lấy từ file Word do giảng viên cung cấp** (định dạng bảng QN=…), giữ nguyên văn câu hỏi và đáp án.

## Tính năng
- **Đăng nhập** bằng MSSV + mật khẩu (danh sách do giảng viên tạo), hoặc chế độ mở chỉ cần MSSV + họ tên.
- **Chọn đề**: môn → các chương (hiện số câu Biết/Hiểu/Vận dụng của từng chương) → mức độ (Biết, Hiểu, Vận dụng, Tổng hợp 40/30/30) → số câu → bật/tắt bấm giờ.
- **Làm bài**: trộn câu và trộn đáp án, bảng câu hỏi, đánh dấu câu để xem lại, phím tắt A–D và ←/→, tự nộp khi hết giờ.
- **Kết quả**: điểm /10, xếp loại, tỉ lệ đúng theo từng mức độ, đáp án từng câu (đáp án đúng và đáp án sinh viên chọn; lọc câu sai/đúng).
- **Nhận xét tự động**: theo từng mức độ, chương cần ôn lại, câu bỏ trống, tốc độ làm bài, so sánh với lần làm trước, gợi ý bước tiếp theo.
- **Làm lại các câu sai**, lịch sử làm bài lưu trên máy sinh viên.
- (Tuỳ chọn) **Gửi kết quả về Google Sheet** của giảng viên.

## Cấu trúc thư mục
```
index.html            Trang chính
config.js             Cấu hình (tên trang, kiểu đăng nhập, link Google Sheet...)
assets/app.js         Logic ứng dụng
assets/style.css      Giao diện
data/courses.json     Danh sách môn
data/MAS291.json      Ngân hàng mẫu: 30 câu MAS291 mục 2.5 lấy từ file Word
data/students.json    Tài khoản sinh viên (mật khẩu đã băm SHA-256)
tools/index.html      Công cụ: nhập câu hỏi từ Word → JSON; tạo tài khoản sinh viên
tools/docx_to_json.py Chuyển file .docx dạng bảng QN= sang JSON
apps-script/Code.gs   Mã Google Apps Script nhận kết quả
```

## Đưa lên GitHub Pages (khoảng 10 phút)
1. Đăng nhập github.com → **New repository** → đặt tên, ví dụ `on-luyen-toan` → **Public** → Create.
2. Trong repo vừa tạo: **Add file → Upload files** → kéo thả *toàn bộ nội dung* thư mục này (cả file `.nojekyll`) → **Commit changes**.
3. **Settings → Pages** → Source: *Deploy from a branch* → Branch: `main` / `(root)` → Save.
4. Sau 1–2 phút, trang có địa chỉ `https://<tên-github>.github.io/on-luyen-toan/`. Gửi link này cho sinh viên.

Tài khoản thử: `DEMO` / `demo`, `SE000001` / `123456`. **Xoá các tài khoản này** khi dùng thật.

## Thêm tài khoản sinh viên
1. Mở `tools/index.html` (trên trang đã đưa lên: `.../on-luyen-toan/tools/`) → tab **Tài khoản sinh viên**.
2. Copy từ Excel 4 cột: MSSV, Họ tên, Lớp, Mật khẩu (bỏ trống thì mật khẩu = MSSV) → **Tạo students.json**.
3. Thay file `data/students.json` trên GitHub bằng file vừa tải về.

## Thêm / cập nhật ngân hàng câu hỏi (từ file Word)
1. Trong file Word dạng bảng `QN=…`, thêm vào **mỗi bảng** một dòng: `LEVEL:` | `Biết` (hoặc `Hiểu`, `Vận dụng`). Dòng `UNIT:` được dùng làm số chương.
2. Mở `tools/` → tab **Ngân hàng câu hỏi** → nhập mã môn, tên các chương → chọn một hay nhiều file .docx → **Tải về file JSON**. Câu thiếu ANSWER, UNIT hoặc LEVEL bị bỏ qua và được liệt kê để bổ sung.
3. Thay/thêm file đó vào thư mục `data/` trên GitHub.

Cách khác (dùng Python):
```
pip install python-docx
python tools/docx_to_json.py --course MAS291 --title "Xác suất thống kê" ^
   --chapter "2.5=Quy tắc nhân & Xác suất toàn phần" --out data/MAS291.json file1.docx file2.docx
```

Sau đó thêm môn vào `data/courses.json`:
```json
[
 {"code":"MAS291","vi":"Xác suất thống kê","title":"Statistics & Probability","file":"data/MAS291.json"},
 {"code":"MAE101","vi":"Đại số tuyến tính","title":"Mathematics for Engineering","file":"data/MAE101.json"}
]
```

## Nhận kết quả về Google Sheet (tuỳ chọn)
1. Tạo Google Sheet → **Tiện ích mở rộng → Apps Script** → dán nội dung `apps-script/Code.gs` → Lưu.
2. **Triển khai → Tùy chọn triển khai mới → Ứng dụng web**: Thực thi với tư cách *Tôi*, Quyền truy cập *Bất kỳ ai* → Triển khai → cấp quyền.
3. Dán URL Web App vào `resultEndpoint` trong `config.js`. Mỗi lần sinh viên nộp bài, một dòng kết quả (MSSV, họ tên, đề, điểm, thời gian, kết quả theo mức độ) được ghi vào sheet `KetQua`.

## Chạy thử trên máy
Trình duyệt không cho đọc file JSON khi mở trực tiếp `index.html`. Trong thư mục này chạy `python -m http.server 8000` rồi mở `http://localhost:8000`.

## Lưu ý bảo mật
Đây là trang tĩnh: ngân hàng câu hỏi, đáp án và danh sách tài khoản (mật khẩu đã băm) đều nằm công khai trong repo. Đăng nhập chỉ để **nhận diện sinh viên và ghi kết quả ôn luyện**, không đủ an toàn cho bài kiểm tra tính điểm. Đừng đưa câu hỏi của đề thi chính thức vào đây. Nếu cần bảo mật cao hơn (đăng nhập bằng email @fpt.edu.vn, giấu đáp án), có thể nâng cấp sang Firebase hoặc Supabase.
