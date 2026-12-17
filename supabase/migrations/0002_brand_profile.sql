-- Brand memory (per-user). Run after 0001_init.sql.
create table if not exists public.brand_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  business_name text,
  business_description text,
  tone_of_voice text,
  brand_colors text[] not null default '{}',
  typography text[] not null default '{}',
  logo_url text,
  design_style text,
  preferred_layouts text[] not null default '{}',
  image_style text,
  language_preferences text,
  approved_decisions text[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.brand_profiles enable row level security;

create policy "brand_profiles_select_own" on public.brand_profiles
  for select to authenticated using (auth.uid() = user_id);
create policy "brand_profiles_insert_own" on public.brand_profiles
  for insert to authenticated with check (auth.uid() = user_id);
create policy "brand_profiles_update_own" on public.brand_profiles
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "brand_profiles_delete_own" on public.brand_profiles
  for delete to authenticated using (auth.uid() = user_id);

drop trigger if exists trg_brand_profiles_updated_at on public.brand_profiles;
create trigger trg_brand_profiles_updated_at
before update on public.brand_profiles
for each row execute function public.set_updated_at();
