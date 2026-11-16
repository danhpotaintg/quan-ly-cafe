let currentUser = JSON.parse(localStorage.getItem('sc_user') || 'null');
let currentMode = 'qr'; // 'qr' or 'pos'
let qrData = { table: null, categories: [], products: [] };
let selectedCategoryId = null;
let qrCart = [];
let posCart = [];
let lastQrOrderId = null;

let customizingProduct = null;
let selectedSizeObj = null;
let managerCache = { products: [], ingredients: [] };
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
// 5. MANAGER (RECIPES & REPORT)
// ==========================================
async function loadManagerDashboard() {
    try {
        const data = await authFetch('/api/manager/dashboard?branchId=' + (currentUser.branchId || 1));
        managerCache.products = data.products;
        managerCache.ingredients = data.ingredients;

        document.getElementById('mgrRevenue').innerText = fmtMoney(data.totalRevenue);
        document.getElementById('mgrValidOrders').innerText = data.validOrders;
        document.getElementById('mgrCancelOrders').innerText = data.cancelledOrders;

        const prodSel = document.getElementById('recProductSelect');
        prodSel.innerHTML = data.products.map(p => `<option value="${p.id}">${p.name} (${p.code})</option>`).join('');
        populateRecipeSizes();
    } catch (e) { alert(e.message); }
}

function populateRecipeSizes() {
    const prodId = Number(document.getElementById('recProductSelect').value);
    const prod = managerCache.products.find(p => p.id === prodId);
    if (!prod) return;
    const sizeSel = document.getElementById('recSizeSelect');
    sizeSel.innerHTML = prod.listSizes.map(s => `<option value="${s.id}">Size ${s.sizeName}</option>`).join('');
    renderRecipeEditor();
}

function renderRecipeEditor() {
    const prodId = Number(document.getElementById('recProductSelect').value);
    const sizeId = Number(document.getElementById('recSizeSelect').value);
    const prod = managerCache.products.find(p => p.id === prodId);
    const size = prod.listSizes.find(s => s.id === sizeId);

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
