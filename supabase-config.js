/**
 * ============================================================================
 * BLACK STONE — SUPABASE BACKEND CONNECTION LAYER (supabase-config.js)
 * ============================================================================
 * Step 1: Create a project at https://supabase.com
 * Step 2: Run supabase-schema.sql inside Supabase -> SQL Editor
 * Step 3: Paste your Project URL & Anon Public Key below (or in Admin Dashboard)
 */

const BS_SUPABASE_CFG_KEY = 'blackstone_supabase_cfg_v1';

// Default configuration — replace with your own Supabase Project URL & Anon Key
const DEFAULT_SUPABASE_URL = 'https://atrhhylahhdcagkyldat.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_tUsU4P3ZkL4QkeaIhDrFxw_ixQt8cNs';

function normalizeSupabaseUrl(raw) {
    return (raw || '').trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
}

function getSupabaseCredentials() {
    let saved = {};
    try {
        saved = JSON.parse(localStorage.getItem(BS_SUPABASE_CFG_KEY) || '{}');
    } catch (e) {
        saved = {};
    }
    return {
        url: normalizeSupabaseUrl(saved.url || DEFAULT_SUPABASE_URL || ''),
        anonKey: (saved.anonKey || DEFAULT_SUPABASE_ANON_KEY || '').trim()
    };
}

function saveSupabaseCredentials(url, anonKey) {
    localStorage.setItem(BS_SUPABASE_CFG_KEY, JSON.stringify({
        url: normalizeSupabaseUrl(url),
        anonKey: (anonKey || '').trim()
    }));
    initSupabaseClient();
}

let supabaseClient = null;

function initSupabaseClient() {
    const { url, anonKey } = getSupabaseCredentials();
    if (url && anonKey && window.supabase && typeof window.supabase.createClient === 'function') {
        try {
            supabaseClient = window.supabase.createClient(url, anonKey);
            return supabaseClient;
        } catch (e) {
            console.warn('Supabase client init failed:', e);
            supabaseClient = null;
        }
    } else {
        supabaseClient = null;
    }
    return null;
}

initSupabaseClient();

window.BlackStoneDB = {
    getCredentials: getSupabaseCredentials,
    saveCredentials: saveSupabaseCredentials,
    getClient: () => supabaseClient || initSupabaseClient(),
    isConnected: () => Boolean(supabaseClient || initSupabaseClient()),

    async testConnection() {
        const client = this.getClient();
        if (!client) return { ok: false, message: 'Missing Supabase Project URL or Anon Key.' };
        const { error } = await client.from('products').select('id').limit(1);
        if (error) return { ok: false, message: error.message };
        return { ok: true, message: 'Connected to Supabase PostgreSQL successfully!' };
    },

    // ---- PRODUCTS ----
    async fetchProducts() {
        const client = this.getClient();
        if (!client) return null;
        const { data, error } = await client.from('products').select('*').order('created_at', { ascending: false });
        if (error) { console.warn('Supabase fetchProducts:', error.message); return null; }
        return (data || []).map(row => {
            const rawImages = Array.isArray(row.images) ? row.images.filter(Boolean) : [];
            const cover = row.image || rawImages[0] || 'assets/sig_tee.png';
            const images = rawImages.length ? rawImages.slice(0, 5) : [cover];
            return {
                id: row.id,
                name: row.name,
                category: row.category,
                subCategory: row.sub_category || '',
                price: Number(row.price) || 599,
                originalPrice: Number(row.original_price) || 999,
                badge: row.badge || 'NEW DROP',
                gsm: row.gsm || '280 GSM',
                quality: row.gsm || '280 GSM',
                fabric: row.fabric || '',
                hasSizeChart: true,
                image: cover,
                images,
                description: row.description || '',
                sizes: Array.isArray(row.sizes) ? row.sizes : ['S', 'M', 'L', 'XL'],
                colors: Array.isArray(row.colors) ? row.colors : ['white', 'sage'],
                inStock: row.in_stock !== false,
                isCustom: true
            };
        });
    },

    async upsertProduct(p) {
        const client = this.getClient();
        if (!client) return { ok: false, error: 'Supabase client not connected.' };
        const images = (Array.isArray(p.images) ? p.images.filter(Boolean) : []).slice(0, 5);
        const cover = p.image || images[0] || 'assets/sig_tee.png';
        const finalImages = images.length ? images : [cover];
        const { error } = await client.from('products').upsert({
            id: p.id,
            name: p.name,
            category: p.category,
            sub_category: p.subCategory || '',
            price: Number(p.price) || 599,
            original_price: Number(p.originalPrice) || 999,
            badge: p.badge || 'NEW DROP',
            gsm: p.gsm || '280 GSM',
            fabric: p.fabric || '',
            image: finalImages[0],
            images: finalImages,
            description: p.description || '',
            sizes: Array.isArray(p.sizes) && p.sizes.length ? p.sizes : ['S', 'M', 'L', 'XL'],
            colors: Array.isArray(p.colors) && p.colors.length ? p.colors : ['white', 'sage'],
            in_stock: p.inStock !== false
        });
        if (error) {
            console.warn('Supabase upsertProduct:', error.message);
            return { ok: false, error: error.message };
        }
        return { ok: true, error: null };
    },

    async upsertProductsBulk(products) {
        const client = this.getClient();
        if (!client) return { ok: false, count: 0, error: 'Supabase client not connected.' };
        const rows = (products || []).map(p => {
            const images = (Array.isArray(p.images) ? p.images.filter(Boolean) : []).slice(0, 5);
            const cover = p.image || images[0] || 'assets/sig_tee.png';
            const finalImages = images.length ? images : [cover];
            return {
                id: p.id,
                name: p.name,
                category: p.category || 'tshirt',
                sub_category: p.subCategory || '',
                price: Number(p.price) || 599,
                original_price: Number(p.originalPrice) || 999,
                badge: p.badge || 'NEW DROP',
                gsm: p.gsm || p.quality || '280 GSM',
                fabric: p.fabric || '',
                image: finalImages[0],
                images: finalImages,
                description: p.description || '',
                sizes: Array.isArray(p.sizes) && p.sizes.length ? p.sizes : ['S', 'M', 'L', 'XL'],
                colors: Array.isArray(p.colors) && p.colors.length ? p.colors : ['white', 'sage'],
                in_stock: p.inStock !== false
            };
        });
        if (!rows.length) return { ok: true, count: 0, error: null };
        const { error } = await client.from('products').upsert(rows, { onConflict: 'id' });
        if (error) {
            console.warn('Supabase upsertProductsBulk:', error.message);
            return { ok: false, count: 0, error: error.message };
        }
        return { ok: true, count: rows.length, error: null };
    },

    async uploadProductImage(file, productId = 'drop', idx = 0) {
        const client = this.getClient();
        if (!client) return { ok: false, url: null, error: 'Supabase client not connected.' };
        const extMap = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
        const ext = extMap[file.type] || 'jpg';
        const safeId = String(productId || 'drop').replace(/[^a-zA-Z0-9_-]/g, '-');
        const path = `${safeId}-${Date.now()}-${idx}.${ext}`;
        const { error } = await client.storage
            .from('product-images')
            .upload(path, file, { contentType: file.type, upsert: true });
        if (error) {
            console.warn('Supabase uploadProductImage:', error.message);
            return { ok: false, url: null, error: error.message };
        }
        const { data } = client.storage.from('product-images').getPublicUrl(path);
        return { ok: true, url: data?.publicUrl || null, error: null };
    },

    async uploadProductImages(files, productId = 'drop') {
        const list = Array.from(files || []).slice(0, 5);
        const urls = [];
        const errors = [];
        for (let i = 0; i < list.length; i++) {
            const res = await this.uploadProductImage(list[i], productId, i);
            if (res.ok && res.url) {
                urls.push(res.url);
            } else {
                errors.push(`${list[i].name}: ${res.error || 'upload failed'}`);
            }
        }
        return { ok: errors.length === 0, urls, errors };
    },

    async deleteProduct(id) {
        const client = this.getClient();
        if (!client) return { ok: false, error: 'Supabase client not connected.' };
        const { error } = await client.from('products').delete().eq('id', id);
        if (error) {
            console.warn('Supabase deleteProduct:', error.message);
            return { ok: false, error: error.message };
        }
        return { ok: true, error: null };
    },

    // ---- USERS ----
    async fetchUsers() {
        const client = this.getClient();
        if (!client) return null;
        const { data, error } = await client.from('users').select('*').order('created_at', { ascending: false });
        if (error) { console.warn('Supabase fetchUsers:', error.message); return null; }
        return (data || []).map(u => ({
            id: u.id,
            name: u.name,
            phone: u.phone,
            email: u.email || '—',
            address: u.address || '—',
            level: Number(u.mystery_level) || 0
        }));
    },

    async upsertUser(u) {
        const client = this.getClient();
        if (!client) return false;
        const { error } = await client.from('users').upsert({
            id: u.id,
            name: u.name,
            phone: u.phone,
            email: u.email || '',
            address: u.address || '',
            mystery_level: Number(u.level) || 0
        });
        if (error) console.warn('Supabase upsertUser:', error.message);
        return !error;
    },

    async deleteUser(id) {
        const client = this.getClient();
        if (!client) return false;
        const { error } = await client.from('users').delete().eq('id', id);
        if (error) console.warn('Supabase deleteUser:', error.message);
        return !error;
    },

    // ---- ORDERS (PAYMENT & DELIVERY) ----
    async fetchOrders() {
        const client = this.getClient();
        if (!client) return null;
        const { data, error } = await client.from('orders').select('*').order('created_at', { ascending: false });
        if (error) { console.warn('Supabase fetchOrders:', error.message); return null; }
        return (data || []).map(o => ({
            orderId: o.order_id,
            customerName: o.customer_name,
            phone: o.phone,
            itemsSummary: o.items_summary,
            total: Number(o.total) || 0,
            paymentMethod: o.payment_method || 'Online / UPI',
            paymentStatus: o.payment_status || 'Paid',
            deliveryStatus: o.delivery_status || 'Processing',
            codes: Array.isArray(o.codes) ? o.codes : [],
            source: o.source || 'Website',
            timestamp: o.created_at ? new Date(o.created_at).getTime() : Date.now()
        }));
    },

    async createOrder(o) {
        const client = this.getClient();
        if (!client) return false;
        const { error } = await client.from('orders').insert({
            order_id: o.orderId,
            customer_name: o.customerName,
            phone: o.phone,
            items_summary: o.itemsSummary,
            total: Number(o.total) || 0,
            payment_method: o.paymentMethod || 'Online / UPI',
            payment_status: o.paymentStatus || 'Pending',
            delivery_status: o.deliveryStatus || 'Processing',
            codes: o.codes || [],
            source: o.source || 'Website'
        });
        if (error) console.warn('Supabase createOrder:', error.message);
        return !error;
    },

    async upsertOrder(o) {
        const client = this.getClient();
        if (!client) return false;
        const { error } = await client.from('orders').upsert({
            order_id: o.orderId,
            customer_name: o.customerName,
            phone: o.phone,
            items_summary: o.itemsSummary,
            total: Number(o.total) || 0,
            payment_method: o.paymentMethod || 'Online / UPI',
            payment_status: o.paymentStatus || 'Paid',
            delivery_status: o.deliveryStatus || 'Processing',
            codes: o.codes || [],
            source: o.source || 'Website'
        });
        if (error) console.warn('Supabase upsertOrder:', error.message);
        return !error;
    },

    async updateOrderField(orderId, field, value) {
        const client = this.getClient();
        if (!client) return false;
        const col = field === 'paymentStatus' ? 'payment_status' : (field === 'deliveryStatus' ? 'delivery_status' : field);
        const { error } = await client.from('orders').update({ [col]: value }).eq('order_id', orderId);
        if (error) console.warn('Supabase updateOrderField:', error.message);
        return !error;
    },

    // ---- MYSTERY CODES ----
    async fetchMysteryCodes() {
        const client = this.getClient();
        if (!client) return null;
        const { data, error } = await client.from('mystery_codes').select('*').order('created_at', { ascending: false });
        if (error) { console.warn('Supabase fetchMysteryCodes:', error.message); return null; }
        return (data || []).map(c => ({
            code: c.code,
            orderId: c.order_id,
            rarity: c.rarity || 'epic',
            used: Boolean(c.used),
            timestamp: c.created_at ? new Date(c.created_at).getTime() : Date.now()
        }));
    },

    async upsertMysteryCode(c) {
        const client = this.getClient();
        if (!client) return false;
        const { error } = await client.from('mystery_codes').upsert({
            code: c.code,
            order_id: c.orderId || '',
            rarity: c.rarity || 'epic',
            used: Boolean(c.used)
        });
        if (error) console.warn('Supabase upsertMysteryCode:', error.message);
        return !error;
    },

    async markMysteryCodeUsed(code) {
        const client = this.getClient();
        if (!client) return false;
        const { data, error } = await client.rpc('redeem_mystery_code', { p_code: String(code || '').trim() });
        if (error) {
            console.warn('Supabase markMysteryCodeUsed:', error.message);
            return false;
        }
        return Boolean(data);
    },

    // ---- ADMIN AUTH ----
    async getSession() {
        const client = this.getClient();
        if (!client) return null;
        const { data } = await client.auth.getSession();
        return data?.session || null;
    },

    async signIn(email, password) {
        const client = this.getClient();
        if (!client) return { ok: false, message: 'Supabase client not initialized.' };
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) return { ok: false, message: error.message };
        return { ok: true, session: data.session };
    },

    async signOut() {
        const client = this.getClient();
        if (!client) return;
        await client.auth.signOut();
    }
};
