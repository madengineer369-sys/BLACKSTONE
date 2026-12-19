const ADMIN_USERS_KEY = 'blackstone_users_v1';
const ADMIN_ORDERS_KEY = 'blackstone_orders_v1';
let uploadedDropImageData = '';

function switchAdminTab(tabId) {
    document.querySelectorAll('.admin-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
    document.querySelectorAll('.admin-tab-panel').forEach(panel => {
        panel.classList.toggle('active', panel.id === 'admin-' + tabId);
    });
}

function toggleSubCategoryField() {
    const cat = document.getElementById('dropCategory').value;
    document.getElementById('dropSubCategoryWrap').style.display = cat === 'tshirt' ? 'block' : 'none';
}

const esc = (v) => (window.escapeHTML ? window.escapeHTML(v) : String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
const safeImg = (u) => (window.sanitizeImageUrl ? window.sanitizeImageUrl(u) : 'assets/sig_tee.png');

function handleDropImageUpload(input) {
    const file = input.files && input.files[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
        alert('Only JPG, PNG, or WEBP images are permitted.');
        input.value = '';
        return;
    }
    if (file.size > 2 * 1024 * 1024) {
        alert('Image size must be 2 MB or less.');
        input.value = '';
        return;
    }

    // Verify magic bytes before reading as DataURL
    const headerReader = new FileReader();
    headerReader.onload = (hdrEvt) => {
        const bytes = new Uint8Array(hdrEvt.target.result);
        const isJpg = bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF;
        const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47;
        const isWebp = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
        if (!isJpg && !isPng && !isWebp) {
            alert('Invalid image file signature detected. Upload blocked for security.');
            input.value = '';
            return;
        }
        const reader = new FileReader();
        reader.onload = (e) => {
            uploadedDropImageData = e.target.result;
            document.getElementById('previewImg').src = uploadedDropImageData;
        };
        reader.readAsDataURL(file);
    };
    headerReader.readAsArrayBuffer(file.slice(0, 4));
}

function updateLivePreview() {
    const title = document.getElementById('dropTitle').value || 'Garment Title';
    const cat = document.getElementById('dropCategory').value.toUpperCase();
    const sub = document.getElementById('dropSubCategory').value.toUpperCase();
    const price = Number(document.getElementById('dropPrice').value || 0);
    const badge = document.getElementById('dropBadge').value || 'NEW DROP';
    const desc = document.getElementById('dropDesc').value || '';
    const img = uploadedDropImageData || document.getElementById('dropImage').value || 'assets/sig_tee.png';

    document.getElementById('previewTitle').textContent = title;
    document.getElementById('previewCategory').textContent = cat === 'TSHIRT' ? `T-SHIRT • ${sub}` : cat;
    document.getElementById('previewPrice').textContent = '₹' + price.toLocaleString('en-IN');
    document.getElementById('previewBadgeText').textContent = badge;
    document.getElementById('previewDesc').textContent = desc;
    document.getElementById('previewImg').src = img;
}

function toggleSizeSelect(el) {
    el.classList.toggle('selected');
    const checkbox = el.querySelector('input');
    if (checkbox) checkbox.checked = el.classList.contains('selected');
}

function handlePublishProduct(e) {
    e.preventDefault();
    const title = document.getElementById('dropTitle').value.trim();
    const category = document.getElementById('dropCategory').value;
    const subCategory = category === 'tshirt' ? document.getElementById('dropSubCategory').value : '';
    const price = Number(document.getElementById('dropPrice').value) || 1999;
    const originalPrice = Number(document.getElementById('dropOrigPrice').value) || Math.round(price * 1.25);
    const fabric = document.getElementById('dropFabric').value.trim();
    const badge = document.getElementById('dropBadge').value.trim() || 'NEW DROP';
    const image = uploadedDropImageData || document.getElementById('dropImage').value.trim() || 'assets/sig_tee.png';
    const description = document.getElementById('dropDesc').value.trim();
    const sizes = Array.from(document.querySelectorAll('.size-chip-label.selected input')).map(i => i.value);

    const newProduct = {
        id: 'bs-drop-' + Date.now(),
        name: title,
        category,
        subCategory,
        price,
        originalPrice,
        badge,
        rating: 5.0,
        reviews: 1,
        gsm: fabric,
        quality: fabric,
        fabric,
        hasSizeChart: true,
        image,
        description,
        colors: ['white', 'sage'],
        sizes: sizes.length ? sizes : ['S', 'M', 'L', 'XL'],
        isCustom: true
    };

    if (typeof saveCustomProduct === 'function') {
        saveCustomProduct(newProduct);
    } else {
        const list = JSON.parse(localStorage.getItem('blackstone_custom_products_v1') || '[]');
        list.unshift(newProduct);
        localStorage.setItem('blackstone_custom_products_v1', JSON.stringify(list));
    }

    uploadedDropImageData = '';
    alert(`✅ "${title}" dropped to live storefront!`);
    loadAdminInventory();
    switchAdminTab('inventory');
}

function loadAdminInventory() {
    const custom = typeof getCustomProducts === 'function' ? getCustomProducts() : JSON.parse(localStorage.getItem('blackstone_custom_products_v1') || '[]');
    const all = typeof BLACKSTONE_PRODUCTS !== 'undefined' ? BLACKSTONE_PRODUCTS : custom;
    document.getElementById('tabCountProducts').textContent = all.length;

    const tbody = document.getElementById('inventoryTableBody');
    tbody.innerHTML = all.map(p => {
        const isCustom = custom.some(c => c.id === p.id);
        return `
            <tr>
                <td><img src="${p.image || 'assets/sig_tee.png'}" style="width:46px;height:46px;object-fit:cover;border-radius:8px;border:1px solid #76C1A9;"></td>
                <td><strong>${p.name}</strong></td>
                <td>${(p.category || '').toUpperCase()}${p.subCategory ? ' • ' + p.subCategory.toUpperCase() : ''}</td>
                <td><strong>₹${Number(p.price).toLocaleString('en-IN')}</strong></td>
                <td><span class="status-chip ${isCustom ? 'paid' : 'shipped'}">${isCustom ? 'Admin Drop' : 'Core Catalog'}</span></td>
                <td>
                    ${isCustom ? `<button class="btn-table-action danger" onclick="deleteCustomDrop('${p.id}')" title="Delete Drop"><i class="fa-solid fa-trash"></i></button>` : '<span style="font-size:0.78rem;">Built-in</span>'}
                </td>
            </tr>
        `;
    }).join('');
}

function deleteCustomDrop(id) {
    if (!confirm('Remove this dropped item from the storefront?')) return;
    const custom = JSON.parse(localStorage.getItem('blackstone_custom_products_v1') || '[]').filter(p => p.id !== id);
    localStorage.setItem('blackstone_custom_products_v1', JSON.stringify(custom));
    if (window.BlackStoneDB && window.BlackStoneDB.isConnected()) {
        window.BlackStoneDB.deleteProduct(id);
    }
    if (typeof loadCustomProducts === 'function') loadCustomProducts();
    loadAdminInventory();
}

// User Data Management
function getAdminUsers() {
    let users = JSON.parse(localStorage.getItem(ADMIN_USERS_KEY) || '[]');
    if (users.length === 0) {
        users = [
            { id: 'u1', name: 'Karan Sharma', phone: '9876543210', email: 'karan@blackstone.in', address: 'Jehanabad, Bihar', level: 4 },
            { id: 'u2', name: 'Aarav Singh', phone: '9939836046', email: 'blackstonefashions.com', address: 'Makhdumpur, Bihar 804422', level: 8 }
        ];
        localStorage.setItem(ADMIN_USERS_KEY, JSON.stringify(users));
    }
    return users;
}

function handleSaveUser(e) {
    e.preventDefault();
    const users = getAdminUsers();
    const newUser = {
        id: 'u-' + Date.now(),
        name: document.getElementById('usrName').value.trim(),
        phone: document.getElementById('usrPhone').value.trim(),
        email: document.getElementById('usrEmail').value.trim() || '—',
        address: document.getElementById('usrAddress').value.trim() || '—',
        level: Math.min(25, Math.max(0, Number(document.getElementById('usrLevel').value) || 0))
    };
    users.unshift(newUser);
    localStorage.setItem(ADMIN_USERS_KEY, JSON.stringify(users));
    if (window.BlackStoneDB && window.BlackStoneDB.isConnected()) {
        window.BlackStoneDB.upsertUser(newUser);
    }
    e.target.reset();
    renderAdminUsers();
}

function renderAdminUsers() {
    const q = (document.getElementById('userSearchInput')?.value || '').toLowerCase();
    const users = getAdminUsers().filter(u =>
        u.name.toLowerCase().includes(q) || u.phone.toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q)
    );
    document.getElementById('tabCountUsers').textContent = getAdminUsers().length;
    document.getElementById('kpiUsers').textContent = getAdminUsers().length;

    document.getElementById('usersTableBody').innerHTML = users.map(u => `
        <tr>
            <td><strong>${esc(u.name)}</strong></td>
            <td>${esc(u.phone)}<br><small>${esc(u.email)}</small></td>
            <td>${esc(u.address)}</td>
            <td><span class="status-chip paid">Level ${Number(u.level) || 0} / 25</span></td>
            <td><button class="btn-table-action danger" onclick="deleteAdminUser('${esc(u.id)}')"><i class="fa-solid fa-trash"></i></button></td>
        </tr>
    `).join('');
}

function deleteAdminUser(id) {
    const users = getAdminUsers().filter(u => u.id !== id);
    localStorage.setItem(ADMIN_USERS_KEY, JSON.stringify(users));
    if (window.BlackStoneDB && window.BlackStoneDB.isConnected()) {
        window.BlackStoneDB.deleteUser(id);
    }
    renderAdminUsers();
}

function exportUsersCsv() {
    const users = getAdminUsers();
    const rows = [['Name', 'Phone', 'Email', 'Address', 'MysteryLevel'], ...users.map(u => [u.name, u.phone, u.email, u.address, u.level])];
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'blackstone-users.csv';
    a.click();
}

// Mystery Box 25-Level & 8-Digit Code Control
function loadAdminCodes() {
    let codes = JSON.parse(localStorage.getItem('blackstone_mystery_codes') || '[]');
    if (codes.length === 0) {
        codes = [
            { code: '48291034', orderId: '#BS-90210', rarity: 'legendary', used: false, timestamp: Date.now() - 3600000 },
            { code: '73910482', orderId: '#BS-89412', rarity: 'epic', used: true, timestamp: Date.now() - 86400000 }
        ];
        localStorage.setItem('blackstone_mystery_codes', JSON.stringify(codes));
    }
    const mState = typeof getMysteryState === 'function' ? getMysteryState() : { collectedTags: 0, unopenedBoxes: [] };
    const lvl = Math.min(25, mState.collectedTags || 0);
    document.getElementById('kpiVault').textContent = `${lvl} / 25`;
    document.getElementById('kpiCodesCount').innerHTML = `<i class="fa-solid fa-key"></i> ${codes.length} 8-Digit Codes`;
    document.getElementById('tabCountCodes').textContent = codes.length;
    document.getElementById('adminVaultSummary').textContent = `Current Level: ${lvl} / 25 • ${(mState.unopenedBoxes || []).length} Unopened Chests • ${(mState.redeemedCodes || []).length} Redeemed`;

    document.getElementById('codesTableBody').innerHTML = codes.map(c => `
        <tr>
            <td><strong style="font-family:var(--font-mono);font-size:1.05rem;letter-spacing:2px;">${c.code}</strong></td>
            <td>${c.orderId || '#BS-OFFLINE'}</td>
            <td><span class="status-chip shipped">${(c.rarity || 'RARE').toUpperCase()}</span></td>
            <td><span class="status-chip ${c.used ? 'pending' : 'paid'}">${c.used ? 'REDEEMED' : 'ACTIVE'}</span></td>
            <td>${new Date(c.timestamp || Date.now()).toLocaleDateString()}</td>
            <td><button class="btn-table-action" onclick="navigator.clipboard?.writeText('${c.code}');alert('Copied 8-digit code: ${c.code}')"><i class="fa-solid fa-copy"></i></button></td>
        </tr>
    `).join('');
}

function generate8DigitOfflineCode() {
    const code = Math.floor(10000000 + Math.random() * 90000000).toString();
    const codes = JSON.parse(localStorage.getItem('blackstone_mystery_codes') || '[]');
    const codeObj = {
        code,
        orderId: '#BS-OFFLINE-' + Math.floor(100 + Math.random() * 900),
        rarity: 'epic',
        used: false,
        timestamp: Date.now()
    };
    codes.unshift(codeObj);
    localStorage.setItem('blackstone_mystery_codes', JSON.stringify(codes));
    if (window.BlackStoneDB && window.BlackStoneDB.isConnected()) {
        window.BlackStoneDB.upsertMysteryCode(codeObj);
    }
    document.getElementById('inspectorCodeInput').value = code;
    inspectCodeAction();
    loadAdminCodes();
}

function inspectCodeAction() {
    const code = document.getElementById('inspectorCodeInput').value.trim();
    const panel = document.getElementById('inspectorResultPanel');
    if (!/^\d{8}$/.test(code)) {
        alert('Please enter a valid 8-digit numeric code.');
        return;
    }
    const codes = JSON.parse(localStorage.getItem('blackstone_mystery_codes') || '[]');
    const match = codes.find(c => c.code === code);
    panel.style.display = 'block';
    panel.innerHTML = match
        ? `<strong>${match.code}</strong> — Status: <strong>${match.used ? 'REDEEMED' : 'ACTIVE / UNUSED'}</strong> • Order: ${match.orderId || '#BS-OFFLINE'}`
        : `<strong>${code}</strong> — Valid 8-digit offline code format (ready for customer redemption on Mystery Box page).`;
}

function resetVaultDemo() {
    if (!confirm('Reset local Mystery Box 25-level vault progress?')) return;
    localStorage.removeItem('blackstone_mystery_state_v1');
    loadAdminCodes();
}

// Orders, Check Payment & Delivery
function getAdminOrders() {
    let orders = JSON.parse(localStorage.getItem(ADMIN_ORDERS_KEY) || '[]');
    if (orders.length === 0) {
        orders = [
            { orderId: '#BS-90210', customerName: 'Karan Sharma', phone: '9876543210', itemsSummary: 'Black Lizard 280GSM Oversize Tee (L × 1)', total: 5510, paymentMethod: 'Online / UPI', paymentStatus: 'Paid', deliveryStatus: 'Shipped', codes: ['48291034'] },
            { orderId: '#BS-89412', customerName: 'Aarav Singh', phone: '9939836046', itemsSummary: 'Obsidian 420GSM Winter Hoodie (XL × 1)', total: 4499, paymentMethod: 'COD', paymentStatus: 'Pending', deliveryStatus: 'Processing', codes: ['73910482'] }
        ];
        localStorage.setItem(ADMIN_ORDERS_KEY, JSON.stringify(orders));
    }
    return orders;
}

function loadAdminOrders() {
    const allOrders = getAdminOrders();
    const payFilter = document.getElementById('orderPaymentFilter')?.value || 'all';
    const filtered = payFilter === 'all' ? allOrders : allOrders.filter(o => o.paymentStatus === payFilter);

    const paidSum = allOrders.filter(o => o.paymentStatus === 'Paid').reduce((s, o) => s + Number(o.total || 0), 0);
    const pendingSum = allOrders.filter(o => o.paymentStatus === 'Pending').reduce((s, o) => s + Number(o.total || 0), 0);
    const deliveredCount = allOrders.filter(o => o.deliveryStatus === 'Delivered').length;

    document.getElementById('kpiRevenue').textContent = '₹' + paidSum.toLocaleString('en-IN');
    document.getElementById('kpiPendingCod').innerHTML = `<i class="fa-solid fa-wallet"></i> Pending COD: ₹${pendingSum.toLocaleString('en-IN')}`;
    document.getElementById('kpiOrders').textContent = allOrders.length;
    document.getElementById('kpiDelivered').innerHTML = `<i class="fa-solid fa-truck-fast"></i> ${deliveredCount} Delivered`;
    document.getElementById('tabCountOrders').textContent = allOrders.length;

    document.getElementById('ordersTableBody').innerHTML = filtered.map(o => `
        <tr>
            <td><strong>${o.orderId}</strong></td>
            <td><strong>${o.customerName}</strong><br><small>${o.phone}</small></td>
            <td style="max-width:220px;">${o.itemsSummary}</td>
            <td><strong>₹${Number(o.total || 0).toLocaleString('en-IN')}</strong><br><small>${o.paymentMethod || 'Online'}</small></td>
            <td>
                <select class="admin-input" style="padding:5px 8px;font-size:0.78rem;width:auto;" onchange="updateOrderStatus('${o.orderId}', 'paymentStatus', this.value)">
                    <option value="Paid" ${o.paymentStatus === 'Paid' ? 'selected' : ''}>Paid</option>
                    <option value="Pending" ${o.paymentStatus === 'Pending' ? 'selected' : ''}>Pending (COD)</option>
                    <option value="Failed" ${o.paymentStatus === 'Failed' ? 'selected' : ''}>Failed</option>
                    <option value="Refunded" ${o.paymentStatus === 'Refunded' ? 'selected' : ''}>Refunded</option>
                </select>
            </td>
            <td>
                <select class="admin-input" style="padding:5px 8px;font-size:0.78rem;width:auto;" onchange="updateOrderStatus('${o.orderId}', 'deliveryStatus', this.value)">
                    <option value="Processing" ${o.deliveryStatus === 'Processing' ? 'selected' : ''}>Processing</option>
                    <option value="Packed" ${o.deliveryStatus === 'Packed' ? 'selected' : ''}>Packed</option>
                    <option value="Shipped" ${o.deliveryStatus === 'Shipped' ? 'selected' : ''}>Shipped</option>
                    <option value="Out for Delivery" ${o.deliveryStatus === 'Out for Delivery' ? 'selected' : ''}>Out for Delivery</option>
                    <option value="Delivered" ${o.deliveryStatus === 'Delivered' ? 'selected' : ''}>Delivered</option>
                </select>
            </td>
            <td><span style="font-family:var(--font-mono);font-weight:700;">${(o.codes && o.codes[0]) || '—'}</span></td>
        </tr>
    `).join('');
}

function updateOrderStatus(orderId, field, value) {
    const orders = getAdminOrders();
    const target = orders.find(o => o.orderId === orderId);
    if (target) {
        target[field] = value;
        localStorage.setItem(ADMIN_ORDERS_KEY, JSON.stringify(orders));
        if (window.BlackStoneDB && window.BlackStoneDB.isConnected()) {
            window.BlackStoneDB.updateOrderField(orderId, field, value);
        }
        loadAdminOrders();
    }
}

function addManualOfflineOrder() {
    const name = prompt('Customer Name:', 'Walk-in Buyer');
    if (!name) return;
    const phone = prompt('Customer Mobile:', '9876543210') || '—';
    const item = prompt('Garment Title:', 'Black Stone Oversize Tee') || 'Garment';
    const total = Number(prompt('Order Amount (₹):', '599')) || 599;
    const code = Math.floor(10000000 + Math.random() * 90000000).toString();

    const orders = getAdminOrders();
    const newOrder = {
        orderId: '#BS-OFF-' + Math.floor(100 + Math.random() * 900),
        customerName: name,
        phone,
        itemsSummary: item,
        total,
        paymentMethod: 'Offline Cash / UPI',
        paymentStatus: 'Paid',
        deliveryStatus: 'Delivered',
        codes: [code],
        source: 'Offline',
        timestamp: Date.now()
    };
    orders.unshift(newOrder);
    localStorage.setItem(ADMIN_ORDERS_KEY, JSON.stringify(orders));

    const codes = JSON.parse(localStorage.getItem('blackstone_mystery_codes') || '[]');
    const codeObj = { code, orderId: newOrder.orderId, rarity: 'epic', used: false, timestamp: Date.now() };
    codes.unshift(codeObj);
    localStorage.setItem('blackstone_mystery_codes', JSON.stringify(codes));

    if (window.BlackStoneDB && window.BlackStoneDB.isConnected()) {
        window.BlackStoneDB.upsertOrder(newOrder);
        window.BlackStoneDB.upsertMysteryCode(codeObj);
    }

    loadAdminOrders();
    loadAdminCodes();
    alert(`Offline order added! Customer 8-digit Mystery Box code: ${code}`);
}

async function refreshSupabaseStatusBanner() {
    const banner = document.getElementById('supabaseStatusBanner');
    const urlInput = document.getElementById('sbUrlInput');
    const keyInput = document.getElementById('sbKeyInput');
    if (!banner || !window.BlackStoneDB) return;

    const creds = window.BlackStoneDB.getCredentials();
    if (urlInput && creds.url) urlInput.value = creds.url;
    if (keyInput && creds.anonKey) keyInput.value = creds.anonKey;

    if (!window.BlackStoneDB.isConnected()) {
        banner.textContent = 'Local Mode (Supabase not configured yet — enter your URL & Anon Key below).';
        return;
    }
    const res = await window.BlackStoneDB.testConnection();
    banner.textContent = res.ok ? `✅ ${res.message}` : `⚠️ Supabase Error: ${res.message}`;
}

async function handleSaveSupabaseConfig(e) {
    e.preventDefault();
    if (!window.BlackStoneDB) return;
    const url = document.getElementById('sbUrlInput').value.trim();
    const key = document.getElementById('sbKeyInput').value.trim();
    window.BlackStoneDB.saveCredentials(url, key);
    await refreshSupabaseStatusBanner();
    await syncAllFromSupabase();
}

async function syncAllFromSupabase() {
    if (!window.BlackStoneDB || !window.BlackStoneDB.isConnected()) return;
    const [products, users, orders, codes] = await Promise.all([
        window.BlackStoneDB.fetchProducts(),
        window.BlackStoneDB.fetchUsers(),
        window.BlackStoneDB.fetchOrders(),
        window.BlackStoneDB.fetchMysteryCodes()
    ]);
    if (Array.isArray(products) && products.length) {
        localStorage.setItem('blackstone_custom_products_v1', JSON.stringify(products));
        if (typeof loadCustomProducts === 'function') loadCustomProducts();
    }
    if (Array.isArray(users) && users.length) localStorage.setItem(ADMIN_USERS_KEY, JSON.stringify(users));
    if (Array.isArray(orders) && orders.length) localStorage.setItem(ADMIN_ORDERS_KEY, JSON.stringify(orders));
    if (Array.isArray(codes) && codes.length) localStorage.setItem('blackstone_mystery_codes', JSON.stringify(codes));

    loadAdminInventory();
    renderAdminUsers();
    loadAdminCodes();
    loadAdminOrders();
}

const ADMIN_LOGIN_ATTEMPTS_KEY = 'blackstone_admin_login_attempts_v1';
const ADMIN_IDLE_TIMEOUT_MS = 30 * 60 * 1000;
let adminIdleTimer = null;

function resetAdminIdleTimer() {
    if (adminIdleTimer) clearTimeout(adminIdleTimer);
    adminIdleTimer = setTimeout(async () => {
        if (window.BlackStoneDB && await window.BlackStoneDB.getSession()) {
            await handleAdminLogout();
            alert('Session expired after 30 minutes of inactivity. Please sign in again.');
        }
    }, ADMIN_IDLE_TIMEOUT_MS);
}

['click', 'keydown', 'mousemove', 'scroll'].forEach(evt => {
    window.addEventListener(evt, resetAdminIdleTimer, { passive: true });
});

function getLoginAttemptState() {
    try {
        return JSON.parse(localStorage.getItem(ADMIN_LOGIN_ATTEMPTS_KEY) || '{"count":0,"lockedUntil":0}');
    } catch (e) {
        return { count: 0, lockedUntil: 0 };
    }
}

async function checkAdminAuthGate() {
    const gate = document.getElementById('adminAuthGate');
    const mainWrap = document.getElementById('adminMainWrap');
    const logoutBtn = document.getElementById('adminLogoutBtn');
    const emailLabel = document.getElementById('adminUserEmailLabel');
    if (!gate || !window.BlackStoneDB) return false;

    const session = await window.BlackStoneDB.getSession();
    if (session && session.user) {
        gate.style.display = 'none';
        if (mainWrap) mainWrap.style.display = 'block';
        if (logoutBtn) logoutBtn.style.display = 'inline-flex';
        if (emailLabel) emailLabel.textContent = session.user.email || 'Rudra Tattva Admin';
        resetAdminIdleTimer();
        return true;
    } else {
        gate.style.display = 'flex';
        if (mainWrap) mainWrap.style.display = 'none';
        if (logoutBtn) logoutBtn.style.display = 'none';
        return false;
    }
}

async function handleAdminLogin(e) {
    e.preventDefault();
    const errBox = document.getElementById('adminAuthError');
    const btn = document.getElementById('adminLoginSubmitBtn');
    const email = document.getElementById('adminLoginEmail').value.trim();
    const password = document.getElementById('adminLoginPassword').value;

    const attemptState = getLoginAttemptState();
    const now = Date.now();
    if (attemptState.lockedUntil && now < attemptState.lockedUntil) {
        const minsLeft = Math.ceil((attemptState.lockedUntil - now) / 60000);
        errBox.textContent = `Too many failed attempts. Try again in ${minsLeft} minute(s).`;
        errBox.style.display = 'block';
        return;
    }

    errBox.style.display = 'none';
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-2"></i> Signing in...';

    const res = await window.BlackStoneDB.signIn(email, password);
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-solid fa-lock-open me-2"></i> Unlock Admin Dashboard';

    if (!res.ok) {
        const nextCount = (attemptState.count || 0) + 1;
        const lockedUntil = nextCount >= 5 ? Date.now() + 5 * 60 * 1000 : 0;
        localStorage.setItem(ADMIN_LOGIN_ATTEMPTS_KEY, JSON.stringify({ count: nextCount, lockedUntil }));
        errBox.textContent = lockedUntil
            ? '5 failed login attempts. Admin login locked for 5 minutes.'
            : (res.message || 'Invalid admin credentials.');
        errBox.style.display = 'block';
        return;
    }

    localStorage.removeItem(ADMIN_LOGIN_ATTEMPTS_KEY);
    await checkAdminAuthGate();
    await syncAllFromSupabase();
}

async function handleAdminLogout() {
    if (adminIdleTimer) clearTimeout(adminIdleTimer);
    if (window.BlackStoneDB) await window.BlackStoneDB.signOut();
    await checkAdminAuthGate();
}

window.addEventListener('DOMContentLoaded', async () => {
    const authed = await checkAdminAuthGate();
    if (!authed) return;
    updateLivePreview();
    loadAdminInventory();
    renderAdminUsers();
    loadAdminCodes();
    loadAdminOrders();
    await refreshSupabaseStatusBanner();
    if (window.BlackStoneDB && window.BlackStoneDB.isConnected()) {
        await syncAllFromSupabase();
    }
});
