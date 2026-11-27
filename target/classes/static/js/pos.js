// ==========================================
// MÀN HÌNH BÁN HÀNG TẠI QUẦY (POS & ORDER)
// ==========================================

async function loadPosInit() {
    try {
        const branchId = getActiveBranchId();
        const data = await authFetch('/api/pos/init?branchId=' + branchId);
        posProductsCache = data.products;
        document.getElementById('posProductGrid').innerHTML = data.products.map(p => `
            <div class="col-md-6">
                <div class="card pos-product-card ${!p.isAvailable ? 'out-of-stock' : ''}" onclick="${p.isAvailable ? `openCustomize(${p.id}, 'pos')` : ''}">
                    <div class="card-body p-2 d-flex align-items-center gap-2">
                        <img src="${p.imageUrl || '/images/default-drink.svg'}"
                             alt="${p.name}"
                             class="pos-thumb"
                             loading="lazy"
                             onerror="this.src='/images/default-drink.svg'">
                        <div class="flex-grow-1 overflow-hidden">
                            <div class="fw-bold small text-truncate" title="${p.name}">${p.name}</div>
                            <div class="text-danger small fw-semibold">${fmtMoney(p.basePrice)}</div>
                        </div>
                        ${p.isAvailable ? '<span class="badge bg-success flex-shrink-0">+ Thêm</span>' : '<span class="badge bg-danger flex-shrink-0">Hết NL</span>'}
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
    } catch (e) {
        alert(e.message);
    }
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
                branchId: getActiveBranchId(),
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
    } catch (e) {
        alert(e.message);
    }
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
    } catch (e) {
        alert(e.message);
    }
}
