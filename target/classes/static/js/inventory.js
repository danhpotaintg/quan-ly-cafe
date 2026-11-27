// ==========================================
// QUẢN LÝ TỒN KHO & NHẬP HÀNG (INVENTORY)
// ==========================================

async function loadInventoryOverview() {
    try {
        const branchId = getActiveBranchId();
        const data = await authFetch('/api/inventory/overview?branchId=' + branchId);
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
    } catch (e) {
        alert(e.message);
    }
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
                branchId: getActiveBranchId(),
                supplierId: Number(document.getElementById('impSupplier').value),
                items: [{
                    ingredientId: Number(document.getElementById('impIngredient').value),
                    importQuantity: Number(document.getElementById('impQty').value),
                    importPrice: Number(document.getElementById('impPrice').value),
                    expiryDate: document.getElementById('impExpiry').value
                }]
            })
        });
        alert('Nhập kho & Quy đổi đơn vị thành công! Đã tự động cập nhật tồn kho cho chi nhánh.');
        loadInventoryOverview();
    } catch (e) {
        alert(e.message);
    }
}
