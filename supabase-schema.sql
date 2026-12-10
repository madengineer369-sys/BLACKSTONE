-- ============================================================================
-- BLACK STONE (Rudra Tattva Clothing) — SUPABASE DATABASE SCHEMA
-- Paste this into Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

-- 1. Dropped Products & Storefront Catalog
create table if not exists public.products (
    id text primary key,
    name text not null,
    category text not null,
    sub_category text default '',
    price numeric not null default 599,
    original_price numeric default 999,
    badge text default 'NEW DROP',
    gsm text default '280 GSM',
    fabric text default '',
    image text default 'assets/sig_tee.png',
    description text default '',
    sizes jsonb default '["S","M","L","XL"]'::jsonb,
    colors jsonb default '["white","sage"]'::jsonb,
    in_stock boolean default true,
    created_at timestamptz default now()
);

-- 2. Stored Customer / User Data
create table if not exists public.users (
    id text primary key,
    name text not null,
    phone text not null,
    email text default '',
    address text default '',
    mystery_level integer default 0,
    created_at timestamptz default now()
);

-- 3. Orders, Payment Check & Delivery Tracking
create table if not exists public.orders (
    order_id text primary key,
    customer_name text not null,
    phone text not null,
    items_summary text not null,
    total numeric not null default 0,
    payment_method text default 'Online / UPI',
    payment_status text default 'Paid',
    delivery_status text default 'Processing',
    codes jsonb default '[]'::jsonb,
    source text default 'Website',
    created_at timestamptz default now()
);

-- 4. 8-Digit Mystery Box Codes
create table if not exists public.mystery_codes (
    code text primary key,
    order_id text default '',
    rarity text default 'epic',
    used boolean default false,
    created_at timestamptz default now()
);

-- 5. 25-Level Mystery Box Vault Progress
create table if not exists public.mystery_progress (
    user_key text primary key,
    collected_tags integer default 0,
    redeemed_codes jsonb default '[]'::jsonb,
    unopened_boxes jsonb default '[]'::jsonb,
    opened_rewards jsonb default '[]'::jsonb,
    updated_at timestamptz default now()
);

-- Enable Row Level Security (RLS)
alter table public.products enable row level security;
alter table public.users enable row level security;
alter table public.orders enable row level security;
alter table public.mystery_codes enable row level security;
alter table public.mystery_progress enable row level security;

-- Public starter policies for static storefront + admin dashboard
-- (Tighten admin write policies with Supabase Auth before high-scale production)
create policy "Allow all on products" on public.products for all using (true) with check (true);
create policy "Allow all on users" on public.users for all using (true) with check (true);
create policy "Allow all on orders" on public.orders for all using (true) with check (true);
create policy "Allow all on mystery_codes" on public.mystery_codes for all using (true) with check (true);
create policy "Allow all on mystery_progress" on public.mystery_progress for all using (true) with check (true);
