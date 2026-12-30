const ADMIN_USERS_KEY = 'blackstone_users_v1';
const ADMIN_ORDERS_KEY = 'blackstone_orders_v1';
const MAX_PRODUCT_IMAGES = 5;
let productImageItems = []; // [{ type: 'url', src } | { type: 'file', file, preview }]
let activePreviewImageIdx = 0;
let editingProductId = null;
let adminToastTimer = null;

function showAdminToast(message, type = 'success') {
    let el = document.getElementById('adminToast');
    if (!el) {
        el = document.createElement('div');
        el.id = 'adminToast';
        el.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:99999;max-width:380px;padding:14px 18px;border-radius:12px;font-weight:600;font-size:0.9rem;box-shadow:0 12px 32px rgba(0,0,0,0.35);color:#fff;';
        document.body.appendChild(el);
    }
    const palette = {
        success: { bg: '#123126', border: '#76C1A9' },
        error: { bg: '#3f171b', border: '#e05a65' },
        info: { bg: '#1d2838', border: '#76a9fa' }
    };
    const p = palette[type] || palette.success;
    el.style.background = p.bg;
    el.style.border = `1.5px solid ${p.border}`;
    el.textContent = message;
    el.style.display = 'block';
    if (adminToastTimer) clearTimeout(adminToastTimer);
    adminToastTimer = setTimeout(() => { el.style.display = 'none'; }, 4500);
}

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

function getItemPreviewSrc(item) {
    return item ? (item.type === 'file' ? item.preview : item.src) : 'assets/sig_tee.png';
}

function renderDropImagesGallery() {
    const grid = document.getElementById('dropImagesPreviewGrid');
    const countEl = document.getElementById('dropImagesCount');
    if (countEl) countEl.textContent = `${productImageItems.length} / ${MAX_PRODUCT_IMAGES} images`;
    if (activePreviewImageIdx >= productImageItems.length) activePreviewImageIdx = 0;

    if (grid) {
        if (!productImageItems.length) {
            grid.innerHTML = `<span style="font-size:0.8rem; opacity:0.7;">No images added yet — upload up to ${MAX_PRODUCT_IMAGES} photos or click <strong>Add</strong> beside a URL.</span>`;
        } else {
            grid.innerHTML = productImageItems.map((item, idx) => {
                const src = safeImg(getItemPreviewSrc(item));
                const isCover = idx === 0;
                return `
                    <div style="position:relative; width:82px; height:82px; border-radius:10px; overflow:hidden; border:2px solid ${isCover ? '#76C1A9' : 'rgba(118,193,169,0.35)'}; background:#111;">
                        <img src="${src}" alt="Product image ${idx + 1}" onclick="selectPreviewImage(${idx})" style="width:100%; height:100%; object-fit:cover; cursor:pointer;" onerror="this.src='assets/mystery_box.png'">
                        ${isCover ? '<span style="position:absolute; top:3px; left:3px; background:#76C1A9; color:#0b1914; font-size:0.6rem; font-weight:800; padding:1px 5px; border-radius:4px;">COVER</span>' : `<button type="button" onclick="setCoverImage(${idx})" title="Set as Cover" style="position:absolute; top:3px; left:3px; background:rgba(0,0,0,0.7); color:#fff; border:none; border-radius:4px; font-size:0.62rem; padding:1px 5px; cursor:pointer;"><i class="fa-solid fa-star"></i></button>`}
                        <button type="button" onclick="removeDropImage(${idx})" title="Remove image" style="position:absolute; top:3px; right:3px; background:rgba(190,30,45,0.9); color:#fff; border:none; border-radius:4px; width:18px; height:18px; font-size:0.7rem; line-height:1; cursor:pointer; display:flex; align-items:center; justify-content:center;">&times;</button>
                    </div>
                `;
            }).join('');
        }
    }

    const thumbStrip = document.getElementById('previewThumbStrip');
    if (thumbStrip) {
        if (productImageItems.length > 1) {
            thumbStrip.style.display = 'flex';
            thumbStrip.innerHTML = productImageItems.map((item, idx) => `
                <img src="${safeImg(getItemPreviewSrc(item))}" onclick="selectPreviewImage(${idx})" alt="Thumb ${idx + 1}" style="width:40px; height:40px; object-fit:cover; border-radius:6px; cursor:pointer; border:2px solid ${idx === activePreviewImageIdx ? '#76C1A9' : 'transparent'};" onerror="this.src='assets/mystery_box.png'">
            `).join('');
        } else {
            thumbStrip.style.display = 'none';
            thumbStrip.innerHTML = '';
        }
    }
}

function selectPreviewImage(idx) {
    if (idx < 0 || idx >= productImageItems.length) return;
    activePreviewImageIdx = idx;
    updateLivePreview();
    renderDropImagesGallery();
}

function setCoverImage(idx) {
    if (idx <= 0 || idx >= productImageItems.length) return;
    const [picked] = productImageItems.splice(idx, 1);
    productImageItems.unshift(picked);
    activePreviewImageIdx = 0;
    const urlInput = document.getElementById('dropImage');
    if (urlInput && picked.type === 'url') urlInput.value = picked.src;
    renderDropImagesGallery();
    updateLivePreview();
    showAdminToast('Cover photo updated.', 'info');
}

function removeDropImage(idx) {
    if (idx < 0 || idx >= productImageItems.length) return;
    productImageItems.splice(idx, 1);
    if (activePreviewImageIdx >= productImageItems.length) activePreviewImageIdx = 0;
    renderDropImagesGallery();
    updateLivePreview();
}

function addDropImageUrl() {
    const input = document.getElementById('dropImage');
    const url = (input?.value || '').trim();
    if (!url) {
        showAdminToast('Enter an image path or URL first.', 'error');
        return;
    }
    if (productImageItems.length >= MAX_PRODUCT_IMAGES) {
        showAdminToast(`Maximum ${MAX_PRODUCT_IMAGES} images allowed per product.`, 'error');
        return;
    }
    if (productImageItems.some(it => it.type === 'url' && it.src === url)) {
        showAdminToast('That image URL is already added.', 'info');
        return;
    }
    productImageItems.push({ type: 'url', src: url });
    activePreviewImageIdx = productImageItems.length - 1;
    renderDropImagesGallery();
    updateLivePreview();
    showAdminToast(`Added image (${productImageItems.length}/${MAX_PRODUCT_IMAGES}).`, 'info');
}

function readFileValidated(file) {
    return new Promise((resolve) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
        if (!allowedTypes.includes(file.type)) {
            return resolve({ ok: false, reason: `"${file.name}": only JPG, PNG, WEBP, or GIF allowed.` });
        }
        if (file.size > 5 * 1024 * 1024) {
            return resolve({ ok: false, reason: `"${file.name}": exceeds 5 MB limit.` });
        }
        const headerReader = new FileReader();
        headerReader.onload = (hdrEvt) => {
            const bytes = new Uint8Array(hdrEvt.target.result);
            const isJpg = bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF;
            const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47;
            const isWebp = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
            const isGif = bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46;
            if (!isJpg && !isPng && !isWebp && !isGif) {
                return resolve({ ok: false, reason: `"${file.name}": invalid image signature.` });
            }
            const reader = new FileReader();
            reader.onload = (e) => resolve({ ok: true, file, preview: e.target.result });
            reader.onerror = () => resolve({ ok: false, reason: `"${file.name}": could not read file.` });
            reader.readAsDataURL(file);
        };
        headerReader.onerror = () => resolve({ ok: false, reason: `"${file.name}": could not read file header.` });
        headerReader.readAsArrayBuffer(file.slice(0, 4));
    });
}

async function handleDropImageUpload(input) {
    const files = Array.from(input.files || []);
    if (!files.length) return;

    const remainingSlots = MAX_PRODUCT_IMAGES - productImageItems.length;
    if (remainingSlots <= 0) {
        showAdminToast(`You already have ${MAX_PRODUCT_IMAGES} images. Remove one to add another.`, 'error');
        input.value = '';
        return;
    }

    const toProcess = files.slice(0, remainingSlots);
    const skippedCount = Math.max(0, files.length - remainingSlots);
    let addedCount = 0;
    const errors = [];

    for (const file of toProcess) {
        const res = await readFileValidated(file);
        if (res.ok) {
            productImageItems.push({ type: 'file', file: res.file, preview: res.preview });
            addedCount++;
        } else {
            errors.push(res.reason);
        }
    }

    input.value = '';
    if (addedCount > 0) {
        activePreviewImageIdx = productImageItems.length - 1;
        renderDropImagesGallery();
        updateLivePreview();
    }

    if (errors.length) {
        showAdminToast(errors[0] + (errors.length > 1 ? ` (+${errors.length - 1} more error)` : ''), 'error');
    } else if (skippedCount > 0) {
        showAdminToast(`Added ${addedCount} image(s). Skipped ${skippedCount} — max ${MAX_PRODUCT_IMAGES} per product.`, 'info');
    } else if (addedCount > 0) {
        showAdminToast(`${addedCount} image(s) added (${productImageItems.length}/${MAX_PRODUCT_IMAGES}).`, 'info');
    }
}

function updateLivePreview() {
    const title = document.getElementById('dropTitle').value || 'Garment Title';
    const cat = document.getElementById('dropCategory').value.toUpperCase();
    const sub = document.getElementById('dropSubCategory').value.toUpperCase();
    const price = Number(document.getElementById('dropPrice').value || 0);
    const badge = document.getElementById('dropBadge').value || 'NEW DROP';
    const desc = document.getElementById('dropDesc').value || '';
    const activeItem = productImageItems[activePreviewImageIdx] || productImageItems[0];
    const img = activeItem ? getItemPreviewSrc(activeItem) : (document.getElementById('dropImage').value || 'assets/sig_tee.png');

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

            function setSizeSelection(sizes) {
                const active = Array.isArray(sizes) && sizes.length ? sizes.map(s => String(s).toUpperCase()) : ['S', 'M', 'L', 'XL'];
                document.querySelectorAll('.size-chip-label').forEach(label => {
                    const input = label.querySelector('input');
                    const matched = input && active.includes(String(input.value).toUpperCase());
                    label.classList.toggle('selected', Boolean(matched));
                    if (input) input.checked = Boolean(matched);
                });
            }

            function startEditProduct(id) {
                const all = typeof BLACKSTONE_PRODUCTS !== 'undefined'
                    ? BLACKSTONE_PRODUCTS
                    : JSON.parse(localStorage.getItem('blackstone_custom_products_v1') || '[]');
                const p = all.find(item => item.id === id);
                if (!p) {
                    showAdminToast('Product not found in local catalog.', 'error');
                    return;
                }

                editingProductId = p.id;
                const existingImgs = Array.isArray(p.images) && p.images.length
                    ? p.images.filter(Boolean).slice(0, MAX_PRODUCT_IMAGES)
                    : [p.image || 'assets/sig_tee.png'];
                productImageItems = existingImgs.map(src => ({ type: 'url', src }));
                activePreviewImageIdx = 0;

                document.getElementById('dropTitle').value = p.name || '';
                document.getElementById('dropCategory').value = p.category || 'tshirt';
                toggleSubCategoryField();
                if (p.subCategory) document.getElementById('dropSubCategory').value = p.subCategory;
                document.getElementById('dropPrice').value = Number(p.price) || 599;
                document.getElementById('dropOrigPrice').value = Number(p.originalPrice) || 999;
                document.getElementById('dropFabric').value = p.fabric || p.gsm || '';
                document.getElementById('dropBadge').value = p.badge || 'NEW DROP';
                document.getElementById('dropImage').value = existingImgs[0] || 'assets/sig_tee.png';
                document.getElementById('dropDesc').value = p.description || '';
                const stockEl = document.getElementById('dropInStock');
                if (stockEl) stockEl.checked = p.inStock !== false;
                const fileInput = document.getElementById('dropImageFile');
                if (fileInput) fileInput.value = '';
                setSizeSelection(p.sizes);

                const heading = document.getElementById('dropFormHeading');
                if (heading) heading.innerHTML = `<i class="fa-solid fa-pen-to-square"></i> Edit Product: ${esc(p.name)}`;
                const submitBtn = document.getElementById('dropSubmitBtn');
                if (submitBtn) submitBtn.innerHTML = '<i class="fa-solid fa-floppy-disk me-2"></i> Save Changes to Supabase';
                const cancelBtn = document.getElementById('dropCancelEditBtn');
                if (cancelBtn) cancelBtn.style.display = 'inline-flex';

                renderDropImagesGallery();
                updateLivePreview();
                switchAdminTab('studio');
                showAdminToast(`Editing "${p.name}" (${productImageItems.length}/${MAX_PRODUCT_IMAGES} images).`, 'info');
            }

            function cancelEditProduct() {
                editingProductId = null;
                productImageItems = [];
                activePreviewImageIdx = 0;
                const fileInput = document.getElementById('dropImageFile');
                if (fileInput) fileInput.value = '';
                const stockEl = document.getElementById('dropInStock');
                if (stockEl) stockEl.checked = true;

                const heading = document.getElementById('dropFormHeading');
                if (heading) heading.innerHTML = '<i class="fa-solid fa-plus-circle"></i> Drop New Item to Storefront';
                const submitBtn = document.getElementById('dropSubmitBtn');
                if (submitBtn) submitBtn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up me-2"></i> Drop Item to Live Website';
                const cancelBtn = document.getElementById('dropCancelEditBtn');
                if (cancelBtn) cancelBtn.style.display = 'none';
                renderDropImagesGallery();
                updateLivePreview();
            }

            async function handlePublishProduct(e) {
                e.preventDefault();
                const submitBtn = document.getElementById('dropSubmitBtn');
                const origBtnHtml = submitBtn ? submitBtn.innerHTML : '';
                if (submitBtn) {
                    submitBtn.disabled = true;
                    submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-2"></i> Uploading & Saving...';
                }

                const isEditing = Boolean(editingProductId);
                const productId = editingProductId || ('bs-drop-' + Date.now());
                const title = document.getElementById('dropTitle').value.trim();
                const category = document.getElementById('dropCategory').value;
                const subCategory = category === 'tshirt' ? document.getElementById('dropSubCategory').value : '';
                const price = Number(document.getElementById('dropPrice').value) || 599;
                const originalPrice = Number(document.getElementById('dropOrigPrice').value) || Math.round(price * 1.25);
                const fabric = document.getElementById('dropFabric').value.trim();
                const badge = document.getElementById('dropBadge').value.trim() || 'NEW DROP';
                const description = document.getElementById('dropDesc').value.trim();
                const inStockEl = document.getElementById('dropInStock');
                const inStock = inStockEl ? inStockEl.checked : true;
                const sizes = Array.from(document.querySelectorAll('.size-chip-label.selected input')).map(i => i.value);

                const itemsToSave = productImageItems.slice(0, MAX_PRODUCT_IMAGES);
                if (!itemsToSave.length) {
                    const fallbackUrl = document.getElementById('dropImage').value.trim() || 'assets/sig_tee.png';
                    itemsToSave.push({ type: 'url', src: fallbackUrl });
                }

                const finalImages = [];
                const uploadErrors = [];
                for (let i = 0; i < itemsToSave.length; i++) {
                    const item = itemsToSave[i];
                    if (item.type === 'file') {
                        if (window.BlackStoneDB && window.BlackStoneDB.isConnected()) {
                            const up = await window.BlackStoneDB.uploadProductImage(item.file, productId, i);
                            if (up.ok && up.url) {
                                finalImages.push(up.url);
                            } else {
                                uploadErrors.push(up.error || `Image ${i + 1} failed`);
                                if (item.preview) finalImages.push(item.preview);
                            }
                        } else if (item.preview) {
                            finalImages.push(item.preview);
                        }
                    } else if (item.src) {
                        finalImages.push(item.src);
                    }
                }

                const safeFinalImages = finalImages.length ? finalImages.slice(0, MAX_PRODUCT_IMAGES) : ['assets/sig_tee.png'];
                const image = safeFinalImages[0];

                const newProduct = {
                    id: productId,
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
                    images: safeFinalImages,
                    description,
                    colors: ['white', 'sage'],
                    sizes: sizes.length ? sizes : ['S', 'M', 'L', 'XL'],
                    inStock,
                    isCustom: true
                };

                    // Update localStorage cache (replace if editing, prepend if new)
                    let list = [];
                    try { list = JSON.parse(localStorage.getItem('blackstone_custom_products_v1') || '[]'); } catch { list = []; }
                    const existingIdx = list.findIndex(item => item.id === productId);
                    if (existingIdx >= 0) {
                        list[existingIdx] = newProduct;
                    } else {
                        list.unshift(newProduct);
                    }
                    localStorage.setItem('blackstone_custom_products_v1', JSON.stringify(list));

                    // Persist to Supabase and report the REAL result
                    let dbMsg = '';
                    let toastType = 'success';
                    if (window.BlackStoneDB && window.BlackStoneDB.isConnected()) {
                        const res = await window.BlackStoneDB.upsertProduct(newProduct);
                        if (res.ok && !uploadErrors.length) {
                            dbMsg = isEditing
                                ? `Updated "${title}" with ${safeFinalImages.length} image(s) in Supabase!`
                                : `Dropped "${title}" with ${safeFinalImages.length} image(s) to Supabase!`;
                        } else if (res.ok && uploadErrors.length) {
                            toastType = 'info';
                            dbMsg = `Saved "${title}" (${uploadErrors.length} upload issue: ${uploadErrors[0]})`;
                        } else {
                            toastType = 'error';
                            dbMsg = `Saved locally, but Supabase sync failed: ${res.error}`;
                        }
                    } else {
                        toastType = 'info';
                        dbMsg = `Saved "${title}" locally (Supabase offline).`;
                    }

                    if (typeof loadCustomProducts === 'function') loadCustomProducts();
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.innerHTML = origBtnHtml;
                    }
                    cancelEditProduct();
                    loadAdminInventory();
                    switchAdminTab('inventory');
                    showAdminToast(dbMsg, toastType);
                }

                function loadAdminInventory() {
                    const custom = typeof getCustomProducts === 'function' ? getCustomProducts() : JSON.parse(localStorage.getItem('blackstone_custom_products_v1') || '[]');
                    const all = typeof BLACKSTONE_PRODUCTS !== 'undefined' ? BLACKSTONE_PRODUCTS : custom;
                    document.getElementById('tabCountProducts').textContent = all.length;

                    const tbody = document.getElementById('inventoryTableBody');
                    tbody.innerHTML = all.map(p => {
                        const isCustom = custom.some(c => c.id === p.id);
                        const safeId = esc(p.id);
                        const inStock = p.inStock !== false;
                        const imgCount = Array.isArray(p.images) && p.images.length ? p.images.length : 1;
                        return `
            <tr>
                <td>
                    <div style="position:relative; display:inline-block;">
                        <img src="${safeImg(p.image)}" alt="${esc(p.name)}" style="width:46px;height:46px;object-fit:cover;border-radius:8px;border:1px solid #76C1A9;">
                        ${imgCount > 1 ? `<span style="position:absolute; bottom:-4px; right:-6px; background:#76C1A9; color:#0b1914; font-size:0.65rem; font-weight:800; padding:1px 4px; border-radius:6px;">${imgCount}</span>` : ''}
                    </div>
                </td>
                <td><strong>${esc(p.name)}</strong></td>
                <td>${esc((p.category || '').toUpperCase())}${p.subCategory ? ' • ' + esc(p.subCategory.toUpperCase()) : ''}</td>
                <td><strong>₹${Number(p.price || 0).toLocaleString('en-IN')}</strong></td>
                <td>
                    <span class="status-chip ${isCustom ? 'paid' : 'shipped'}">${isCustom ? 'Synced / Drop' : 'Core Catalog'}</span>
                    ${!inStock ? '<br><span class="status-chip pending" style="margin-top:4px;font-size:0.68rem;">Out of Stock</span>' : ''}
                </td>
                <td style="white-space:nowrap;">
                    <button class="btn-table-action" onclick="startEditProduct('${safeId}')" title="Edit Product"><i class="fa-solid fa-pen"></i></button>
                    ${isCustom ? `<button class="btn-table-action danger" onclick="deleteCustomDrop('${safeId}')" title="Delete Drop"><i class="fa-solid fa-trash"></i></button>` : ''}
                </td>
            </tr>
        `;
                    }).join('');
                }

                    async function deleteCustomDrop(id) {
                        if (!confirm('Remove this dropped item from the storefront and Supabase?')) return;
                        const custom = JSON.parse(localStorage.getItem('blackstone_custom_products_v1') || '[]').filter(p => p.id !== id);
                        localStorage.setItem('blackstone_custom_products_v1', JSON.stringify(custom));

                        if (window.BlackStoneDB && window.BlackStoneDB.isConnected()) {
                            const res = await window.BlackStoneDB.deleteProduct(id);
                            if (res.ok) {
                                showAdminToast('Product removed from Supabase & storefront.', 'success');
                            } else {
                                showAdminToast(`Removed locally, Supabase delete failed: ${res.error}`, 'error');
                            }
                        } else {
                            showAdminToast('Removed locally (Supabase offline).', 'info');
                        }

                        if (typeof loadCustomProducts === 'function') loadCustomProducts();
                        loadAdminInventory();
                    }

                    async function syncLocalProductsToSupabase() {
                        if (!window.BlackStoneDB || !window.BlackStoneDB.isConnected()) {
                            showAdminToast('Supabase is not connected.', 'error');
                            return;
                        }
                        const all = typeof BLACKSTONE_PRODUCTS !== 'undefined'
                            ? BLACKSTONE_PRODUCTS
                            : JSON.parse(localStorage.getItem('blackstone_custom_products_v1') || '[]');
                        if (!all.length) {
                            showAdminToast('No local products found to sync.', 'info');
                            return;
                        }
                        const btn = document.getElementById('syncLocalProductsBtn');
                        const orig = btn ? btn.innerHTML : '';
                        if (btn) {
                            btn.disabled = true;
                            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i> Syncing...';
                        }
                        const res = await window.BlackStoneDB.upsertProductsBulk(all);
                        if (btn) {
                            btn.disabled = false;
                            btn.innerHTML = orig;
                        }
                        if (res.ok) {
                            showAdminToast(`Synced ${res.count} product(s) to Supabase!`, 'success');
                            await syncAllFromSupabase();
                        } else {
                            showAdminToast(`Bulk sync failed: ${res.error}`, 'error');
                        }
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
                        const item = prompt('Garment Title:', 'Rudra Tattva Oversize Tee') || 'Garment';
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
                        renderDropImagesGallery();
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
