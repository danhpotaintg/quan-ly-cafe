CREATE DATABASE IF NOT EXISTS quanly_chuoi_caphe CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE quanly_chuoi_caphe;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS tblStockTransaction;
DROP TABLE IF EXISTS tblImportReceiptDetail;
DROP TABLE IF EXISTS tblImportReceipt;
DROP TABLE IF EXISTS tblSupplier;
DROP TABLE IF EXISTS tblInvoice;
DROP TABLE IF EXISTS tblOrderDetail;
DROP TABLE IF EXISTS tblOrder;
DROP TABLE IF EXISTS tblBranchInventory;
DROP TABLE IF EXISTS tblRecipeItem;
DROP TABLE IF EXISTS tblIngredient;
DROP TABLE IF EXISTS tblProductSize;
DROP TABLE IF EXISTS tblProduct;
DROP TABLE IF EXISTS tblCategory;
DROP TABLE IF EXISTS tblCafeTable;
DROP TABLE IF EXISTS tblCustomer;
DROP TABLE IF EXISTS tblStaff;
DROP TABLE IF EXISTS tblMember;
DROP TABLE IF EXISTS tblBranch;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE tblBranch (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(20) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    address VARCHAR(255) NOT NULL,
    phone VARCHAR(15),
    status TINYINT(1) NOT NULL DEFAULT 1
);

CREATE TABLE tblMember (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    phone VARCHAR(15),
    email VARCHAR(100),
    role VARCHAR(30) NOT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1
);

CREATE TABLE tblStaff (
    member_id BIGINT PRIMARY KEY,
    branch_id BIGINT,
    position VARCHAR(50) NOT NULL,
    station_code VARCHAR(30),
    CONSTRAINT fk_staff_member FOREIGN KEY (member_id) REFERENCES tblMember(id) ON DELETE CASCADE,
    CONSTRAINT fk_staff_branch FOREIGN KEY (branch_id) REFERENCES tblBranch(id)
);

CREATE TABLE tblCustomer (
    member_id BIGINT PRIMARY KEY,
    tier VARCHAR(20) NOT NULL DEFAULT 'STANDARD',
    accumulated_points INT NOT NULL DEFAULT 0,
    CONSTRAINT fk_customer_member FOREIGN KEY (member_id) REFERENCES tblMember(id) ON DELETE CASCADE
);

CREATE TABLE tblCafeTable (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    branch_id BIGINT NOT NULL,
    table_name VARCHAR(50) NOT NULL,
    qr_token VARCHAR(100) NOT NULL UNIQUE,
    status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE',
    CONSTRAINT fk_table_branch FOREIGN KEY (branch_id) REFERENCES tblBranch(id)
);

CREATE TABLE tblCategory (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    display_order INT NOT NULL DEFAULT 0
);

CREATE TABLE tblProduct (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    category_id BIGINT NOT NULL,
    code VARCHAR(30) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    base_price DECIMAL(12,2) NOT NULL,
    description TEXT,
    image_url VARCHAR(500),
    is_available TINYINT(1) NOT NULL DEFAULT 1,
    CONSTRAINT fk_product_category FOREIGN KEY (category_id) REFERENCES tblCategory(id)
);

CREATE TABLE tblProductSize (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    product_id BIGINT NOT NULL,
    size_name VARCHAR(10) NOT NULL,
    price_adjustment DECIMAL(12,2) NOT NULL DEFAULT 0,
    CONSTRAINT fk_size_product FOREIGN KEY (product_id) REFERENCES tblProduct(id) ON DELETE CASCADE
);

CREATE TABLE tblIngredient (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(30) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    base_unit VARCHAR(20) NOT NULL,
    conversion_unit VARCHAR(20) NOT NULL,
    conversion_rate DOUBLE NOT NULL DEFAULT 1,
    min_stock_threshold DOUBLE NOT NULL DEFAULT 0
);

CREATE TABLE tblRecipeItem (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    product_size_id BIGINT NOT NULL,
    ingredient_id BIGINT NOT NULL,
    quantity_required DOUBLE NOT NULL,
    wastage_percent DOUBLE NOT NULL DEFAULT 0,
    CONSTRAINT fk_recipe_size FOREIGN KEY (product_size_id) REFERENCES tblProductSize(id) ON DELETE CASCADE,
    CONSTRAINT fk_recipe_ingredient FOREIGN KEY (ingredient_id) REFERENCES tblIngredient(id)
);

CREATE TABLE tblBranchInventory (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    branch_id BIGINT NOT NULL,
    ingredient_id BIGINT NOT NULL,
    current_quantity DOUBLE NOT NULL DEFAULT 0,
    last_updated DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_branch_ingredient (branch_id, ingredient_id),
    CONSTRAINT fk_inv_branch FOREIGN KEY (branch_id) REFERENCES tblBranch(id),
    CONSTRAINT fk_inv_ingredient FOREIGN KEY (ingredient_id) REFERENCES tblIngredient(id)
);

CREATE TABLE tblOrder (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_code VARCHAR(30) NOT NULL UNIQUE,
    branch_id BIGINT NOT NULL,
    table_id BIGINT,
    cashier_id BIGINT,
    customer_id BIGINT,
    order_channel VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL,
    total_amount DECIMAL(12,2) NOT NULL,
    discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    final_amount DECIMAL(12,2) NOT NULL,
    cancel_reason VARCHAR(255),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_order_branch FOREIGN KEY (branch_id) REFERENCES tblBranch(id),
    CONSTRAINT fk_order_table FOREIGN KEY (table_id) REFERENCES tblCafeTable(id),
    CONSTRAINT fk_order_cashier FOREIGN KEY (cashier_id) REFERENCES tblStaff(member_id),
    CONSTRAINT fk_order_customer FOREIGN KEY (customer_id) REFERENCES tblCustomer(member_id)
);

CREATE TABLE tblOrderDetail (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT NOT NULL,
    product_size_id BIGINT NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(12,2) NOT NULL,
    sugar_level VARCHAR(20),
    ice_level VARCHAR(20),
    note VARCHAR(255),
    CONSTRAINT fk_detail_order FOREIGN KEY (order_id) REFERENCES tblOrder(id) ON DELETE CASCADE,
    CONSTRAINT fk_detail_size FOREIGN KEY (product_size_id) REFERENCES tblProductSize(id)
);

CREATE TABLE tblInvoice (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    invoice_code VARCHAR(30) NOT NULL UNIQUE,
    order_id BIGINT NOT NULL UNIQUE,
    cashier_id BIGINT,
    payment_method VARCHAR(30) NOT NULL,
    paid_amount DECIMAL(12,2) NOT NULL,
    paid_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_invoice_order FOREIGN KEY (order_id) REFERENCES tblOrder(id),
    CONSTRAINT fk_invoice_cashier FOREIGN KEY (cashier_id) REFERENCES tblStaff(member_id)
);

CREATE TABLE tblSupplier (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(15),
    email VARCHAR(100),
    address VARCHAR(255)
);

CREATE TABLE tblImportReceipt (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    receipt_code VARCHAR(30) NOT NULL UNIQUE,
    branch_id BIGINT NOT NULL,
    supplier_id BIGINT NOT NULL,
    storekeeper_id BIGINT NOT NULL,
    total_cost_import DECIMAL(14,2) NOT NULL,
    import_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_import_branch FOREIGN KEY (branch_id) REFERENCES tblBranch(id),
    CONSTRAINT fk_import_supplier FOREIGN KEY (supplier_id) REFERENCES tblSupplier(id),
    CONSTRAINT fk_import_storekeeper FOREIGN KEY (storekeeper_id) REFERENCES tblStaff(member_id)
);

CREATE TABLE tblImportReceiptDetail (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    import_receipt_id BIGINT NOT NULL,
    ingredient_id BIGINT NOT NULL,
    import_quantity DOUBLE NOT NULL,
    converted_base_qty DOUBLE NOT NULL,
    import_price DECIMAL(12,2) NOT NULL,
    expiry_date DATE,
    CONSTRAINT fk_imp_detail_receipt FOREIGN KEY (import_receipt_id) REFERENCES tblImportReceipt(id) ON DELETE CASCADE,
    CONSTRAINT fk_imp_detail_ingredient FOREIGN KEY (ingredient_id) REFERENCES tblIngredient(id)
);

CREATE TABLE tblStockTransaction (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    branch_id BIGINT NOT NULL,
    ingredient_id BIGINT NOT NULL,
    created_by BIGINT,
    reference_code VARCHAR(30) NOT NULL,
    transaction_type VARCHAR(30) NOT NULL,
    quantity_change DOUBLE NOT NULL,
    balance_after DOUBLE NOT NULL,
    note VARCHAR(255),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_stock_tx_branch FOREIGN KEY (branch_id) REFERENCES tblBranch(id),
    CONSTRAINT fk_stock_tx_ingredient FOREIGN KEY (ingredient_id) REFERENCES tblIngredient(id),
    CONSTRAINT fk_stock_tx_staff FOREIGN KEY (created_by) REFERENCES tblStaff(member_id)
);

-- ==========================================
-- DỮ LIỆU MẪU KHỞI TẠO (SEED DATA)
-- Mật khẩu mặc định cho tất cả tài khoản: 123456
-- ==========================================
INSERT INTO tblBranch (id, code, name, address, phone, status) VALUES
(1, 'CN-HD01', 'SmartCoffee Hà Đông', 'Km10 Nguyễn Trãi, Hà Đông, Hà Nội', '02433889901', 1),
(2, 'CN-CG02', 'SmartCoffee Cầu Giấy', '144 Xuân Thủy, Cầu Giấy, Hà Nội', '02433889902', 1);

-- Password hash tương ứng BCrypt("123456") sẽ được DataInitializer cập nhật tự động khi khởi động
INSERT INTO tblMember (id, username, password_hash, full_name, phone, email, role, active) VALUES
(1, 'manager1', '123456', 'Nguyễn Văn Quản Lý', '0901000001', 'manager@smartcoffee.vn', 'MANAGER', 1),
(2, 'cashier1', '123456', 'Trần Thị Thu Ngân', '0901000002', 'cashier@smartcoffee.vn', 'CASHIER', 1),
(3, 'barista1', '123456', 'Lê Hoàng Pha Chế', '0901000003', 'barista@smartcoffee.vn', 'BARISTA', 1),
(4, 'store1', '123456', 'Phạm Minh Thủ Kho', '0901000004', 'store@smartcoffee.vn', 'STOREKEEPER', 1);

INSERT INTO tblStaff (member_id, branch_id, position, station_code) VALUES
(1, 1, 'Quản lý chi nhánh', 'MGR-01'),
(2, 1, 'Thu ngân quầy 1', 'POS-01'),
(3, 1, 'Barista quầy pha chế', 'BAR-01'),
(4, 1, 'Thủ kho chi nhánh', 'WH-01');

INSERT INTO tblCafeTable (id, branch_id, table_name, qr_token, status) VALUES
(1, 1, 'Bàn 01 - Tầng 1', 'QR-HD01-T01', 'AVAILABLE'),
(2, 1, 'Bàn 02 - Tầng 1', 'QR-HD01-T02', 'AVAILABLE'),
(3, 1, 'Bàn 08 - Ban công', 'QR-HD01-T08', 'AVAILABLE'),
(4, 2, 'Bàn 01 - Cầu Giấy', 'QR-CG02-T01', 'AVAILABLE');

INSERT INTO tblCategory (id, name, display_order) VALUES
(1, 'Cà phê Truyền thống & Máy', 1),
(2, 'Trà Trái Cây & Trà Sữa', 2),
(3, 'Đá Xay & Sinh Tố', 3);

INSERT INTO tblProduct (id, category_id, code, name, base_price, is_available, image_url) VALUES
(1, 1, 'CF-SUADA', 'Cà phê Sữa Đá Sài Gòn', 29000, 1, '/images/cf-suada.jpg'),
(2, 1, 'CF-BACXIU', 'Bạc Xỉu Cốt Dừa', 35000, 1, '/images/cf-bacxiu.jpg'),
(3, 2, 'TR-DAOCAM', 'Trà Đào Cam Sả', 42000, 1, '/images/tr-daocam.jpg'),
(4, 2, 'TR-VAI', 'Trà Vải Nhài Thanh Mát', 42000, 1, '/images/tr-vai.jpg');

INSERT INTO tblProductSize (id, product_id, size_name, price_adjustment) VALUES
(1, 1, 'S', 0), (2, 1, 'M', 6000), (3, 1, 'L', 10000),
(4, 2, 'S', 0), (5, 2, 'M', 6000), (6, 2, 'L', 10000),
(7, 3, 'M', 0), (8, 3, 'L', 7000),
(9, 4, 'M', 0), (10, 4, 'L', 7000);

INSERT INTO tblIngredient (id, code, name, base_unit, conversion_unit, conversion_rate, min_stock_threshold) VALUES
(1, 'ING-CAFE', 'Hạt cà phê Robusta rang mộc', 'gram', 'Túi 1kg', 1000, 500),
(2, 'ING-SUADAC', 'Sữa đặc có đường', 'ml', 'Lon 380g (300ml)', 300, 600),
(3, 'ING-SUATUOI', 'Sữa tươi thanh trùng', 'ml', 'Thùng 12L', 12000, 2000),
(4, 'ING-TRADAO', 'Cốt trà đen & Siro đào', 'ml', 'Chai 1000ml', 1000, 500),
(5, 'ING-LY500', 'Ly nhựa PET 500ml + Nắp', 'cái', 'Cây 50 cái', 50, 30);

-- Công thức định mức (Size S & Size M)
INSERT INTO tblRecipeItem (product_size_id, ingredient_id, quantity_required, wastage_percent) VALUES
(1, 1, 18, 2), (1, 2, 35, 0), (1, 5, 1, 0),
(2, 1, 25, 2), (2, 2, 45, 0), (2, 5, 1, 0),
(4, 1, 15, 2), (4, 2, 30, 0), (4, 3, 120, 2), (4, 5, 1, 0),
(5, 1, 20, 2), (5, 2, 40, 0), (5, 3, 160, 2), (5, 5, 1, 0),
(7, 4, 150, 2), (7, 5, 1, 0),
(8, 4, 220, 2), (8, 5, 1, 0),
(9, 4, 140, 2), (9, 5, 1, 0);

-- Tồn kho ban đầu tại Chi nhánh 1 (Hà Đông)
INSERT INTO tblBranchInventory (branch_id, ingredient_id, current_quantity) VALUES
(1, 1, 5000),
(1, 2, 3000),
(1, 3, 12000),
(1, 4, 4000),
(1, 5, 200);

INSERT INTO tblSupplier (id, name, phone, email, address) VALUES
(1, 'Công ty Nguyên Liệu Cà Phê Tây Nguyên', '02899998888', 'sales@taynguyencoffee.vn', 'Buôn Ma Thuột, Đắk Lắk'),
(2, 'Nhà Phân Phối Bao Bì & Sữa Hà Nội', '02477776666', 'order@baobihanoi.vn', 'Thanh Trì, Hà Nội');
