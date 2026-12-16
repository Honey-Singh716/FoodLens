-- FoodLens catalog + personal schema (Supabase Postgres)
-- Apply via Supabase SQL editor or `psql "$DATABASE_URL" -f schema.sql`.

create extension if not exists "pgcrypto";
create extension if not exists pg_trgm;

-- ============ Public product catalog ============

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  barcode text not null unique,
  name text,
  brand text,
  quantity text,
  image_url text,
  categories jsonb not null default '[]',
  ingredients_text text,
  allergens jsonb not null default '[]',
  traces jsonb not null default '[]',
  additives jsonb not null default '[]',
  nutrition jsonb,
  packaging jsonb not null default '[]',
  countries jsonb not null default '[]',
  manufacturer text,
  payload jsonb not null,
  source text not null default 'openfoodfacts',
  source_url text,
  retrieved_at timestamptz not null default now(),
  last_modified timestamptz,
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_name_trgm on products using gin (name gin_trgm_ops);
create index if not exists products_brand_idx on products (brand);

create table if not exists product_revisions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  payload jsonb not null,
  source text not null,
  created_at timestamptz not null default now()
);

create table if not exists ingredients (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  aliases jsonb not null default '[]'
);

create table if not exists ingredient_explanations (
  ingredient_id uuid primary key references ingredients(id) on delete cascade,
  purpose_en text,
  purpose_hi text,
  category text,
  source text,
  updated_at timestamptz not null default now()
);

create table if not exists product_ingredients (
  product_id uuid not null references products(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id) on delete cascade,
  primary key (product_id, ingredient_id)
);

create table if not exists product_submissions (
  id uuid primary key default gen_random_uuid(),
  barcode text not null,
  payload jsonb not null,
  contributor_id uuid,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

-- ============ Personal user data (used once auth lands) ============

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  language text not null default 'en',
  theme text not null default 'system',
  created_at timestamptz not null default now()
);

create table if not exists scan_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  barcode text not null,
  scanned_at timestamptz not null default now()
);

create table if not exists saved_products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid references products(id) on delete cascade,
  barcode text,
  saved_at timestamptz not null default now(),
  unique (user_id, barcode)
);

create table if not exists pantry_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  barcode text not null,
  quantity numeric not null default 1,
  purchase_date date,
  expiry_date date,
  reminder_enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferences jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

-- ============ Row Level Security ============
-- Catalog tables are public-read; writes happen only via the backend service role.
alter table products enable row level security;
alter table product_revisions enable row level security;
alter table ingredients enable row level security;
alter table ingredient_explanations enable row level security;
alter table product_ingredients enable row level security;
alter table product_submissions enable row level security;
alter table profiles enable row level security;
alter table scan_history enable row level security;
alter table saved_products enable row level security;
alter table pantry_items enable row level security;
alter table user_preferences enable row level security;

create policy "public read catalog" on products for select using (true);
create policy "public read revisions" on product_revisions for select using (true);
create policy "public read ingredients" on ingredients for select using (true);
create policy "public read explanations" on ingredient_explanations for select using (true);

create policy "own profile" on profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "own history" on scan_history for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own saved" on saved_products for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own pantry" on pantry_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own prefs" on user_preferences for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
