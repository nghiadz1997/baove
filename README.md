# SMART SECURITY PATROL (PRO v2.6)
## Hệ Thống Quản Lý Và Giám Sát Tuần Tra Bảo Vệ Bằng QR Code & GPS

Dự án Web Application toàn diện, chuyên nghiệp dành cho ban quản lý tòa nhà, trường học, bệnh viện, khu công nghiệp và cơ sở giáo dục. Hệ thống giải quyết triệt để tình trạng bỏ sót lượt tuần tra, gian lận vị trí, đối phó hoặc báo cáo sự cố chậm trễ nhờ cơ chế **xác thực kép (Mã QR bảo mật + Định vị GPS độ chính xác cao đối soát phía Máy chủ)**.

---

## 1. Tính Năng Nổi Bật

### 🛡️ Tuần Tra & Quét QR Cơ Động (Mobile-First PWA)
- **Quét Camera Trực Tiếp:** Tích hợp bộ quét camera chuyên dụng (`html5-qrcode`), hỗ trợ tự động nhận diện mã QR công nghiệp, tương thích 100% với trình duyệt Safari (iOS) và Chrome (Android).
- **Định vị GPS Realtime:** Thu thập tọa độ theo tiêu chuẩn WGS-84, tính sai số vệ tinh (`accuracy`) và hiển thị trực tiếp khoảng cách đến từng điểm kiểm soát.
- **Xác Thực 10 Bước Phía Máy Chủ:**
  1. Kiểm tra xác thực phiên đăng nhập bảo vệ.
  2. Tra cứu ca trực được phân công hợp lệ trong ngày.
  3. Giải mã token bảo mật và đối chiếu điểm tuần tra đang hoạt động (không bị khóa).
  4. Thu thập tọa độ GPS và sai số thiết bị.
  5. Tính toán cự ly thực tế bằng công thức **Haversine**:
     $$d = 2r \arcsin\left(\sqrt{\sin^2(\Delta \phi / 2) + \cos \phi_1 \cos \phi_2 \sin^2(\Delta \lambda / 2)}\right)$$
  6. Kiểm tra ngưỡng sai số GPS tối đa (ngăn tình trạng nhảy GPS trong nhà/tầng hầm).
  7. Kiểm tra bán kính cho phép (mặc định 30m - 50m).
  8. Kiểm tra khung giờ và lộ trình tuần tra được chỉ định.
  9. Kiểm tra cơ chế chống phát lại / chống quét trùng (*Anti-Replay*) trong khoảng thời gian cấu hình (mặc định 5 phút).
  10. Ghi nhận nhật ký tuần tra bất biến vào hệ cơ sở dữ liệu.
- **Biểu Mẫu Checklist Đa Dạng Theo Loại Điểm:**
  - Cổng kiểm soát & Barie tự động.
  - Cửa phòng, ổ khóa an toàn & cửa xoay.
  - Bãi giữ xe máy / ô tô và tầng hầm.
  - Hành lang, cầu thang bộ & cửa chống cháy.
  - Phòng thiết bị kỹ thuật, server & trạm điện.
  - Thiết bị PCCC, bình cứu hỏa & trạm bơm chữa cháy tự động.
- **Chụp Ảnh Hiện Trường & Lập Phiếu Sự Cố Tự Động:** Nếu phát hiện bất kỳ hạng mục nào không đạt chuẩn, hệ thống tự động kích hoạt form tạo sự cố với ảnh chụp minh chứng và gửi cảnh báo khẩn cấp lên Dashboard.

---

### 📊 Dashboard Điều Hành Thời Gian Thực
- **Chỉ số KPI Tức Thời:** Tổng số bảo vệ đang trực, số ca trong ngày, tổng số lượt tuần tra dự kiến, số lượt đã hoàn thành, số lượt đang chờ, số lượt trễ giờ, số lượt bị từ chối xác minh (do ngoài vùng GPS hoặc quét trùng).
- **Biểu Đồ Trực Quan:** Tiến độ tuần tra theo giờ trong ngày, so sánh hiệu suất giữa các ca (Sáng, Chiều, Đêm), phân bổ trạng thái điểm tuần tra.
- **Bản Đồ Khuôn Viên Tương Tác:** Sơ đồ mặt bằng thể hiện toàn cảnh các tòa nhà, phân khu và các điểm tuần tra theo màu sắc trạng thái động (Đã hoàn thành, Sắp đến hạn, Quá hạn, Đang có sự cố).

---

### ⏰ Quản Lý Ca Trực, Lộ Trình & Điểm Tuần Tra
- **Quản lý Ca Trực:** Thiết lập ca Sáng, Ca Chiều, Ca Đêm, Ca Đặc Biệt. Bàn giao ca trực chặt chẽ, ghi nhận trang thiết bị bàn giao và cơ chế phê duyệt ngoại lệ khi ca trực chưa đạt 100% chỉ tiêu.
- **Lập Tuyến Lộ Trình:** Thứ tự kiểm tra bắt buộc hoặc linh hoạt, ước tính thời gian hoàn thành theo từng tuyến.
- **Tạo & In Ấn Mã QR:** Công cụ sinh thẻ QR Code tiêu chuẩn kèm logo, tên điểm, khu vực, mã định danh bảo mật và hướng dẫn tuần tra bằng tiếng Việt; hỗ trợ in ấn trực tiếp hoặc xuất file.

---

### 📑 Báo Cáo & Nhật Ký Bất Biến
- **Nhật Ký Tuần Tra:** Lưu trữ đầy đủ mã sự kiện (`EVT-XXXX`), người thực hiện, thời gian máy chủ, tọa độ GPS, cự ly thực tế, kết quả checklist và ảnh chụp hiện trường.
- **Xuất Báo Cáo Excel (.xlsx):** Xuất toàn bộ dữ liệu tuần tra ra file Excel tiêu chuẩn chỉ với 1 click chuột để phục vụ nghiệm thu và thanh tra an ninh.

---

## 2. Công Nghệ Sử Dụng

- **Frontend:** Next.js (App Router), React 19, TypeScript.
- **Styling & UI:** Tailwind CSS, Lucide Icons, Recharts (Biểu đồ).
- **QR Engine:** `html5-qrcode` (Quét bằng camera), `qrcode.react` (Sinh mã QR in ấn).
- **Dữ Liệu & Xác Thực:** Firebase Authentication, Cloud Firestore, Firebase Storage.
- **Thuật Toán Định Vị:** Haversine Great-Circle Distance Engine WGS-84.
- **Báo Cáo:** SheetJS (`xlsx`) xuất bảng tính chuyên nghiệp.

---

## 3. Phân Quyền Người Dùng (RBAC)

Hệ thống hỗ trợ 5 vai trò phân quyền độc lập:

| Vai Trò | Mã Demo | Tài Khoản Email | Mật Khẩu | Quyền Hạn |
| :--- | :--- | :--- | :--- | :--- |
| **Super Admin** | `ADM-01` | `admin@patrol.vn` | `123456` | Quản trị toàn hệ thống, cấu hình tham số GPS, phân quyền người dùng |
| **Quản Lý An Ninh** | `QL-01` | `manager@patrol.vn` | `123456` | Quản lý bảo vệ, ca trực, lộ trình, điểm QR, duyệt báo cáo |
| **Giám Sát Ca Trực** | `GS-01` | `supervisor@patrol.vn` | `123456` | Giám sát realtime ca trực, xử lý cảnh báo, tiếp nhận và điều phối sự cố |
| **Nhân Viên Bảo Vệ** | `BV-001` | `bv01@patrol.vn` | `123456` | Xem ca phân công, quét QR bằng camera, kiểm tra checklist, báo cáo sự cố |
| **Nhân Viên Bảo Vệ** | `BV-002` | `bv02@patrol.vn` | `123456` | Nhân viên bảo vệ cơ động ca sáng |
| **Ban Lãnh Đạo** | `BLĐ-01` | `director@patrol.vn` | `123456` | Xem Dashboard điều hành, thống kê KPI và xuất báo cáo |

*(Tại giao diện đăng nhập và thanh menu trên cùng, hệ thống cung cấp sẵn nút bấm đổi vai trò 1 chạm để các cấp quản lý và người kiểm thử dễ dàng trải nghiệm toàn diện mọi vai trò).*

---

## 4. Hướng Dẫn Cài Đặt & Chạy Thử Nghiệm

### Bước 1: Cài đặt thư viện
```bash
npm install
```

### Bước 2: Cấu hình biến môi trường
Tạo file `.env.local` dựa trên file mẫu `.env.example`:
```env
NEXT_PUBLIC_FIREBASE_API_KEY=AIzaSyExampleKey...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=smart-security-patrol.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=smart-security-patrol
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=smart-security-patrol.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789012
NEXT_PUBLIC_FIREBASE_APP_ID=1:123456789012:web:abcdef

NEXT_PUBLIC_CAMPUS_NAME="Khuôn viên Công nghệ & Giáo dục"
NEXT_PUBLIC_DEFAULT_ALLOWED_RADIUS=30
NEXT_PUBLIC_DEFAULT_MAX_ACCURACY=40
```
*(Ghi chú: Nếu chưa kết nối Firebase Cloud, ứng dụng vẫn hoạt động 100% đầy đủ chức năng với bộ nhớ lưu trữ tích hợp sẵn).*

### Bước 3: Khởi chạy môi trường phát triển
```bash
npm run dev
```
Truy cập: `http://localhost:3000`

### Bước 4: Kiểm thử bản Production Build
```bash
npm run build
npm run start
```

---

## 5. Hướng Dẫn Triển Khai Thực Tế

### Triển khai trên Vercel:
1. Đẩy mã nguồn lên kho Git (GitHub / GitLab).
2. Tạo dự án mới trên [Vercel Dashboard](https://vercel.com).
3. Thêm các biến môi trường từ file `.env.example`.
4. Nhấn **Deploy**. Vercel sẽ tự động cấp chứng chỉ SSL HTTPS (bắt buộc để trình duyệt cấp quyền Camera & GPS).

### Triển khai trên VPS với Docker / Nginx:
Cấu hình Nginx Proxy với chứng chỉ SSL (Let's Encrypt) để chuyển tiếp về cổng Next.js:
```nginx
server {
    listen 443 ssl http2;
    server_name patrol.yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/patrol.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/patrol.yourdomain.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

---

## 6. Lưu Ý Khi Vận Hành Trên Thiết Bị Di Động

1. **HTTPS Bắt Buộc:** Trình duyệt trên điện thoại (Chrome trên Android và Safari trên iOS) yêu cầu kết nối an toàn HTTPS thì mới cho phép truy cập Camera để quét QR và lấy tọa độ GPS chính xác cao.
2. **Cài đặt PWA lên màn hình chính:** Bảo vệ có thể mở trang web trên Safari/Chrome, chọn menu trình duyệt và bấm **"Thêm vào Màn hình chính" (Add to Home Screen)** để sử dụng toàn màn hình như ứng dụng di động độc lập.
3. **Quyền Vị Trí:** Đảm bảo điện thoại bảo vệ đã bật "Vị trí chính xác" (Precise Location) để sai số định vị GPS đạt dưới 30 mét.
