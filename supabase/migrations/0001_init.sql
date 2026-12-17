-- ===========================================================================
-- FORMA — initial database schema
-- Run this file once in the Supabase SQL editor (or via the Supabase CLI).
-- It is idempotent: re-running replaces policies/functions and preserves data.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Plans (server-side enforcement source of truth)
-- ---------------------------------------------------------------------------
create table if not exists public.plans (
  code text primary key check (code in ('free', 'pro', 'business')),
  name_ar text not null,
  name_en text not null,
  price_sar numeric(10, 2) not null default 0 check (price_sar >= 0),
  monthly_credits integer not null check (monthly_credits > 0),
  max_projects integer not null check (max_projects > 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.plans (code, name_ar, name_en, price_sar, monthly_credits, max_projects, sort_order)
values
  ('free', 'مجاني', 'Free', 0, 999999, 999999, 0),
  ('pro', 'مجاني', 'Pro', 0, 999999, 999999, 1),
  ('business', 'مجاني', 'Business', 0, 999999, 999999, 2)
on conflict (code) do update
set
  name_ar = excluded.name_ar,
  name_en = excluded.name_en,
  price_sar = excluded.price_sar,
  monthly_credits = excluded.monthly_credits,
  max_projects = excluded.max_projects,
  sort_order = excluded.sort_order;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (full_name is null or char_length(full_name) <= 120),
  email text not null,
  plan text not null default 'free' references public.plans (code) on update cascade,
  credits_balance integer not null default 0 check (credits_balance >= 0),
  credits_period_start timestamptz not null default now(),
  credits_period_end timestamptz not null default (now() + interval '1 month'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Projects
-- ---------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text check (description is null or char_length(description) <= 2000),
  status text not null default 'draft'
    check (status in ('draft', 'generating', 'published', 'error')),
  slug text unique
    check (slug is null or slug ~ '^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$'),
  is_generating boolean not null default false,
  generation_started_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_user_updated_idx
  on public.projects (user_id, updated_at desc);

-- ---------------------------------------------------------------------------
-- Project files
-- ---------------------------------------------------------------------------
create table if not exists public.project_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  file_path text not null check (
    char_length(file_path) between 1 and 120
    and file_path !~ '(^|/)\.\.(/|$)'
    and file_path !~ '^/'
    and file_path !~ '\\'
    and file_path ~ '^[A-Za-z0-9._/-]+$'
  ),
  file_content text not null check (octet_length(file_content) <= 524288),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_files_project_path_key unique (project_id, file_path)
);

create index if not exists project_files_project_idx
  on public.project_files (project_id);

-- ---------------------------------------------------------------------------
-- Versions
-- ---------------------------------------------------------------------------
create table if not exists public.project_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  version_number integer not null check (version_number > 0),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  label text,
  summary text,
  created_at timestamptz not null default now(),
  constraint project_versions_project_number_key unique (project_id, version_number),
  constraint project_versions_snapshot_size check (pg_column_size(snapshot) <= 10485760)
);

create index if not exists project_versions_project_idx
  on public.project_versions (project_id, version_number desc);

-- ---------------------------------------------------------------------------
-- Conversations and messages
-- ---------------------------------------------------------------------------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null unique references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists conversations_user_idx
  on public.conversations (user_id);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null check (char_length(content) between 1 and 20000),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists messages_conversation_idx
  on public.messages (conversation_id, created_at asc);

-- ---------------------------------------------------------------------------
-- Usage transactions
-- ---------------------------------------------------------------------------
create table if not exists public.usage_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  amount integer not null check (amount <> 0),
  transaction_type text not null
    check (transaction_type in ('grant', 'spend', 'refund', 'reset', 'adjustment')),
  description text not null check (char_length(description) between 1 and 240),
  balance_after integer not null check (balance_after >= 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists usage_user_created_idx
  on public.usage_transactions (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Publications (built-in static hosting)
-- ---------------------------------------------------------------------------
create table if not exists public.project_publications (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null unique references public.projects (id) on delete cascade,
  version_id uuid not null references public.project_versions (id) on delete cascade,
  slug text not null unique
    check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$'),
  status text not null default 'published'
    check (status in ('published', 'unpublished')),
  provider text not null default 'forma',
  url text not null,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Rate limits (server-only, accessed through a security-definer function)
-- ---------------------------------------------------------------------------
create table if not exists public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  count integer not null default 0
);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

drop trigger if exists project_files_set_updated_at on public.project_files;
create trigger project_files_set_updated_at
  before update on public.project_files
  for each row execute function public.set_updated_at();

drop trigger if exists publications_set_updated_at on public.project_publications;
create trigger publications_set_updated_at
  before update on public.project_publications
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- New auth user → profile
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_credits integer;
begin
  select monthly_credits into v_credits from public.plans where code = 'free';
  if v_credits is null then
    v_credits := 60;
  end if;

  insert into public.profiles (
    id, email, full_name, plan, credits_balance, credits_period_start, credits_period_end
  )
  values (
    new.id,
    coalesce(new.email, ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    'free',
    v_credits,
    now(),
    now() + interval '1 month'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Project limit enforcement (serialized per user)
-- ---------------------------------------------------------------------------
create or replace function public.enforce_project_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_plan text;
  v_max integer;
  v_count integer;
begin
  select plan into v_plan from public.profiles where id = new.user_id;
  select max_projects into v_max from public.plans where code = coalesce(v_plan, 'free');
  if v_max is null then
    v_max := 1;
  end if;

  -- Serialize project creation per user so concurrent requests cannot exceed
  -- the plan limit.
  perform pg_advisory_xact_lock(hashtext('forma:projects:' || new.user_id::text));

  select count(*) into v_count from public.projects where user_id = new.user_id;
  if v_count >= v_max then
    raise exception 'PROJECT_LIMIT_REACHED';
  end if;

  return new;
end;
$$;

drop trigger if exists projects_enforce_limit on public.projects;
create trigger projects_enforce_limit
  before insert on public.projects
  for each row execute function public.enforce_project_limit();

-- ---------------------------------------------------------------------------
-- Every project gets one conversation
-- ---------------------------------------------------------------------------
create or replace function public.create_project_conversation()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.conversations (project_id, user_id)
  values (new.id, new.user_id)
  on conflict (project_id) do nothing;
  return new;
end;
$$;

drop trigger if exists projects_create_conversation on public.projects;
create trigger projects_create_conversation
  after insert on public.projects
  for each row execute function public.create_project_conversation();

-- ---------------------------------------------------------------------------
-- Monthly credit renewal
-- ---------------------------------------------------------------------------
create or replace function public.ensure_credit_period()
returns public.profiles
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_credits integer;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  select * into v_profile from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'PROFILE_NOT_FOUND';
  end if;

  if v_profile.credits_period_end > now() then
    return v_profile;
  end if;

  select monthly_credits into v_credits from public.plans where code = v_profile.plan;
  if v_credits is null then
    v_credits := 60;
  end if;

  update public.profiles
  set credits_balance = v_credits,
      credits_period_start = now(),
      credits_period_end = now() + interval '1 month',
      updated_at = now()
  where id = v_uid
  returning * into v_profile;

  insert into public.usage_transactions (
    user_id, project_id, amount, transaction_type, description, balance_after, metadata
  )
  values (
    v_uid, null, v_credits, 'reset', 'Monthly credit renewal', v_credits,
    jsonb_build_object('period_start', v_profile.credits_period_start)
  );

  return v_profile;
end;
$$;

-- ---------------------------------------------------------------------------
-- Atomic credit spend
-- ---------------------------------------------------------------------------
create or replace function public.spend_credits(
  p_project_id uuid,
  p_amount integer,
  p_type text,
  p_description text,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_balance integer;
  v_transaction_id uuid;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000 then
    raise exception 'INVALID_AMOUNT';
  end if;
  if p_type not in ('spend') then
    raise exception 'INVALID_TRANSACTION_TYPE';
  end if;
  if p_description is null or char_length(p_description) = 0 then
    raise exception 'INVALID_DESCRIPTION';
  end if;
  if p_project_id is not null and not exists (
    select 1 from public.projects where id = p_project_id and user_id = v_uid
  ) then
    raise exception 'PROJECT_NOT_FOUND';
  end if;

  -- Renew the period if needed, then lock the profile row for the spend.
  perform public.ensure_credit_period();

  select credits_balance into v_balance
  from public.profiles
  where id = v_uid
  for update;

  if v_balance is null then
    raise exception 'PROFILE_NOT_FOUND';
  end if;
  if v_balance < p_amount then
    raise exception 'INSUFFICIENT_CREDITS';
  end if;

  update public.profiles
  set credits_balance = credits_balance - p_amount,
      updated_at = now()
  where id = v_uid
  returning credits_balance into v_balance;

  insert into public.usage_transactions (
    user_id, project_id, amount, transaction_type, description, balance_after, metadata
  )
  values (
    v_uid, p_project_id, -p_amount, 'spend', left(p_description, 240), v_balance,
    coalesce(p_metadata, '{}'::jsonb)
  )
  returning id into v_transaction_id;

  return jsonb_build_object('balance', v_balance, 'transaction_id', v_transaction_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileged credit adjustment (service role only; used for refunds)
-- ---------------------------------------------------------------------------
create or replace function public.admin_grant_credits(
  p_user_id uuid,
  p_amount integer,
  p_type text,
  p_description text,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_balance integer;
  v_transaction_id uuid;
begin
  if p_amount is null or p_amount = 0 or abs(p_amount) > 100000 then
    raise exception 'INVALID_AMOUNT';
  end if;
  if p_type not in ('grant', 'refund', 'adjustment') then
    raise exception 'INVALID_TRANSACTION_TYPE';
  end if;

  update public.profiles
  set credits_balance = greatest(0, credits_balance + p_amount),
      updated_at = now()
  where id = p_user_id
  returning credits_balance into v_balance;

  if v_balance is null then
    raise exception 'PROFILE_NOT_FOUND';
  end if;

  insert into public.usage_transactions (
    user_id, project_id, amount, transaction_type, description, balance_after, metadata
  )
  values (
    p_user_id, null, p_amount, p_type, left(p_description, 240), v_balance,
    coalesce(p_metadata, '{}'::jsonb)
  )
  returning id into v_transaction_id;

  return jsonb_build_object('balance', v_balance, 'transaction_id', v_transaction_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Commit files + snapshot version atomically
-- ---------------------------------------------------------------------------
create or replace function public.commit_project_files(
  p_project_id uuid,
  p_upserts jsonb,
  p_deletes text[],
  p_label text,
  p_summary text,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_version integer;
  v_snapshot jsonb;
  v_files jsonb;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED';
  end if;
  if not exists (
    select 1 from public.projects where id = p_project_id and user_id = v_uid
  ) then
    raise exception 'PROJECT_NOT_FOUND';
  end if;
  if p_upserts is null or jsonb_typeof(p_upserts) <> 'array' then
    raise exception 'INVALID_FILES';
  end if;

  if p_deletes is not null and array_length(p_deletes, 1) is not null then
    delete from public.project_files
    where project_id = p_project_id
      and file_path = any (p_deletes);
  end if;

  insert into public.project_files (project_id, file_path, file_content, updated_at)
  select p_project_id, item.file_path, item.file_content, now()
  from jsonb_to_recordset(p_upserts) as item(file_path text, file_content text)
  on conflict (project_id, file_path)
  do update set file_content = excluded.file_content, updated_at = now();

  select coalesce(max(version_number), 0) + 1 into v_version
  from public.project_versions
  where project_id = p_project_id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object('path', file_path, 'content', file_content)
      order by file_path
    ),
    '[]'::jsonb
  )
  into v_files
  from public.project_files
  where project_id = p_project_id;

  v_snapshot := jsonb_build_object(
    'files', v_files,
    'label', p_label,
    'summary', p_summary,
    'metadata', coalesce(p_metadata, '{}'::jsonb),
    'createdAt', now()
  );

  insert into public.project_versions (project_id, version_number, snapshot, label, summary)
  values (p_project_id, v_version, v_snapshot, p_label, p_summary);

  update public.projects set updated_at = now() where id = p_project_id;

  return jsonb_build_object('version_number', v_version, 'file_count', jsonb_array_length(v_files));
end;
$$;

-- ---------------------------------------------------------------------------
-- Duplicate a project (enforces plan limit through the insert trigger)
-- ---------------------------------------------------------------------------
create or replace function public.duplicate_project(
  p_project_id uuid,
  p_name text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_source public.projects;
  v_new_id uuid;
  v_files jsonb;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  select * into v_source
  from public.projects
  where id = p_project_id and user_id = v_uid;
  if not found then
    raise exception 'PROJECT_NOT_FOUND';
  end if;

  insert into public.projects (user_id, name, description, status)
  values (
    v_uid,
    left(coalesce(nullif(trim(p_name), ''), v_source.name || ' (copy)'), 120),
    v_source.description,
    'draft'
  )
  returning id into v_new_id;

  insert into public.project_files (project_id, file_path, file_content)
  select v_new_id, file_path, file_content
  from public.project_files
  where project_id = p_project_id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object('path', file_path, 'content', file_content)
      order by file_path
    ),
    '[]'::jsonb
  )
  into v_files
  from public.project_files
  where project_id = v_new_id;

  if jsonb_array_length(v_files) > 0 then
    insert into public.project_versions (project_id, version_number, snapshot, label, summary)
    values (
      v_new_id,
      1,
      jsonb_build_object(
        'files', v_files,
        'label', 'Duplicated project',
        'summary', 'Copy of ' || v_source.name,
        'metadata', '{}'::jsonb,
        'createdAt', now()
      ),
      'Duplicated project',
      'Copy of ' || v_source.name
    );
  end if;

  return v_new_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Rate limiting
-- ---------------------------------------------------------------------------
create or replace function public.check_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count integer;
begin
  if p_key is null or char_length(p_key) = 0 or char_length(p_key) > 200 then
    raise exception 'INVALID_KEY';
  end if;
  if p_limit < 1 or p_limit > 1000 then
    raise exception 'INVALID_LIMIT';
  end if;
  if p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'INVALID_WINDOW';
  end if;

  insert into public.rate_limits (key, window_start, count)
  values (p_key, now(), 1)
  on conflict (key) do update
  set count = case
        when public.rate_limits.window_start < now() - make_interval(secs => p_window_seconds)
          then 1
        else public.rate_limits.count + 1
      end,
      window_start = case
        when public.rate_limits.window_start < now() - make_interval(secs => p_window_seconds)
          then now()
        else public.rate_limits.window_start
      end
  returning count into v_count;

  return v_count <= p_limit;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.plans enable row level security;
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_files enable row level security;
alter table public.project_versions enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.usage_transactions enable row level security;
alter table public.project_publications enable row level security;
alter table public.rate_limits enable row level security;

drop policy if exists "plans are public" on public.plans;
create policy "plans are public"
  on public.plans for select
  to anon, authenticated
  using (true);

drop policy if exists "profiles select own" on public.profiles;
create policy "profiles select own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "projects select own" on public.projects;
create policy "projects select own"
  on public.projects for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "projects insert own" on public.projects;
create policy "projects insert own"
  on public.projects for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "projects update own" on public.projects;
create policy "projects update own"
  on public.projects for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "projects delete own" on public.projects;
create policy "projects delete own"
  on public.projects for delete
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "files access own" on public.project_files;
create policy "files access own"
  on public.project_files for all
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "versions select own" on public.project_versions;
create policy "versions select own"
  on public.project_versions for select
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "conversations select own" on public.conversations;
create policy "conversations select own"
  on public.conversations for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "messages select own" on public.messages;
create policy "messages select own"
  on public.messages for select
  to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "messages insert own" on public.messages;
create policy "messages insert own"
  on public.messages for insert
  to authenticated
  with check (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "usage select own" on public.usage_transactions;
create policy "usage select own"
  on public.usage_transactions for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "publications access own" on public.project_publications;
create policy "publications access own"
  on public.project_publications for all
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

-- Rate limits have no policies: access only through check_rate_limit().

-- ---------------------------------------------------------------------------
-- Privileges (explicit, deny-by-default for sensitive columns)
-- ---------------------------------------------------------------------------
revoke all on table public.plans from anon, authenticated;
grant select on table public.plans to anon, authenticated;

revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (full_name) on table public.profiles to authenticated;

revoke all on table public.projects from anon, authenticated;
grant select, insert, update, delete on table public.projects to authenticated;

revoke all on table public.project_files from anon, authenticated;
grant select, insert, update, delete on table public.project_files to authenticated;

revoke all on table public.project_versions from anon, authenticated;
grant select on table public.project_versions to authenticated;

revoke all on table public.conversations from anon, authenticated;
grant select on table public.conversations to authenticated;

revoke all on table public.messages from anon, authenticated;
grant select, insert on table public.messages to authenticated;

revoke all on table public.usage_transactions from anon, authenticated;
grant select on table public.usage_transactions to authenticated;

revoke all on table public.project_publications from anon, authenticated;
grant select, insert, update, delete on table public.project_publications to authenticated;

revoke all on table public.rate_limits from anon, authenticated;

-- Re-grant service role access (it bypasses RLS but still needs table grants).
grant all on table public.plans, public.profiles, public.projects,
  public.project_files, public.project_versions, public.conversations,
  public.messages, public.usage_transactions, public.project_publications,
  public.rate_limits to service_role;

-- ---------------------------------------------------------------------------
-- Function execution privileges
-- ---------------------------------------------------------------------------
revoke all on function public.ensure_credit_period() from public, anon, authenticated;
grant execute on function public.ensure_credit_period() to authenticated, service_role;

revoke all on function public.spend_credits(uuid, integer, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.spend_credits(uuid, integer, text, text, jsonb) to authenticated, service_role;

revoke all on function public.admin_grant_credits(uuid, integer, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.admin_grant_credits(uuid, integer, text, text, jsonb) to service_role;

revoke all on function public.commit_project_files(uuid, jsonb, text[], text, text, jsonb) from public, anon, authenticated;
grant execute on function public.commit_project_files(uuid, jsonb, text[], text, text, jsonb) to authenticated, service_role;

revoke all on function public.duplicate_project(uuid, text) from public, anon, authenticated;
grant execute on function public.duplicate_project(uuid, text) to authenticated, service_role;

revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to authenticated, service_role;

-- Sensitive internal functions are never called directly by clients.
revoke all on function public.handle_new_user() from public, anon, authenticated, service_role;
revoke all on function public.enforce_project_limit() from public, anon, authenticated, service_role;
revoke all on function public.create_project_conversation() from public, anon, authenticated, service_role;
revoke all on function public.set_updated_at() from public, anon, authenticated, service_role;
