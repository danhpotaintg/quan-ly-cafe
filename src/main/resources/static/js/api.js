// ==========================================
// 1. BIẾN TOÀN CỤC & TRẠNG THÁI CHUNG
// ==========================================
let currentUser = JSON.parse(localStorage.getItem('sc_user') || 'null');
let currentMode = 'qr'; // 'qr' hoặc 'pos'
let qrData = { table: null, categories: [], products: [] };
let selectedCategoryId = null;
let qrCart = [];
let posCart = [];
let lastQrOrderId = null;

let customizingProduct = null;
let selectedSizeObj = null;
let managerCache = { products: [], ingredients: [], categories: [], branches: [] };
let inventoryCache = { ingredients: [] };
let posProductsCache = [];

const fmtMoney = (n) => new Intl.NumberFormat('vi-VN').format(n || 0) + ' đ';

// ==========================================
// 2. HELPER CHI NHÁNH ĐANG CHỌN (MULTI-BRANCH)
// ==========================================
function getActiveBranchId() {
    if (!currentUser) return 1;
    if (currentUser.role === 'MANAGER' && currentUser.selectedBranchId) {
        return Number(currentUser.selectedBranchId);
    }
    return Number(currentUser.branchId || 1);
}

function getActiveBranchName() {
    if (!currentUser) return '';
    if (currentUser.role === 'MANAGER' && currentUser.selectedBranchName) {
        return currentUser.selectedBranchName;
    }
    return currentUser.branchName || 'Chi nhánh';
}

function updateManagerBranchLabels() {
    const bName = getActiveBranchName();
    document.querySelectorAll('.mgrActiveBranchName').forEach(el => {
        el.innerText = bName;
    });
}

// ==========================================
// 3. HTTP FETCH CÓ XÁC THỰC JWT
// ==========================================
async function authFetch(url, options = {}) {
    const headers = options.headers || {};
    if (currentUser && currentUser.token) {
        headers['Authorization'] = 'Bearer ' + currentUser.token;
    }
    if (options.body && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(url, { ...options, headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Lỗi thao tác (Mã ' + res.status + ')');
    return data;
}

// ==========================================
// 4. LOAD COMPONENT HTML DYNAMIC
// ==========================================
async function loadHtmlComponents() {
    const list = [
        { id: 'navbarComponent', file: '/components/navbar.html' },
        { id: 'qrCustomerComponent', file: '/components/qr-customer.html' },
        { id: 'posTabComponent', file: '/components/pos-tab.html' },
        { id: 'baristaTabComponent', file: '/components/barista-tab.html' },
        { id: 'inventoryTabComponent', file: '/components/inventory-tab.html' },
        { id: 'managerTabComponent', file: '/components/manager-tab.html' },
        { id: 'modalsComponent', file: '/components/modals.html' }
    ];
    await Promise.all(list.map(async c => {
        const el = document.getElementById(c.id);
        if (el) {
            const res = await fetch(c.file);
            el.innerHTML = await res.text();
        }
    }));
}
