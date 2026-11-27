// ==========================================
// XÁC THỰC, PHÂN QUYỀN RBAC & CHỌN CHI NHÁNH
// ==========================================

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
    await applyAuthenticatedUI();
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

async function applyAuthenticatedUI() {
    document.getElementById('authSection').innerHTML = `
        <div class="d-flex align-items-center gap-2 text-white">
            <span class="badge bg-warning text-dark badge-role">${currentUser.role}</span>
            <span class="small fw-semibold">${currentUser.fullName}</span>
            <button class="btn btn-sm btn-outline-light" onclick="switchMode('staff')">Khu vực làm việc</button>
            <button class="btn btn-sm btn-danger" onclick="logout()"><i class="bi bi-box-arrow-right"></i></button>
        </div>`;

    if (currentUser.role === 'MANAGER') {
        await initManagerBranchSelector();
    } else {
        const badge = document.getElementById('branchBadge');
        if (badge) {
            badge.innerHTML = `<span class="small text-muted px-2"><i class="bi bi-shop"></i> ${currentUser.branchName || 'Chi nhánh'}</span>`;
        }
    }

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
        const sel = document.getElementById('qrTableSelector');
        loadQrMenu(sel ? sel.value : 'QR-HD01-T08');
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

async function initManagerBranchSelector() {
    const badge = document.getElementById('branchBadge');
    if (!badge) return;

    if (currentUser.role !== 'MANAGER') {
        badge.innerHTML = `<span class="small text-muted px-2"><i class="bi bi-shop"></i> ${currentUser.branchName || 'Chi nhánh'}</span>`;
        return;
    }

    try {
        let branches = managerCache.branches;
        if (!branches || branches.length === 0) {
            branches = await authFetch('/api/manager/branches');
            managerCache.branches = branches;
        }

        if (!currentUser.selectedBranchId) {
            currentUser.selectedBranchId = currentUser.branchId || (branches[0] ? branches[0].id : 1);
        }
        const activeBranch = branches.find(b => b.id === Number(currentUser.selectedBranchId)) || branches[0];
        if (activeBranch) {
            currentUser.selectedBranchId = activeBranch.id;
            currentUser.selectedBranchName = activeBranch.name;
            localStorage.setItem('sc_user', JSON.stringify(currentUser));
        }

        badge.innerHTML = `
            <div class="d-inline-flex align-items-center gap-1 bg-light border border-warning rounded-pill px-2 py-1 shadow-sm">
                <i class="bi bi-shop text-warning ms-1"></i>
                <span class="small text-muted fw-semibold ps-1">Chi nhánh:</span>
                <select id="managerBranchSelect" class="form-select form-select-sm border-0 bg-transparent fw-bold text-dark py-0 pe-4" style="cursor: pointer; width: auto; font-size: 0.85rem;" onchange="changeActiveBranch(this.value)">
                    ${branches.map(b => `<option value="${b.id}" ${b.id === Number(currentUser.selectedBranchId) ? 'selected' : ''}>${b.name}</option>`).join('')}
                </select>
            </div>
        `;
        updateManagerBranchLabels();
    } catch (e) {
        console.error('Lỗi khởi tạo danh sách chi nhánh:', e);
        badge.innerHTML = `<span class="small text-muted px-2"><i class="bi bi-shop"></i> ${currentUser.branchName || 'Chi nhánh'}</span>`;
    }
}

function changeActiveBranch(newBranchId) {
    const bId = Number(newBranchId);
    currentUser.selectedBranchId = bId;
    const branch = (managerCache.branches || []).find(b => b.id === bId);
    if (branch) {
        currentUser.selectedBranchName = branch.name;
    }
    localStorage.setItem('sc_user', JSON.stringify(currentUser));
    updateManagerBranchLabels();

    const activeTab = document.querySelector('.staff-tab:not(.d-none)');
    if (activeTab) {
        if (activeTab.id === 'managerTab') loadManagerDashboard();
        else if (activeTab.id === 'posTab') loadPosInit();
        else if (activeTab.id === 'baristaTab') loadBaristaOrders();
        else if (activeTab.id === 'inventoryTab') loadInventoryOverview();
    }
}
