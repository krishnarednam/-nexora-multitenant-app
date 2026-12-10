-- Nexora: multi-tenant core schema
-- Every company-owned row carries company_id. The API runs each request as the
-- restricted role `app_api` with `app.company_id` / `app.scope` set per transaction,
-- so Row Level Security blocks cross-company access even if an API query is wrong.

create extension if not exists citext;
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Restricted runtime role (no BYPASSRLS). The connecting user switches into it
-- with SET LOCAL ROLE inside every request transaction.
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'app_api') then
    create role app_api nologin;
  end if;
end $$;
grant app_api to current_user;

-- Helpers read the per-transaction tenant context.
create or replace function app_company_id() returns uuid
language sql stable as $$
  select nullif(current_setting('app.company_id', true), '')::uuid
$$;

create or replace function app_is_platform() returns boolean
language sql stable as $$
  select coalesce(current_setting('app.scope', true), '') = 'platform'
$$;

-- ---------------------------------------------------------------------------
-- Tenants
-- ---------------------------------------------------------------------------
create table companies (
  id                  uuid primary key default gen_random_uuid(),
  code                citext not null unique check (code ~ '^[A-Za-z0-9]{3,12}$'),
  name                text not null,
  tagline             text,
  industry            text not null,
  item_label_singular text not null default 'Item',
  item_label_plural   text not null default 'Items',
  support_email       citext,
  status              text not null default 'active' check (status in ('active', 'inactive')),
  sort_order          int not null default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table company_branding (
  company_id      uuid primary key references companies(id) on delete cascade,
  logo_url        text,
  logo_mark       text,            -- built-in vector mark key used when logo_url is empty
  primary_color   text not null check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  secondary_color text not null check (secondary_color ~ '^#[0-9A-Fa-f]{6}$'),
  accent_color    text check (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  surface_tint    text check (surface_tint ~ '^#[0-9A-Fa-f]{6}$'),
  updated_at      timestamptz not null default now()
);

create table features (
  key         text primary key,
  name        text not null,
  description text not null
);

create table company_features (
  company_id  uuid not null references companies(id) on delete cascade,
  feature_key text not null references features(key) on delete cascade,
  enabled     boolean not null default false,
  updated_at  timestamptz not null default now(),
  primary key (company_id, feature_key)
);

-- ---------------------------------------------------------------------------
-- Roles & permissions (permission keys are checked by the API, not role names)
-- ---------------------------------------------------------------------------
create table roles (
  key         text primary key,
  name        text not null,
  scope       text not null check (scope in ('platform', 'company')),
  rank        int not null,          -- higher = more powerful; used to stop privilege escalation
  description text not null
);

create table permissions (
  key         text primary key,
  description text not null,
  feature_key text references features(key)   -- permission only effective when feature enabled
);

create table role_permissions (
  role_key       text not null references roles(key) on delete cascade,
  permission_key text not null references permissions(key) on delete cascade,
  primary key (role_key, permission_key)
);

-- ---------------------------------------------------------------------------
-- Accounts
-- ---------------------------------------------------------------------------
-- Platform-level accounts (Super Admin, Organization Admin): access every company.
create table platform_admins (
  id            uuid primary key default gen_random_uuid(),
  email         citext not null unique,
  full_name     text not null,
  password_hash text not null,
  role_key      text not null references roles(key) check (role_key in ('super_admin', 'org_admin')),
  status        text not null default 'active' check (status in ('active', 'inactive')),
  last_login_at timestamptz,
  created_at    timestamptz not null default now()
);

create table departments (
  id         uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  name       text not null,
  created_at timestamptz not null default now(),
  unique (company_id, name),
  unique (company_id, id)
);

-- Company accounts. Unique per (company, email): the same email may exist in
-- several companies, each with its own password hash.
create table company_users (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references companies(id) on delete cascade,
  email         citext not null,
  full_name     text not null,
  password_hash text not null,
  role_key      text not null references roles(key) check (role_key in ('user_admin', 'user')),
  department_id uuid,
  title         text,
  status        text not null default 'active' check (status in ('active', 'inactive')),
  last_login_at timestamptz,
  created_at    timestamptz not null default now(),
  unique (company_id, email),
  unique (company_id, id),
  foreign key (company_id, department_id) references departments(company_id, id)
);

create table employees (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references companies(id) on delete cascade,
  user_id       uuid,
  employee_code text not null,
  full_name     text not null,
  email         citext,
  designation   text,
  department_id uuid,
  joined_on     date,
  status        text not null default 'active' check (status in ('active', 'inactive')),
  created_at    timestamptz not null default now(),
  unique (company_id, employee_code),
  foreign key (company_id, user_id) references company_users(company_id, id) on delete set null (user_id),
  foreign key (company_id, department_id) references departments(company_id, id) on delete set null (department_id)
);

-- ---------------------------------------------------------------------------
-- Company data
-- ---------------------------------------------------------------------------
create table item_categories (
  id         uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  name       text not null,
  unique (company_id, name),
  unique (company_id, id)
);

create table items (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references companies(id) on delete cascade,
  category_id     uuid,
  title           text not null check (char_length(title) between 2 and 120),
  description     text check (char_length(description) <= 2000),
  status          text not null default 'active'
                  check (status in ('active', 'draft', 'archived', 'todo', 'in_progress', 'done')),
  priority        text check (priority in ('low', 'medium', 'high')),
  price           numeric(12, 2) check (price >= 0),
  stock           int check (stock >= 0),
  due_date        date,
  assignee_id     uuid,
  image_url       text,
  attributes      jsonb not null default '{}'::jsonb,
  created_by_id   uuid,
  created_by_name text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (company_id, id),
  foreign key (company_id, category_id) references item_categories(company_id, id) on delete set null (category_id),
  foreign key (company_id, assignee_id) references company_users(company_id, id) on delete set null (assignee_id)
);
-- Keyset pagination: newest first, tie-broken by id.
create index items_company_created_idx on items (company_id, created_at desc, id desc);
create index items_company_assignee_idx on items (company_id, assignee_id);
create index items_title_search_idx on items using gin (to_tsvector('simple', title));

create table wishlist_items (
  company_id uuid not null references companies(id) on delete cascade,
  user_id    uuid not null,
  item_id    uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id),
  foreign key (company_id, user_id) references company_users(company_id, id) on delete cascade,
  foreign key (company_id, item_id) references items(company_id, id) on delete cascade
);
create index wishlist_company_user_idx on wishlist_items (company_id, user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Sessions & audit
-- ---------------------------------------------------------------------------
create table refresh_tokens (
  id           uuid primary key default gen_random_uuid(),
  token_hash   text not null unique,         -- sha256 of the opaque token; raw token never stored
  family_id    uuid not null,                -- rotation family; reuse of a rotated token revokes the family
  subject_type text not null check (subject_type in ('company_user', 'platform_admin')),
  subject_id   uuid not null,
  company_id   uuid not null references companies(id) on delete cascade,
  expires_at   timestamptz not null,
  revoked_at   timestamptz,
  replaced_by  uuid,
  created_at   timestamptz not null default now()
);
create index refresh_tokens_subject_idx on refresh_tokens (subject_type, subject_id);
create index refresh_tokens_family_idx on refresh_tokens (family_id);

create table audit_logs (
  id          bigint generated always as identity primary key,
  company_id  uuid references companies(id) on delete cascade,
  actor_type  text not null,
  actor_id    uuid,
  actor_email citext,
  action      text not null,
  entity      text,
  entity_id   text,
  meta        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index audit_company_created_idx on audit_logs (company_id, created_at desc);

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger companies_touch before update on companies for each row execute function touch_updated_at();
create trigger branding_touch before update on company_branding for each row execute function touch_updated_at();
create trigger features_touch before update on company_features for each row execute function touch_updated_at();
create trigger items_touch before update on items for each row execute function touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- RLS is enabled on every table. Supabase's public roles (anon, authenticated)
-- get no policies, so the auto-generated REST API exposes nothing. Only app_api
-- has policies, scoped to the current tenant (or all tenants for platform scope).
-- ---------------------------------------------------------------------------
alter table companies        enable row level security;
alter table company_branding enable row level security;
alter table features         enable row level security;
alter table company_features enable row level security;
alter table roles            enable row level security;
alter table permissions      enable row level security;
alter table role_permissions enable row level security;
alter table platform_admins  enable row level security;
alter table departments      enable row level security;
alter table company_users    enable row level security;
alter table employees        enable row level security;
alter table item_categories  enable row level security;
alter table items            enable row level security;
alter table wishlist_items   enable row level security;
alter table refresh_tokens   enable row level security;
alter table audit_logs       enable row level security;

grant usage on schema public to app_api;
grant select, insert, update, delete on all tables in schema public to app_api;
grant usage, select on all sequences in schema public to app_api;

-- Reference data and the public company directory are readable by the API role.
create policy app_read_features on features for select to app_api using (true);
create policy app_read_roles on roles for select to app_api using (true);
create policy app_read_permissions on permissions for select to app_api using (true);
create policy app_read_role_permissions on role_permissions for select to app_api using (true);
create policy app_read_companies on companies for select to app_api using (true);
create policy app_read_branding on company_branding for select to app_api using (true);
create policy app_read_company_features on company_features for select to app_api using (true);

-- Platform scope may change companies, branding and features.
create policy app_write_companies on companies for all to app_api
  using (app_is_platform() or id = app_company_id())
  with check (app_is_platform() or id = app_company_id());
create policy app_write_branding on company_branding for all to app_api
  using (app_is_platform()) with check (app_is_platform());
create policy app_write_company_features on company_features for all to app_api
  using (app_is_platform()) with check (app_is_platform());

-- Platform admins table: only platform scope (login lookups run in 'auth' scope).
create policy app_platform_admins on platform_admins for all to app_api
  using (app_is_platform() or current_setting('app.scope', true) = 'auth')
  with check (app_is_platform());

-- Tenant tables: current company only, or any company in platform scope.
create policy tenant_departments on departments for all to app_api
  using (app_is_platform() or company_id = app_company_id())
  with check (app_is_platform() or company_id = app_company_id());
create policy tenant_company_users on company_users for all to app_api
  using (app_is_platform() or company_id = app_company_id())
  with check (app_is_platform() or company_id = app_company_id());
create policy tenant_employees on employees for all to app_api
  using (app_is_platform() or company_id = app_company_id())
  with check (app_is_platform() or company_id = app_company_id());
create policy tenant_item_categories on item_categories for all to app_api
  using (app_is_platform() or company_id = app_company_id())
  with check (app_is_platform() or company_id = app_company_id());
create policy tenant_items on items for all to app_api
  using (app_is_platform() or company_id = app_company_id())
  with check (app_is_platform() or company_id = app_company_id());
create policy tenant_wishlist on wishlist_items for all to app_api
  using (app_is_platform() or company_id = app_company_id())
  with check (app_is_platform() or company_id = app_company_id());
create policy tenant_refresh_tokens on refresh_tokens for all to app_api
  using (app_is_platform() or company_id = app_company_id())
  with check (app_is_platform() or company_id = app_company_id());
create policy tenant_audit on audit_logs for all to app_api
  using (app_is_platform() or company_id = app_company_id())
  with check (app_is_platform() or company_id = app_company_id() or company_id is null);
