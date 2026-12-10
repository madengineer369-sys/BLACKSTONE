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

function getSupabaseCredentials() {
    let saved = {};
    try {
        saved = JSON.parse(localStorage.getItem(BS_SUPABASE_CFG_KEY) || '{}');
    } catch (e) {
        saved = {};
    }
    return {
        url: (saved.url || DEFAULT_SUPABASE_URL || '').trim(),
        anonKey: (saved.anonKey || DEFAULT_SUPABASE_ANON_KEY || '').trim()
    };
}

function saveSupabaseCredentials(url, anonKey) {
    localStorage.setItem(BS_SUPABASE_CFG_KEY, JSON.stringify({
        url: (url || '').trim(),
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
        return (data || []).map(row => ({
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
            image: row.image || 'assets/sig_tee.png',
            description: row.description || '',
            sizes: Array.isArray(row.sizes) ? row.sizes : ['S', 'M', 'L', 'XL'],
            colors: Array.isArray(row.colors) ? row.colors : ['white', 'sage'],
            isCustom: true
        }));
    },

    async upsertProduct(p) {
        const client = this.getClient();
        if (!client) return false;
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
            image: p.image || 'assets/sig_tee.png',
            description: p.description || '',
            sizes: p.sizes || ['S', 'M', 'L', 'XL'],
            colors: p.colors || ['white', 'sage'],
            in_stock: p.inStock !== false
        });
        if (error) console.warn('Supabase upsertProduct:', error.message);
        return !error;
    },

    async deleteProduct(id) {
        const client = this.getClient();
        if (!client) return false;
        const { error } = await client.from('products').delete().eq('id', id);
        if (error) console.warn('Supabase deleteProduct:', error.message);
        return !error;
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
        const { error } = await client.from('mystery_codes').update({ used: true }).eq('code', code);
        if (error) console.warn('Supabase markMysteryCodeUsed:', error.message);
        return !error;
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
