# Hệ Thống Quản Lý Chuỗi Cà Phê Thông Minh (SmartCoffee Chain)

## 1. Công nghệ sử dụng
- **Back-end:** Java 17+, Spring Boot 3.2.5, Spring Data JPA, Spring Security + JWT (Phân quyền RBAC).
- **Database:** MySQL 8.0 (18 bảng chuẩn hóa theo tài liệu thiết kế, bao gồm `tblStockTransaction`).
- **Front-end:** HTML5, CSS3, Bootstrap 5, Vanilla JavaScript (tích hợp sẵn trong `src/main/resources/static` để chạy 1 cổng duy nhất `http://localhost:8080`).

## 2. Hướng dẫn cài đặt & chạy dự án
1. Mở MySQL Workbench / phpMyAdmin và chạy toàn bộ script trong file `database/schema_and_seed.sql`.
2. Kiểm tra cấu hình username/password MySQL trong `src/main/resources/application.properties` (mặc định `root` / `123456`).
3. Mở thư mục `smart-coffee-chain` bằng **IntelliJ IDEA**, chờ Maven tải dependencies và chạy class `SmartCoffeeChainApplication.java`.
4. Truy cập trình duyệt: `http://localhost:8080`

## 3. Phân quyền các tác nhân (Actors)
- **Khách hàng (Customer):** Truy cập trực tiếp giao diện E-Menu tại bàn (`http://localhost:8080`), chọn bàn qua mã QR, đặt món và thanh toán VietQR **không cần đăng nhập**.
- **Nhân viên & Quản lý (Yêu cầu đăng nhập - Mật khẩu mặc định: `123456`):**
  - `manager1` (**MANAGER**): Truy cập toàn bộ chức năng (POS, Barista KDS, Kho, Thiết lập công thức UC19, Báo cáo doanh thu).
  - `cashier1` (**CASHIER**): Bán hàng tại quầy POS (UC14), xem lịch sử đơn & Hủy đơn hoàn kho (UC15).
  - `barista1` (**BARISTA**): Màn hình điều phối pha chế KDS (UC17).
  - `store1` (**STOREKEEPER**): Quản lý tồn kho, Lập phiếu nhập kho & quy đổi đơn vị (UC21), xem nhật ký biến động kho.
