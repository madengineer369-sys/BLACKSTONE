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
    images jsonb not null default '[]'::jsonb,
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

-- Least-privilege RLS Policies (safe to re-run)
-- Products: anyone can view storefront catalog; only authenticated admin can modify
drop policy if exists "Allow all on products" on public.products;
drop policy if exists "Public read products" on public.products;
drop policy if exists "Admin write products" on public.products;
drop policy if exists "Admin update products" on public.products;
drop policy if exists "Admin delete products" on public.products;
create policy "Public read products" on public.products for select using (true);
create policy "Admin write products" on public.products for insert to authenticated with check (true);
create policy "Admin update products" on public.products for update to authenticated using (true) with check (true);
create policy "Admin delete products" on public.products for delete to authenticated using (true);

-- Users: protect customer PII (phones, emails, addresses) from anonymous scraping
drop policy if exists "Allow all on users" on public.users;
drop policy if exists "Authenticated manage users" on public.users;
create policy "Authenticated manage users" on public.users for all to authenticated using (true) with check (true);

-- Orders: allow checkout insert; restrict reading/updating orders to authenticated admin/owner
drop policy if exists "Allow all on orders" on public.orders;
drop policy if exists "Public create order" on public.orders;
drop policy if exists "Authenticated read orders" on public.orders;
drop policy if exists "Authenticated update orders" on public.orders;
create policy "Public create order" on public.orders for insert with check (true);
create policy "Authenticated read orders" on public.orders for select to authenticated using (true);
create policy "Authenticated update orders" on public.orders for update to authenticated using (true) with check (true);

-- Mystery Codes & Progress
drop policy if exists "Allow all on mystery_codes" on public.mystery_codes;
drop policy if exists "Public read mystery_codes" on public.mystery_codes;
drop policy if exists "Authenticated manage mystery_codes" on public.mystery_codes;
drop policy if exists "Authenticated insert mystery_codes" on public.mystery_codes;
drop policy if exists "Authenticated update mystery_codes" on public.mystery_codes;
drop policy if exists "Authenticated delete mystery_codes" on public.mystery_codes;
create policy "Public read mystery_codes" on public.mystery_codes for select using (true);
create policy "Authenticated insert mystery_codes" on public.mystery_codes for insert to authenticated with check (true);
create policy "Authenticated update mystery_codes" on public.mystery_codes for update to authenticated using (true) with check (true);
create policy "Authenticated delete mystery_codes" on public.mystery_codes for delete to authenticated using (true);

drop policy if exists "Allow all on mystery_progress" on public.mystery_progress;
drop policy if exists "Authenticated manage mystery_progress" on public.mystery_progress;
create policy "Authenticated manage mystery_progress" on public.mystery_progress for all to authenticated using (true) with check (true);

-- Safe RPC for anonymous/customer Mystery Box code redemption (avoids broad public UPDATE policy)
create or replace function public.redeem_mystery_code(p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
    v_updated integer;
begin
    if p_code is null or p_code !~ '^\d{8}$' then
        return false;
    end if;
    update public.mystery_codes
    set used = true
    where code = p_code and used = false;
    get diagnostics v_updated = row_count;
    return v_updated > 0;
end;
$$;
revoke execute on function public.redeem_mystery_code(text) from public;
grant execute on function public.redeem_mystery_code(text) to anon, authenticated;

-- Explicit least-privilege Data API grants (needed when auto-expose is disabled)
grant usage on schema public to anon, authenticated;
grant select on table public.products to anon, authenticated;
grant insert, update, delete on table public.products to authenticated;
grant select, insert, update, delete on table public.users to authenticated;
grant insert on table public.orders to anon;
grant select, insert, update, delete on table public.orders to authenticated;
grant select on table public.mystery_codes to anon, authenticated;
grant insert, update, delete on table public.mystery_codes to authenticated;
grant select, insert, update, delete on table public.mystery_progress to authenticated;
grant insert on table public.security_audit_logs to anon;
grant select, insert on table public.security_audit_logs to authenticated;
grant usage, select on sequence public.security_audit_logs_id_seq to anon, authenticated;

-- 6. Security Audit Logs (Admin actions, auth failures, payment events)
create table if not exists public.security_audit_logs (
    id bigserial primary key,
    event_type text not null,
    actor text default 'system',
    details jsonb default '{}'::jsonb,
    created_at timestamptz default now()
);
alter table public.security_audit_logs enable row level security;
drop policy if exists "Authenticated read audit logs" on public.security_audit_logs;
drop policy if exists "Insert audit logs" on public.security_audit_logs;
create policy "Authenticated read audit logs" on public.security_audit_logs for select to authenticated using (true);
create policy "Insert audit logs" on public.security_audit_logs for insert with check (true);

-- Performance Indexes
create index if not exists idx_products_category on public.products (category);
create index if not exists idx_users_phone on public.users (phone);
create index if not exists idx_orders_payment on public.orders (payment_status, delivery_status);

-- Initial ₹599 Catalog Seed (Safe to re-run)
insert into public.products (id, name, category, sub_category, price, original_price, badge, gsm, fabric, image, description, sizes, colors)
values
('bs-tee-lizard', 'Black Lizard Aqua Edition 280GSM Oversize Tee', 'tshirt', 'oversize', 599, 999, 'Flagship 3D Drop', '280 GSM', '100% Combed Japanese Organic Ring-Spun Cotton', 'frames/ezgif-frame-210.jpg', 'The iconic Black Lizard flagship drop with Mystery Box activation.', '["S","M","L","XL","XXL"]', '["white","sage"]'),
('bs-tshirt-polo', 'Black Stone Pique Knit Polo Tee', 'tshirt', 'polo', 599, 999, 'Polo Drop', '260 GSM', '100% Combed Pique Cotton', 'assets/sig_tee.png', 'Structured collar polo T-shirt in crisp heavyweight pique cotton.', '["S","M","L","XL","XXL"]', '["white","sage"]'),
('bs-tshirt-knit', 'Artisan Waffle Knit Textured Tee', 'tshirt', 'knit', 599, 999, 'Knit Series', '280 GSM', '100% Combed Cotton Knit', 'assets/tee_obsidian.png', 'Luxury textured knit T-shirt offering architectural drape.', '["S","M","L","XL","XXL"]', '["white","sage"]'),
('bs-tshirt-acidwash', 'Vintage Mineral Acidwash Oversize Tee', 'tshirt', 'acidwash', 599, 999, 'Acidwash', '270 GSM', '100% Heavyweight Enzyme-Washed Cotton', 'assets/footer-model-2.jpg', 'Distinctive mineral acidwash finish with dropped shoulders.', '["S","M","L","XL","XXL"]', '["white","sage"]'),
('bs-lower-01', 'Black Stone Heavyweight Cargo Lower', 'lower', '', 599, 999, 'Utility Lower', '320 GSM', '100% Heavyweight Cotton Fleece', 'assets/footer-model-2.jpg', 'Relaxed streetwear lower with articulated knee paneling.', '["S","M","L","XL","XXL"]', '["white","sage"]'),
('bs-winter-01', 'Obsidian Crest 420GSM Winter Hoodie', 'winter', '', 599, 999, 'Winter Drop', '420 GSM', '100% Combed Winter Fleece', 'assets/footer-model-1.jpg', 'Ultra-dense winter hoodie with double-lined hood.', '["S","M","L","XL","XXL"]', '["white","sage"]'),
('bs-jeans-01', 'Raw Selvedge Baggy Street Jeans', 'jeans', '', 599, 999, 'Denim Drop', '14 OZ', '100% Rigid Cotton Denim', 'assets/footer-model-3.jpg', 'Wide-leg baggy streetwear denim with contrast stitching.', '["28","30","32","34","36"]', '["white","sage"]'),
('bs-shirt-01', 'Boxy Cuban Collar Overshirt', 'shirt', '', 599, 999, 'Tailored Shirt', '250 GSM', '100% Combed Twill Cotton', 'assets/sig_tee.jpg', 'Crisp boxy-fit streetwear shirt with concealed placket.', '["S","M","L","XL","XXL"]', '["white","sage"]')
on conflict (id) do nothing;

-- Reload PostgREST schema cache immediately
notify pgrst, 'reload schema';

-- 7. Supabase Storage Bucket for Product Images (5 MB limit, image MIME types only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'product-images',
    'product-images',
    true,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read product images" on storage.objects;
drop policy if exists "Authenticated upload product images" on storage.objects;
drop policy if exists "Authenticated update product images" on storage.objects;
drop policy if exists "Authenticated delete product images" on storage.objects;

create policy "Public read product images"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'product-images');

create policy "Authenticated upload product images"
on storage.objects for insert
to authenticated
with check (bucket_id = 'product-images');

create policy "Authenticated update product images"
on storage.objects for update
to authenticated
using (bucket_id = 'product-images')
with check (bucket_id = 'product-images');

create policy "Authenticated delete product images"
on storage.objects for delete
to authenticated
using (bucket_id = 'product-images');
