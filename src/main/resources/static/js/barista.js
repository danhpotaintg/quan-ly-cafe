// ==========================================
// MÀN HÌNH PHA CHẾ BARISTA (KDS)
// ==========================================

async function loadBaristaOrders() {
    try {
        const branchId = getActiveBranchId();
        const orders = await authFetch('/api/barista/orders?branchId=' + branchId);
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
    } catch (e) {
        alert(e.message);
    }
}

async function updateBaristaStatus(orderId, status) {
    try {
        await authFetch(`/api/barista/orders/${orderId}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status })
        });
        loadBaristaOrders();
    } catch (e) {
        alert(e.message);
    }
}
