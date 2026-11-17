let currentUser = JSON.parse(localStorage.getItem('sc_user') || 'null');
let currentMode = 'qr'; // 'qr' or 'pos'
let qrData = { table: null, categories: [], products: [] };
let selectedCategoryId = null;
let qrCart = [];
let posCart = [];
let lastQrOrderId = null;

let customizingProduct = null;
let selectedSizeObj = null;
let managerCache = { products: [], ingredients: [], categories: [] };
let inventoryCache = { ingredients: [] };

const fmtMoney = (n) => new Intl.NumberFormat('vi-VN').format(n || 0) + ' đ';

document.addEventListener('DOMContentLoaded', async () => {
    const tomorrow = new Date(Date.now() + 86400000 * 30).toISOString().split('T')[0];
    if (document.getElementById('impExpiry')) document.getElementById('impExpiry').value = tomorrow;

    await initPublicTables();
    await loadQrMenu('QR-HD01-T08');
    if (currentUser) {
        applyAuthenticatedUI();
    }
});

function quickFill(u) {
    document.getElementById('loginUser').value = u;
    document.getElementById('loginPass').value = '123456';
}

async function handleLogin() {
    const username = document.getElementById('loginUser').value.trim();
    const password = document.getElementById('loginPass').value;
    document.getElementById('loginError').innerText = '';

    const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (!res.ok) {
        document.getElementById('loginError').innerText = data.error || 'Đăng nhập thất bại';
        return;
    }
    currentUser = data;
    localStorage.setItem('sc_user', JSON.stringify(data));
    bootstrap.Modal.getInstance(document.getElementById('loginModal')).hide();
    applyAuthenticatedUI();
}

function logout() {
    currentUser = null;
    localStorage.removeItem('sc_user');
    document.getElementById('authSection').innerHTML = `
        <button class="btn btn-sm btn-light fw-semibold" data-bs-toggle="modal" data-bs-target="#loginModal">
            <i class="bi bi-box-arrow-in-right"></i> Đăng nhập Nhân viên / Quản lý
        </button>`;
    switchMode('qr');
}

function applyAuthenticatedUI() {
    document.getElementById('authSection').innerHTML = `
        <div class="d-flex align-items-center gap-2 text-white">
            <span class="badge bg-warning text-dark badge-role">${currentUser.role}</span>
            <span class="small fw-semibold">${currentUser.fullName}</span>
            <button class="btn btn-sm btn-outline-light" onclick="switchMode('staff')">Khu vực làm việc</button>
            <button class="btn btn-sm btn-danger" onclick="logout()"><i class="bi bi-box-arrow-right"></i></button>
        </div>`;
    document.getElementById('branchBadge').innerHTML = `<i class="bi bi-shop"></i> ${currentUser.branchName}`;

    // Ẩn/hiện tab theo phân quyền RBAC
    const tabs = document.querySelectorAll('#roleNavTabs .nav-item');
    let firstAllowedLink = null;
    tabs.forEach(li => {
        const allowed = li.dataset.roles.split(',');
        if (allowed.includes(currentUser.role)) {
            li.classList.remove('d-none');
            if (!firstAllowedLink) firstAllowedLink = li.querySelector('a');
        } else {
            li.classList.add('d-none');
        }
    });

    switchMode('staff');
    if (firstAllowedLink) firstAllowedLink.click();
}

function switchMode(mode) {
    if (mode === 'staff' && !currentUser) {
        new bootstrap.Modal(document.getElementById('loginModal')).show();
        return;
    }
    if (mode === 'qr') {
        document.getElementById('qrCustomerView').classList.remove('d-none');
        document.getElementById('staffWorkspaceView').classList.add('d-none');
        loadQrMenu(document.getElementById('qrTableSelector').value || 'QR-HD01-T08');
    } else {
        document.getElementById('qrCustomerView').classList.add('d-none');
        document.getElementById('staffWorkspaceView').classList.remove('d-none');
    }
}

function showStaffTab(tabId, linkEl) {
    document.querySelectorAll('.staff-tab').forEach(t => t.classList.add('d-none'));
    document.querySelectorAll('#roleNavTabs .nav-link').forEach(a => a.classList.remove('active'));
    document.getElementById(tabId).classList.remove('d-none');
    if (linkEl) linkEl.classList.add('active');

    if (tabId === 'posTab') loadPosInit();
    if (tabId === 'baristaTab') loadBaristaOrders();
    if (tabId === 'inventoryTab') loadInventoryOverview();
    if (tabId === 'managerTab') loadManagerDashboard();
}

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
// 1. PUBLIC QR ORDERING (KHÔNG CẦN LOGIN)
// ==========================================
async function initPublicTables() {
    const res = await fetch('/api/public/tables');
    const tables = await res.json();
    const sel = document.getElementById('qrTableSelector');
    sel.innerHTML = tables.map(t => `<option value="${t.qrToken}">${t.branch.name} - ${t.tableName}</option>`).join('');
    sel.value = 'QR-HD01-T08';
}

async function loadQrMenu(qrToken) {
    const res = await fetch('/api/public/menu?qrToken=' + encodeURIComponent(qrToken));
    qrData = await res.json();
    document.getElementById('qrTableInfo').innerHTML =
        `Chi nhánh: <strong>${qrData.table.branch.name}</strong> | Vị trí: <strong>${qrData.table.tableName}</strong> (Token: ${qrData.table.qrToken})`;

    const catDiv = document.getElementById('qrCategoryTabs');
    catDiv.innerHTML = `<button class="btn btn-sm ${!selectedCategoryId ? 'btn-dark' : 'btn-outline-dark'}" onclick="filterQrCat(null)">Tất cả món</button>` +
        qrData.categories.map(c => `<button class="btn btn-sm ${selectedCategoryId === c.id ? 'btn-dark' : 'btn-outline-dark'}" onclick="filterQrCat(${c.id})">${c.name}</button>`).join('');

    renderQrProducts();
}

function filterQrCat(catId) {
    selectedCategoryId = catId;
    loadQrMenu(document.getElementById('qrTableSelector').value);
}

function renderQrProducts() {
    const grid = document.getElementById('qrProductGrid');
    const list = selectedCategoryId ? qrData.products.filter(p => p.category.id === selectedCategoryId) : qrData.products;
    grid.innerHTML = list.map(p => `
        <div class="col-md-6 col-xl-4">
            <div class="card product-card h-100 ${!p.isAvailable ? 'out-of-stock' : ''}" onclick="${p.isAvailable ? `openCustomize(${p.id}, 'qr')` : ''}">
                <div class="card-body d-flex flex-column justify-content-between">
                    <div>
                        <div class="d-flex justify-content-between align-items-start">
                            <span class="badge bg-light text-dark border mb-1">${p.category.name}</span>
                            ${p.isAvailable ? '<span class="badge bg-success">Sẵn sàng</span>' : '<span class="badge bg-danger">Tạm hết NL</span>'}
                        </div>
                        <h6 class="fw-bold mb-1">${p.name}</h6>
                        <div class="small text-muted">Mã: ${p.code}</div>
                    </div>
                    <div class="d-flex justify-content-between align-items-center mt-3 pt-2 border-top">
                        <span class="fw-bold text-danger">${fmtMoney(p.basePrice)}</span>
                        <button class="btn btn-sm btn-warning fw-bold" ${!p.isAvailable ? 'disabled' : ''}>+ Chọn món</button>
                    </div>
                </div>
            </div>
        </div>
    `).join('');
}

function openCustomize(productId, targetMode) {
    currentMode = targetMode;
    const sourceList = targetMode === 'qr' ? qrData.products : posProductsCache;
    customizingProduct = sourceList.find(p => p.id === productId);
    if (!customizingProduct) return;

    document.getElementById('custProductName').innerText = customizingProduct.name;
    document.getElementById('custQty').value = 1;
    document.getElementById('custNote').value = '';

    const sizesDiv = document.getElementById('custSizes');
    sizesDiv.innerHTML = customizingProduct.listSizes.map((s, idx) => {
        const price = Number(customizingProduct.basePrice) + Number(s.priceAdjustment);
        return `<button type="button" class="btn btn-sm ${idx === 0 ? 'btn-dark' : 'btn-outline-dark'} size-btn" onclick="selectSize(${s.id}, this)">
            Size ${s.sizeName} (${fmtMoney(price)})
        </button>`;
    }).join('');
    selectedSizeObj = customizingProduct.listSizes[0];

    new bootstrap.Modal(document.getElementById('customizeModal')).show();
}

function selectSize(sizeId, btn) {
    selectedSizeObj = customizingProduct.listSizes.find(s => s.id === sizeId);
    document.querySelectorAll('.size-btn').forEach(b => {
        b.classList.remove('btn-dark');
        b.classList.add('btn-outline-dark');
    });
    btn.classList.remove('btn-outline-dark');
    btn.classList.add('btn-dark');
}

function confirmAddToCart() {
    const qty = parseInt(document.getElementById('custQty').value) || 1;
    const sugarLevel = document.getElementById('custSugar').value;
    const iceLevel = document.getElementById('custIce').value;
    const note = document.getElementById('custNote').value.trim();
    const unitPrice = Number(customizingProduct.basePrice) + Number(selectedSizeObj.priceAdjustment);

    const item = {
        productSizeId: selectedSizeObj.id,
        name: `${customizingProduct.name} (Size ${selectedSizeObj.sizeName})`,
        unitPrice,
        quantity: qty,
        sugarLevel,
        iceLevel,
        note
    };

    if (currentMode === 'qr') {
        qrCart.push(item);
        renderQrCart();
    } else {
        posCart.push(item);
        renderPosCart();
    }
    bootstrap.Modal.getInstance(document.getElementById('customizeModal')).hide();
}

function renderQrCart() {
    const div = document.getElementById('qrCartList');
    document.getElementById('qrCartCount').innerText = qrCart.reduce((s, i) => s + i.quantity, 0) + ' món';
    if (qrCart.length === 0) {
        div.innerHTML = '<p class="text-muted text-center my-4">Chưa có món nào trong giỏ</p>';
        document.getElementById('qrCartTotal').innerText = '0 đ';
        document.getElementById('btnQrPay').disabled = true;
        return;
    }
    let total = 0;
    div.innerHTML = qrCart.map((item, idx) => {
        const sub = item.unitPrice * item.quantity;
        total += sub;
        return `<div class="border-bottom pb-2 mb-2 d-flex justify-content-between align-items-start">
            <div>
                <div class="fw-bold small">${item.name} x${item.quantity}</div>
                <div class="text-muted" style="font-size: 0.78rem;">Đường: ${item.sugarLevel}, Đá: ${item.iceLevel} ${item.note ? '| ' + item.note : ''}</div>
            </div>
            <div class="text-end">
                <div class="fw-bold small text-danger">${fmtMoney(sub)}</div>
                <button class="btn btn-link text-danger p-0 small" onclick="qrCart.splice(${idx},1); renderQrCart()">Xóa</button>
            </div>
        </div>`;
    }).join('');
    document.getElementById('qrCartTotal').innerText = fmtMoney(total);
    document.getElementById('btnQrPay').disabled = false;
}

function openQrPaymentModal() {
    const total = qrCart.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
    document.getElementById('qrModalAmount').innerText = fmtMoney(total);
    new bootstrap.Modal(document.getElementById('qrPayModal')).show();
}

async function submitQrOrder() {
    try {
        const res = await fetch('/api/public/orders/qr', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                qrToken: document.getElementById('qrTableSelector').value,
                paymentMethod: 'VIETQR',
                items: qrCart
            })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Đặt món thất bại');

        bootstrap.Modal.getInstance(document.getElementById('qrPayModal')).hide();
        qrCart = [];
        renderQrCart();
        lastQrOrderId = data.id;
        document.getElementById('qrOrderTrackerCard').classList.remove('d-none');
        renderQrOrderTracker(data);
        loadQrMenu(document.getElementById('qrTableSelector').value);
    } catch (e) {
        alert(e.message);
    }
}

async function refreshQrOrderStatus() {
    if (!lastQrOrderId) return;
    const res = await fetch('/api/public/orders/' + lastQrOrderId);
    const data = await res.json();
    renderQrOrderTracker(data);
}

function renderQrOrderTracker(order) {
    const statusMap = {
        'PAID_WAITING': '<span class="badge bg-warning text-dark">Đã thanh toán - Chờ Barista nhận đơn</span>',
        'PREPARING': '<span class="badge bg-primary">Barista đang pha chế...</span>',
        'COMPLETED': '<span class="badge bg-success">Đã pha chế xong! Mời thưởng thức</span>',
        'CANCELLED': '<span class="badge bg-danger">Đơn đã bị hủy</span>'
    };
    document.getElementById('qrOrderTrackerBody').innerHTML = `
        <div class="fw-bold">Mã đơn: ${order.orderCode}</div>
        <div class="my-1">Trạng thái: ${statusMap[order.status] || order.status}</div>
        <div class="small text-muted">Tổng tiền: ${fmtMoney(order.finalAmount)}</div>
    `;
}

// ==========================================
// 2. POS (CASHIER & MANAGER)
// ==========================================
let posProductsCache = [];
async function loadPosInit() {
    try {
        const data = await authFetch('/api/pos/init?branchId=' + (currentUser.branchId || 1));
        posProductsCache = data.products;
        document.getElementById('posProductGrid').innerHTML = data.products.map(p => `
            <div class="col-md-6">
                <div class="card product-card ${!p.isAvailable ? 'out-of-stock' : ''}" onclick="${p.isAvailable ? `openCustomize(${p.id}, 'pos')` : ''}">
                    <div class="card-body p-2 d-flex justify-content-between align-items-center">
                        <div>
                            <div class="fw-bold small">${p.name}</div>
                            <div class="text-danger small fw-semibold">${fmtMoney(p.basePrice)}</div>
                        </div>
                        ${p.isAvailable ? '<span class="badge bg-success">+ Thêm</span>' : '<span class="badge bg-danger">Hết NL</span>'}
                    </div>
                </div>
            </div>
        `).join('');

        const tblSel = document.getElementById('posTableSelect');
        tblSel.innerHTML = '<option value="">Mang về (Take-away)</option>' +
            data.tables.map(t => `<option value="${t.id}">${t.tableName}</option>`).join('');

        document.getElementById('posOrderHistory').innerHTML = data.orders.map(o => `
            <tr>
                <td class="small fw-bold">${o.orderCode}</td>
                <td><span class="badge bg-light text-dark border">${o.orderChannel}</span></td>
                <td class="small">${fmtMoney(o.finalAmount)}</td>
                <td><span class="badge ${o.status === 'CANCELLED' ? 'bg-danger' : (o.status === 'COMPLETED' ? 'bg-success' : 'bg-warning text-dark')}">${o.status}</span></td>
                <td>
                    ${(o.status === 'PAID_WAITING' || o.status === 'PREPARING') ?
                        `<button class="btn btn-xs btn-outline-danger py-0 px-1 small" onclick="cancelPosOrder(${o.id})">Hủy</button>` : ''}
                </td>
            </tr>
        `).join('');
    } catch (e) { alert(e.message); }
}

function renderPosCart() {
    const div = document.getElementById('posCartList');
    if (posCart.length === 0) {
        div.innerHTML = '<p class="text-muted text-center my-3 small">Chưa chọn món nào</p>';
        document.getElementById('posTotal').innerText = '0 đ';
        return;
    }
    let total = 0;
    div.innerHTML = posCart.map((item, idx) => {
        const sub = item.unitPrice * item.quantity;
        total += sub;
        return `<div class="d-flex justify-content-between border-bottom py-1 small">
            <div><strong>${item.name}</strong> x${item.quantity} <span class="text-muted">(${item.sugarLevel}, ${item.iceLevel})</span></div>
            <div>${fmtMoney(sub)} <a href="#" class="text-danger ms-1" onclick="posCart.splice(${idx},1); renderPosCart()">x</a></div>
        </div>`;
    }).join('');
    const discount = Number(document.getElementById('posDiscount').value) || 0;
    document.getElementById('posTotal').innerText = fmtMoney(Math.max(0, total - discount));
}

async function submitPosOrder() {
    if (posCart.length === 0) return alert('Vui lòng chọn ít nhất 1 món!');
    try {
        const tableVal = document.getElementById('posTableSelect').value;
        await authFetch('/api/pos/orders', {
            method: 'POST',
            body: JSON.stringify({
                branchId: currentUser.branchId || 1,
                tableId: tableVal ? Number(tableVal) : null,
                paymentMethod: document.getElementById('posPaymentMethod').value,
                discountAmount: Number(document.getElementById('posDiscount').value) || 0,
                items: posCart
            })
        });
        alert('Thanh toán thành công! Đã tự động trừ kho và chuyển đơn cho Barista.');
        posCart = [];
        document.getElementById('posDiscount').value = 0;
        renderPosCart();
        loadPosInit();
    } catch (e) { alert(e.message); }
}

async function cancelPosOrder(orderId) {
    const reason = prompt('Nhập lý do hủy đơn (Hệ thống sẽ hoàn trả nguyên liệu vào kho):', 'Khách đổi ý');
    if (reason === null) return;
    try {
        await authFetch(`/api/pos/orders/${orderId}/cancel`, {
            method: 'POST',
            body: JSON.stringify({ reason })
        });
        alert('Đã hủy đơn và hoàn tồn kho tự động!');
        loadPosInit();
    } catch (e) { alert(e.message); }
}

// ==========================================
// 3. BARISTA KDS
// ==========================================
async function loadBaristaOrders() {
    try {
        const orders = await authFetch('/api/barista/orders?branchId=' + (currentUser.branchId || 1));
        const grid = document.getElementById('baristaOrderGrid');
        if (orders.length === 0) {
            grid.innerHTML = '<div class="col-12 text-center text-muted py-5">Hiện không có đơn hàng nào đang chờ pha chế!</div>';
            return;
        }
        grid.innerHTML = orders.map(o => `
            <div class="col-md-6 col-lg-4">
                <div class="card shadow-sm kds-card ${o.status === 'PREPARING' ? 'preparing' : ''}">
                    <div class="card-header bg-white d-flex justify-content-between align-items-center">
                        <span class="fw-bold">${o.orderCode}</span>
                        <span class="badge ${o.orderChannel === 'QR_TABLE' ? 'bg-info text-dark' : 'bg-secondary'}">
                            ${o.table ? o.table.tableName : 'Mang về'}
                        </span>
                    </div>
                    <div class="card-body">
                        <ul class="list-group list-group-flush mb-3">
                            ${o.listOrderDetails.map(d => `
                                <li class="list-group-item px-0">
                                    <div class="fw-bold">${d.productName} <span class="badge bg-dark">x${d.quantity}</span></div>
                                    <div class="small text-primary">Đường: ${d.sugarLevel} | Đá: ${d.iceLevel} ${d.note ? '| Ghi chú: ' + d.note : ''}</div>
                                </li>
                            `).join('')}
                        </ul>
                        ${o.status === 'PAID_WAITING' ?
                            `<button class="btn btn-warning w-100 fw-bold" onclick="updateBaristaStatus(${o.id}, 'PREPARING')">Bắt đầu pha chế</button>` :
                            `<button class="btn btn-success w-100 fw-bold" onclick="updateBaristaStatus(${o.id}, 'COMPLETED')">Hoàn thành pha chế</button>`}
                    </div>
                </div>
            </div>
        `).join('');
    } catch (e) { alert(e.message); }
}

async function updateBaristaStatus(orderId, status) {
    try {
        await authFetch(`/api/barista/orders/${orderId}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status })
        });
        loadBaristaOrders();
    } catch (e) { alert(e.message); }
}

// ==========================================
// 4. INVENTORY (STOREKEEPER & MANAGER)
// ==========================================
async function loadInventoryOverview() {
    try {
        const data = await authFetch('/api/inventory/overview?branchId=' + (currentUser.branchId || 1));
        inventoryCache.ingredients = data.ingredients;

        document.getElementById('impSupplier').innerHTML = data.suppliers.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
        document.getElementById('impIngredient').innerHTML = data.ingredients.map(i =>
            `<option value="${i.id}">${i.name} (1 ${i.conversionUnit} = ${i.conversionRate} ${i.baseUnit})</option>`).join('');
        updateConversionHint();

        document.getElementById('inventoryTableBody').innerHTML = data.inventories.map(inv => {
            const low = inv.currentQuantity <= inv.ingredient.minStockThreshold;
            return `<tr>
                <td class="small fw-semibold">${inv.ingredient.name}</td>
                <td class="small fw-bold">${Math.round(inv.currentQuantity)} ${inv.ingredient.baseUnit}</td>
                <td class="small text-muted">${inv.ingredient.minStockThreshold} ${inv.ingredient.baseUnit}</td>
                <td>${low ? '<span class="badge bg-danger">Sắp hết</span>' : '<span class="badge bg-success">An toàn</span>'}</td>
            </tr>`;
        }).join('');

        document.getElementById('stockTxTableBody').innerHTML = data.transactions.map(tx => `
            <tr>
                <td>${tx.createdAt.replace('T', ' ').substring(0, 16)}</td>
                <td class="fw-semibold">${tx.referenceCode}</td>
                <td><span class="badge ${tx.quantityChange < 0 ? 'bg-warning text-dark' : 'bg-success'}">${tx.transactionType}</span></td>
                <td>${tx.ingredient.name}</td>
                <td class="fw-bold ${tx.quantityChange < 0 ? 'text-danger' : 'text-success'}">
                    ${tx.quantityChange > 0 ? '+' : ''}${Math.round(tx.quantityChange)} ${tx.ingredient.baseUnit}
                </td>
                <td>${Math.round(tx.balanceAfter)} ${tx.ingredient.baseUnit}</td>
            </tr>
        `).join('');
    } catch (e) { alert(e.message); }
}

function updateConversionHint() {
    const id = Number(document.getElementById('impIngredient').value);
    const ing = inventoryCache.ingredients.find(i => i.id === id);
    if (ing) {
        document.getElementById('conversionHint').innerText =
            `Hệ thống sẽ tự động quy đổi: 1 ${ing.conversionUnit} = ${ing.conversionRate} ${ing.baseUnit}`;
    }
}

async function submitImportReceipt() {
    try {
        await authFetch('/api/inventory/import-receipts', {
            method: 'POST',
            body: JSON.stringify({
                branchId: currentUser.branchId || 1,
                supplierId: Number(document.getElementById('impSupplier').value),
                items: [{
                    ingredientId: Number(document.getElementById('impIngredient').value),
                    importQuantity: Number(document.getElementById('impQty').value),
                    importPrice: Number(document.getElementById('impPrice').value),
                    expiryDate: document.getElementById('impExpiry').value
                }]
            })
        });
        alert('Nhập kho & Quy đổi đơn vị thành công! Đã mở bán lại các món đủ nguyên liệu.');
        loadInventoryOverview();
    } catch (e) { alert(e.message); }
}

// ==========================================
// 5. MANAGER (PRODUCTS, RECIPES & REPORT - UC18, UC19)
// ==========================================
async function loadManagerDashboard() {
    try {
        const data = await authFetch('/api/manager/dashboard?branchId=' + (currentUser.branchId || 1));
        managerCache.products = data.products || [];
        managerCache.ingredients = data.ingredients || [];
        managerCache.categories = data.categories || [];

        document.getElementById('mgrRevenue').innerText = fmtMoney(data.totalRevenue);
        document.getElementById('mgrValidOrders').innerText = data.validOrders;
        document.getElementById('mgrCancelOrders').innerText = data.cancelledOrders;

        // Render bảng danh sách thực đơn món (UC18 / SCR-11)
        renderManagerProductTable();

        // Render dropdown chọn món cho phần công thức (UC19)
        const prodSel = document.getElementById('recProductSelect');
        if (prodSel) {
            const currentSelected = prodSel.value;
            prodSel.innerHTML = managerCache.products.map(p =>
                `<option value="${p.id}">${p.name} (${p.code})</option>`
            ).join('');
            if (currentSelected && managerCache.products.some(p => p.id === Number(currentSelected))) {
                prodSel.value = currentSelected;
            }
            populateRecipeSizes();
        }
    } catch (e) { alert(e.message); }
}

function renderManagerProductTable() {
    const pTable = document.getElementById('mgrProductTableBody');
    if (!pTable) return;
    if (managerCache.products.length === 0) {
        pTable.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-3">Chưa có món ăn nào trong thực đơn</td></tr>`;
        return;
    }

    pTable.innerHTML = managerCache.products.map(p => {
        const sizesHtml = (p.listSizes || []).map(s =>
            `<span class="badge bg-light text-dark border me-1">${s.sizeName} (+${fmtMoney(s.priceAdjustment)})</span>`
        ).join('');

        const statusBadge = p.isAvailable
            ? `<span class="badge bg-success"><i class="bi bi-check-circle"></i> Đang bán</span>`
            : `<span class="badge bg-secondary"><i class="bi bi-lock-fill"></i> Tạm khóa</span>`;

        const toggleBtnClass = p.isAvailable ? 'btn-outline-warning' : 'btn-outline-success';
        const toggleBtnText = p.isAvailable ? '<i class="bi bi-lock"></i> Khóa bán' : '<i class="bi bi-unlock"></i> Mở bán';

        return `<tr>
            <td><span class="badge bg-dark">${p.code}</span></td>
            <td>
                <div class="fw-bold">${p.name}</div>
                ${p.description ? `<div class="small text-muted text-truncate" style="max-width: 200px;">${p.description}</div>` : ''}
            </td>
            <td><span class="badge bg-info text-dark">${p.category ? p.category.name : ''}</span></td>
            <td class="fw-semibold text-primary">${fmtMoney(p.basePrice)}</td>
            <td>${sizesHtml || '<span class="text-muted small">Chưa có size</span>'}</td>
            <td>${statusBadge}</td>
            <td class="text-center">
                <button class="btn btn-xs btn-outline-primary py-0 me-1" title="Cấu hình công thức pha chế" onclick="focusRecipeForProduct(${p.id})">
                    <i class="bi bi-diagram-3"></i> Công thức
                </button>
                <button class="btn btn-xs ${toggleBtnClass} py-0" onclick="toggleProductStatus(${p.id})">
                    ${toggleBtnText}
                </button>
            </td>
        </tr>`;
    }).join('');
}

function openCreateProductModal() {
    const form = document.getElementById('createProductForm');
    if (form) form.reset();

    const catSelect = document.getElementById('newProdCategory');
    if (catSelect) {
        catSelect.innerHTML = (managerCache.categories || []).map(c =>
            `<option value="${c.id}">${c.name}</option>`
        ).join('');
    }

    const codeInput = document.getElementById('newProdCode');
    if (codeInput) {
        codeInput.dataset.userEdited = 'false';
        codeInput.value = '';
    }

    document.getElementById('newProdAvailable').checked = true;
    document.getElementById('sizeCheckS').checked = true;
    document.getElementById('sizeCheckM').checked = true;
    document.getElementById('sizeCheckL').checked = true;
    document.getElementById('sizeAdjS').value = '0';
    document.getElementById('sizeAdjM').value = '6000';
    document.getElementById('sizeAdjL').value = '10000';

    autoGenProductCode();
    new bootstrap.Modal(document.getElementById('createProductModal')).show();
}

function onProductCodeInput(input) {
    if (input.value.trim() === '') {
        input.dataset.userEdited = 'false';
        autoGenProductCode();
    } else {
        input.dataset.userEdited = 'true';
    }
}

function removeVietnameseTones(str) {
    if (!str) return '';
    return str.normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd').replace(/Đ/g, 'D');
}

function autoGenProductCode() {
    const codeInput = document.getElementById('newProdCode');
    if (!codeInput) return;
    if (codeInput.dataset.userEdited === 'true' && codeInput.value.trim() !== '') {
        return;
    }

    const catId = Number(document.getElementById('newProdCategory')?.value);
    const cat = (managerCache.categories || []).find(c => c.id === catId);
    const prodName = document.getElementById('newProdName')?.value.trim() || '';

    let prefix = 'SP';
    if (cat && cat.name) {
        const catNorm = removeVietnameseTones(cat.name).toLowerCase();
        if (catNorm.includes('ca phe') || catNorm.includes('cafe') || catNorm.includes('coffee')) {
            prefix = 'CF';
        } else if (catNorm.includes('tra') || catNorm.includes('tea')) {
            prefix = 'TR';
        } else if (catNorm.includes('da xay') || catNorm.includes('sinh to') || catNorm.includes('smoothie')) {
            prefix = 'DX';
        } else if (catNorm.includes('banh') || catNorm.includes('cake')) {
            prefix = 'BM';
        } else if (catNorm.includes('nuoc ep') || catNorm.includes('juice')) {
            prefix = 'NE';
        } else {
            const words = catNorm.trim().split(/\s+/);
            if (words.length >= 2) {
                prefix = (words[0][0] + words[1][0]).toUpperCase();
            } else if (words.length === 1 && words[0].length >= 2) {
                prefix = words[0].substring(0, 2).toUpperCase();
            }
        }
    }

    let cleanName = removeVietnameseTones(prodName).toUpperCase();
    if (prefix === 'CF' && cleanName.startsWith('CA PHE ')) cleanName = cleanName.substring(7).trim();
    else if (prefix === 'TR' && cleanName.startsWith('TRA ')) cleanName = cleanName.substring(4).trim();
    else if (prefix === 'DX' && cleanName.startsWith('DA XAY ')) cleanName = cleanName.substring(7).trim();

    cleanName = cleanName.replace(/[^A-Z0-9]/g, '');
    if (cleanName.length > 20) cleanName = cleanName.substring(0, 20);

    codeInput.value = cleanName ? `${prefix}-${cleanName}` : `${prefix}-`;
}

async function submitCreateProduct() {
    const categoryId = Number(document.getElementById('newProdCategory').value);
    const name = document.getElementById('newProdName').value.trim();
    const code = document.getElementById('newProdCode').value.trim();
    const basePrice = Number(document.getElementById('newProdPrice').value);
    const description = document.getElementById('newProdDesc').value.trim();
    const imageUrl = document.getElementById('newProdImage').value.trim();
    const isAvailable = document.getElementById('newProdAvailable').checked;

    if (!name) {
        alert('Vui lòng nhập tên món!');
        return;
    }
    if (isNaN(basePrice) || basePrice < 0) {
        alert('Giá bán cơ bản phải >= 0!');
        return;
    }
    if (!categoryId) {
        alert('Vui lòng chọn danh mục món!');
        return;
    }

    // Kích cỡ (Size - Phương án A)
    const sizes = [];
    if (document.getElementById('sizeCheckS').checked) {
        sizes.push({ sizeName: 'S', priceAdjustment: Number(document.getElementById('sizeAdjS').value || 0) });
    }
    if (document.getElementById('sizeCheckM').checked) {
        sizes.push({ sizeName: 'M', priceAdjustment: Number(document.getElementById('sizeAdjM').value || 6000) });
    }
    if (document.getElementById('sizeCheckL').checked) {
        sizes.push({ sizeName: 'L', priceAdjustment: Number(document.getElementById('sizeAdjL').value || 10000) });
    }

    if (sizes.length === 0) {
        alert('Vui lòng chọn ít nhất 1 kích cỡ cho món ăn!');
        return;
    }

    const payload = {
        code: code || null,
        name,
        categoryId,
        basePrice,
        description: description || null,
        imageUrl: imageUrl || null,
        isAvailable,
        sizes
    };

    try {
        const res = await authFetch('/api/manager/products', {
            method: 'POST',
            body: JSON.stringify(payload)
        });
        alert(`Tạo món "${res.name}" (Mã: ${res.code}) thành công!`);
        const modalEl = document.getElementById('createProductModal');
        const modalInstance = bootstrap.Modal.getInstance(modalEl);
        if (modalInstance) modalInstance.hide();

        await loadManagerDashboard();

        // Chuyển tới thiết lập công thức cho món vừa tạo ngay bên dưới
        focusRecipeForProduct(res.id);
    } catch (e) {
        alert(e.message || 'Lỗi khi tạo món!');
    }
}

async function toggleProductStatus(id) {
    try {
        await authFetch(`/api/manager/products/${id}/toggle-status`, {
            method: 'PATCH'
        });
        await loadManagerDashboard();
    } catch (e) {
        alert(e.message);
    }
}

function focusRecipeForProduct(id) {
    const prodSel = document.getElementById('recProductSelect');
    if (prodSel) {
        prodSel.value = id;
        populateRecipeSizes();
        const section = document.getElementById('recipeSection');
        if (section) section.scrollIntoView({ behavior: 'smooth' });
    }
}

function populateRecipeSizes() {
    const prodId = Number(document.getElementById('recProductSelect').value);
    const prod = managerCache.products.find(p => p.id === prodId);
    if (!prod) return;
    const sizeSel = document.getElementById('recSizeSelect');
    sizeSel.innerHTML = (prod.listSizes || []).map(s => `<option value="${s.id}">Size ${s.sizeName}</option>`).join('');
    renderRecipeEditor();
}

function renderRecipeEditor() {
    const prodId = Number(document.getElementById('recProductSelect').value);
    const sizeId = Number(document.getElementById('recSizeSelect').value);
    const prod = managerCache.products.find(p => p.id === prodId);
    if (!prod) return;
    const size = (prod.listSizes || []).find(s => s.id === sizeId);
    if (!size) {
        document.getElementById('recipeEditorBody').innerHTML = '<tr><td colspan="4" class="text-center text-muted">Món này chưa có kích cỡ nào</td></tr>';
        return;
    }

    const tbody = document.getElementById('recipeEditorBody');
    tbody.innerHTML = (size.listRecipeItems || []).map(r => buildRecipeRowHtml(r.ingredient.id, r.quantityRequired, r.wastagePercent)).join('');
}

function buildRecipeRowHtml(ingId, qty, wastage) {
    const options = managerCache.ingredients.map(i =>
        `<option value="${i.id}" ${i.id === ingId ? 'selected' : ''}>${i.name} (${i.baseUnit})</option>`).join('');
    return `<tr>
        <td><select class="form-select form-select-sm rec-ing">${options}</select></td>
        <td><input type="number" class="form-control form-control-sm rec-qty" value="${qty}" min="0.1" step="0.1"></td>
        <td><input type="number" class="form-control form-control-sm rec-waste" value="${wastage}" min="0" max="50" step="0.5"></td>
        <td class="text-center"><button class="btn btn-sm btn-outline-danger py-0" onclick="this.closest('tr').remove()">Xóa</button></td>
    </tr>`;
}

function addRecipeRow() {
    const firstIngId = managerCache.ingredients[0]?.id;
    document.getElementById('recipeEditorBody').insertAdjacentHTML('beforeend', buildRecipeRowHtml(firstIngId, 10, 0));
}

async function saveRecipeForSize() {
    const sizeId = Number(document.getElementById('recSizeSelect').value);
    const rows = document.querySelectorAll('#recipeEditorBody tr');
    const items = Array.from(rows).map(tr => ({
        ingredientId: Number(tr.querySelector('.rec-ing').value),
        quantityRequired: Number(tr.querySelector('.rec-qty').value),
        wastagePercent: Number(tr.querySelector('.rec-waste').value)
    }));

    try {
        await authFetch(`/api/manager/product-sizes/${sizeId}/recipes`, {
            method: 'POST',
            body: JSON.stringify(items)
        });
        alert('Đã lưu công thức định mức thành công!');
        loadManagerDashboard();
    } catch (e) { alert(e.message); }
}
