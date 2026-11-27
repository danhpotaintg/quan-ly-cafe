// ==========================================
// QUẢN LÝ THỰC ĐƠN, CÔNG THỨC & BÁO CÁO (MANAGER)
// ==========================================

async function loadManagerDashboard() {
    try {
        const branchId = getActiveBranchId();
        const data = await authFetch('/api/manager/dashboard?branchId=' + branchId);
        managerCache.products = data.products || [];
        managerCache.ingredients = data.ingredients || [];
        managerCache.categories = data.categories || [];
        if (data.branches) {
            managerCache.branches = data.branches;
        }

        document.getElementById('mgrRevenue').innerText = fmtMoney(data.totalRevenue);
        document.getElementById('mgrValidOrders').innerText = data.validOrders;
        document.getElementById('mgrCancelOrders').innerText = data.cancelledOrders;
        updateManagerBranchLabels();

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
    } catch (e) {
        alert(e.message);
    }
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
                <div class="d-flex align-items-center gap-2">
                    <img src="${p.imageUrl || '/images/default-drink.svg'}"
                         alt="${p.name}"
                         class="table-thumb"
                         loading="lazy"
                         onerror="this.src='/images/default-drink.svg'">
                    <div>
                        <div class="fw-bold">${p.name}</div>
                        ${p.description ? `<div class="small text-muted text-truncate" style="max-width: 200px;">${p.description}</div>` : ''}
                    </div>
                </div>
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

function autoGenProductCode() {
    const codeInput = document.getElementById('newProdCode');
    if (!codeInput || codeInput.dataset.userEdited === 'true') return;

    const catSelect = document.getElementById('newProdCategory');
    const selectedCatText = catSelect && catSelect.selectedOptions[0] ? catSelect.selectedOptions[0].text : '';
    const nameInput = document.getElementById('newProdName');
    const name = nameInput ? nameInput.value.trim() : '';

    let prefix = 'SP';
    const normCat = removeDiacritics(selectedCatText).toLowerCase();
    if (normCat.includes('ca phe') || normCat.includes('cafe') || normCat.includes('coffee')) {
        prefix = 'CF';
    } else if (normCat.includes('tra') || normCat.includes('tea')) {
        prefix = 'TR';
    } else if (normCat.includes('da xay') || normCat.includes('sinh to') || normCat.includes('smoothie')) {
        prefix = 'DX';
    } else if (normCat.includes('banh') || normCat.includes('cake')) {
        prefix = 'BM';
    } else if (normCat.includes('nuoc ep') || normCat.includes('juice')) {
        prefix = 'NE';
    }

    let namePart = '';
    if (name) {
        const cleanName = removeDiacritics(name).toUpperCase().replace(/[^A-Z0-9\s]/g, '');
        const words = cleanName.split(/\s+/).filter(Boolean);
        namePart = words.join('');
    }

    codeInput.value = namePart ? `${prefix}-${namePart}` : (prefix ? `${prefix}-` : '');
}

function removeDiacritics(str) {
    return (str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D');
}

async function submitCreateProduct() {
    try {
        const catId = Number(document.getElementById('newProdCategory').value);
        const name = document.getElementById('newProdName').value.trim();
        const basePrice = Number(document.getElementById('newProdPrice').value);
        const code = document.getElementById('newProdCode').value.trim();
        const desc = document.getElementById('newProdDesc').value.trim();
        const img = document.getElementById('newProdImage').value.trim();
        const available = document.getElementById('newProdAvailable').checked;

        if (!name) return alert('Vui lòng nhập tên món!');
        if (!basePrice || basePrice < 0) return alert('Vui lòng nhập giá bán cơ bản hợp lệ!');

        const sizes = [];
        if (document.getElementById('sizeCheckS').checked) {
            sizes.push({ sizeName: 'S', priceAdjustment: Number(document.getElementById('sizeAdjS').value) || 0 });
        }
        if (document.getElementById('sizeCheckM').checked) {
            sizes.push({ sizeName: 'M', priceAdjustment: Number(document.getElementById('sizeAdjM').value) || 0 });
        }
        if (document.getElementById('sizeCheckL').checked) {
            sizes.push({ sizeName: 'L', priceAdjustment: Number(document.getElementById('sizeAdjL').value) || 0 });
        }

        const payload = {
            categoryId: catId,
            name: name,
            code: code || null,
            basePrice: basePrice,
            description: desc || null,
            imageUrl: img || null,
            isAvailable: available,
            sizes: sizes
        };

        const created = await authFetch('/api/manager/products', {
            method: 'POST',
            body: JSON.stringify(payload)
        });

        alert(`Tạo món thành công! Mã món: ${created.code} (${created.name})`);
        bootstrap.Modal.getInstance(document.getElementById('createProductModal')).hide();
        await loadManagerDashboard();
        focusRecipeForProduct(created.id);
    } catch (e) {
        alert(e.message);
    }
}

async function toggleProductStatus(productId) {
    try {
        const updated = await authFetch(`/api/manager/products/${productId}/toggle-status`, {
            method: 'PATCH'
        });
        await loadManagerDashboard();
    } catch (e) {
        alert(e.message);
    }
}

function focusRecipeForProduct(productId) {
    const prodSel = document.getElementById('recProductSelect');
    if (!prodSel) return;
    prodSel.value = productId;
    populateRecipeSizes();
    document.getElementById('recipeSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function populateRecipeSizes() {
    const prodId = Number(document.getElementById('recProductSelect').value);
    const prod = managerCache.products.find(p => p.id === prodId);
    const sizeSel = document.getElementById('recSizeSelect');
    if (!prod || !prod.listSizes || prod.listSizes.length === 0) {
        sizeSel.innerHTML = '<option value="">(Món chưa có size)</option>';
        renderRecipeEditor();
        return;
    }
    sizeSel.innerHTML = prod.listSizes.map(s =>
        `<option value="${s.id}">Size ${s.sizeName} (+${fmtMoney(s.priceAdjustment)})</option>`
    ).join('');
    renderRecipeEditor();
}

function renderRecipeEditor() {
    const prodId = Number(document.getElementById('recProductSelect').value);
    const sizeId = Number(document.getElementById('recSizeSelect').value);
    const tbody = document.getElementById('recipeEditorBody');

    if (!sizeId) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">Vui lòng chọn món và kích cỡ hợp lệ</td></tr>';
        return;
    }

    const prod = managerCache.products.find(p => p.id === prodId);
    const sizeObj = prod ? prod.listSizes.find(s => s.id === sizeId) : null;
    const recipes = (sizeObj && sizeObj.listRecipeItems) ? sizeObj.listRecipeItems : [];

    if (recipes.length === 0) {
        tbody.innerHTML = '';
        addRecipeRow();
        return;
    }

    tbody.innerHTML = '';
    recipes.forEach(r => addRecipeRow(r.ingredient.id, r.quantityRequired, r.wastagePercent));
}

function addRecipeRow(ingId = null, qty = '', waste = '0') {
    const tbody = document.getElementById('recipeEditorBody');
    const tr = document.createElement('tr');
    tr.className = 'recipe-row';
    const ingOptions = managerCache.ingredients.map(i =>
        `<option value="${i.id}" ${ingId === i.id ? 'selected' : ''}>${i.name} (${i.baseUnit})</option>`
    ).join('');

    tr.innerHTML = `
        <td><select class="form-select form-select-sm recipe-ing">${ingOptions}</select></td>
        <td><input type="number" class="form-control form-control-sm recipe-qty" value="${qty}" min="0.01" step="0.01" placeholder="vd: 20"></td>
        <td><input type="number" class="form-control form-control-sm recipe-waste" value="${waste}" min="0" max="100" placeholder="vd: 5"></td>
        <td class="text-center"><button class="btn btn-sm btn-outline-danger py-0 px-2" onclick="this.closest('tr').remove()"><i class="bi bi-trash"></i></button></td>
    `;
    tbody.appendChild(tr);
}

async function saveRecipeForSize() {
    const sizeId = Number(document.getElementById('recSizeSelect').value);
    if (!sizeId) return alert('Chưa chọn kích cỡ!');

    const rows = document.querySelectorAll('.recipe-row');
    const items = [];
    for (const r of rows) {
        const ingredientId = Number(r.querySelector('.recipe-ing').value);
        const quantityRequired = Number(r.querySelector('.recipe-qty').value);
        const wastagePercent = Number(r.querySelector('.recipe-waste').value) || 0;
        if (!quantityRequired || quantityRequired <= 0) {
            return alert('Định lượng nguyên liệu phải lớn hơn 0!');
        }
        items.push({ ingredientId, quantityRequired, wastagePercent });
    }

    try {
        await authFetch(`/api/manager/product-sizes/${sizeId}/recipes`, {
            method: 'POST',
            body: JSON.stringify(items)
        });
        alert('Lưu công thức & định mức thành công!');
        loadManagerDashboard();
    } catch (e) {
        alert(e.message);
    }
}
