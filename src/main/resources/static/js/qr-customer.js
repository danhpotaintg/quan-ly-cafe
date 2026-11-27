// ==========================================
// E-MENU KHÁCH HÀNG GỌI MÓN TẠI BÀN (PUBLIC QR)
// ==========================================

async function initPublicTables() {
    const res = await fetch('/api/public/tables');
    const tables = await res.json();
    const sel = document.getElementById('qrTableSelector');
    if (!sel) return;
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
                <div class="product-img-wrap">
                    <img src="${p.imageUrl || '/images/default-drink.svg'}"
                         alt="${p.name}"
                         loading="lazy"
                         onerror="this.src='/images/default-drink.svg'">
                    <div class="position-absolute top-0 end-0 m-2">
                        ${p.isAvailable ? '<span class="badge bg-success shadow-sm">Sẵn sàng</span>' : '<span class="badge bg-danger shadow-sm">Tạm hết NL</span>'}
                    </div>
                </div>
                <div class="card-body d-flex flex-column justify-content-between p-3">
                    <div>
                        <span class="badge bg-light text-dark border mb-1">${p.category.name}</span>
                        <h6 class="fw-bold mb-1 text-truncate" title="${p.name}">${p.name}</h6>
                        <div class="small text-muted mb-2 text-truncate">${p.description || `Mã: ${p.code}`}</div>
                    </div>
                    <div class="d-flex justify-content-between align-items-center pt-2 border-top">
                        <span class="fw-bold text-danger fs-6">${fmtMoney(p.basePrice)}</span>
                        <button class="btn btn-sm btn-warning fw-bold px-2 py-1" ${!p.isAvailable ? 'disabled' : ''}>+ Chọn món</button>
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
    const custImg = document.getElementById('custProductImg');
    if (custImg) {
        custImg.src = customizingProduct.imageUrl || '/images/default-drink.svg';
    }
    const custCat = document.getElementById('custProductCategory');
    if (custCat) {
        custCat.innerText = customizingProduct.category ? customizingProduct.category.name : '';
    }
    const custPrice = document.getElementById('custProductPrice');
    if (custPrice) {
        custPrice.innerText = fmtMoney(customizingProduct.basePrice);
    }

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
        const exist = qrCart.find(i => i.productSizeId === item.productSizeId && i.sugarLevel === item.sugarLevel && i.iceLevel === item.iceLevel && i.note === item.note);
        if (exist) exist.quantity += qty;
        else qrCart.push(item);
        renderQrCart();
    } else {
        const exist = posCart.find(i => i.productSizeId === item.productSizeId && i.sugarLevel === item.sugarLevel && i.iceLevel === item.iceLevel && i.note === item.note);
        if (exist) exist.quantity += qty;
        else posCart.push(item);
        renderPosCart();
    }
    bootstrap.Modal.getInstance(document.getElementById('customizeModal')).hide();
}

function renderQrCart() {
    const listDiv = document.getElementById('qrCartList');
    const countSpan = document.getElementById('qrCartCount');
    const totalSpan = document.getElementById('qrCartTotal');
    const btnPay = document.getElementById('btnQrPay');

    if (qrCart.length === 0) {
        listDiv.innerHTML = '<p class="text-muted text-center my-4">Chưa có món nào trong giỏ</p>';
        countSpan.innerText = '0 món';
        totalSpan.innerText = '0 đ';
        btnPay.disabled = true;
        return;
    }

    let total = 0;
    let count = 0;
    listDiv.innerHTML = qrCart.map((item, idx) => {
        const sub = item.unitPrice * item.quantity;
        total += sub;
        count += item.quantity;
        return `
            <div class="d-flex justify-content-between align-items-center mb-2 pb-2 border-bottom">
                <div>
                    <div class="fw-bold small">${item.name}</div>
                    <div class="small text-muted">Đường: ${item.sugarLevel} | Đá: ${item.iceLevel} ${item.note ? `| Lưu ý: ${item.note}` : ''}</div>
                    <div class="text-danger small fw-semibold">${fmtMoney(item.unitPrice)} x ${item.quantity} = ${fmtMoney(sub)}</div>
                </div>
                <div class="btn-group btn-group-sm">
                    <button class="btn btn-outline-secondary px-2" onclick="changeQrQty(${idx}, -1)">-</button>
                    <span class="btn btn-outline-secondary disabled px-2">${item.quantity}</span>
                    <button class="btn btn-outline-secondary px-2" onclick="changeQrQty(${idx}, 1)">+</button>
                    <button class="btn btn-outline-danger px-2" onclick="removeQrItem(${idx})"><i class="bi bi-trash"></i></button>
                </div>
            </div>
        `;
    }).join('');

    countSpan.innerText = `${count} món`;
    totalSpan.innerText = fmtMoney(total);
    btnPay.disabled = false;
}

function changeQrQty(idx, delta) {
    qrCart[idx].quantity += delta;
    if (qrCart[idx].quantity <= 0) qrCart.splice(idx, 1);
    renderQrCart();
}

function removeQrItem(idx) {
    qrCart.splice(idx, 1);
    renderQrCart();
}

function openQrPaymentModal() {
    let total = qrCart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    document.getElementById('qrModalAmount').innerText = fmtMoney(total);
    new bootstrap.Modal(document.getElementById('qrPayModal')).show();
}

async function submitQrOrder() {
    try {
        const selTableToken = document.getElementById('qrTableSelector').value;
        const res = await fetch('/api/public/orders/qr', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                qrToken: selTableToken,
                paymentMethod: 'VIETQR',
                items: qrCart
            })
        });
        const order = await res.json();
        if (!res.ok) throw new Error(order.error || 'Lỗi đặt hàng');

        lastQrOrderId = order.id;
        qrCart = [];
        renderQrCart();
        bootstrap.Modal.getInstance(document.getElementById('qrPayModal')).hide();
        alert('Đặt món & Thanh toán VietQR thành công! Mã đơn: ' + order.orderCode);

        // Hiển thị card theo dõi trạng thái đơn hàng
        document.getElementById('qrOrderTrackerCard').classList.remove('d-none');
        renderQrTracker(order);
    } catch (e) {
        alert(e.message);
    }
}

async function refreshQrOrderStatus() {
    if (!lastQrOrderId) return;
    try {
        const res = await fetch('/api/public/orders/' + lastQrOrderId);
        const order = await res.json();
        renderQrTracker(order);
    } catch (e) {
        console.error(e);
    }
}

function renderQrTracker(order) {
    const body = document.getElementById('qrOrderTrackerBody');
    let badgeClass = 'bg-secondary';
    let statusText = order.status;
    if (order.status === 'PAID_WAITING') { badgeClass = 'bg-warning text-dark'; statusText = 'Đã thanh toán - Chờ pha chế'; }
    else if (order.status === 'PREPARING') { badgeClass = 'bg-primary'; statusText = 'Barista đang pha chế...'; }
    else if (order.status === 'COMPLETED') { badgeClass = 'bg-success'; statusText = 'Đã hoàn thành - Mời nhận món'; }
    else if (order.status === 'CANCELLED') { badgeClass = 'bg-danger'; statusText = 'Đã hủy đơn'; }

    body.innerHTML = `
        <div class="d-flex justify-content-between mb-1">
            <span class="small text-muted">Mã đơn hàng:</span>
            <span class="fw-bold">${order.orderCode}</span>
        </div>
        <div class="d-flex justify-content-between mb-2">
            <span class="small text-muted">Trạng thái:</span>
            <span class="badge ${badgeClass}">${statusText}</span>
        </div>
        <div class="small text-muted">Tổng tiền: ${fmtMoney(order.finalAmount)}</div>
    `;
}
