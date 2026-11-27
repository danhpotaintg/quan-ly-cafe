// ==========================================
// ĐIỂM KHỞI CHẠY ỨNG DỤNG (ENTRY POINT)
// ==========================================

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Tải toàn bộ component HTML vào index.html
    await loadHtmlComponents();

    // 2. Thiết lập ngày hết hạn mặc định (+30 ngày) cho form nhập kho
    const tomorrow = new Date(Date.now() + 86400000 * 30).toISOString().split('T')[0];
    const expEl = document.getElementById('impExpiry');
    if (expEl) expEl.value = tomorrow;

    // 3. Khởi tạo danh sách bàn QR công khai & Menu bàn mặc định
    await initPublicTables();
    await loadQrMenu('QR-HD01-T08');

    // 4. Nếu người dùng đã đăng nhập từ trước, áp dụng quyền truy cập RBAC
    if (currentUser) {
        await applyAuthenticatedUI();
    }
});
