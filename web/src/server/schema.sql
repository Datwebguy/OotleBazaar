-- Ootle Bazaar schema (PostgreSQL). Idempotent. Amounts are NUMERIC(40,0) integer base units.

create table if not exists users (
  id text primary key,
  display_name text not null,
  description text not null default '',
  account_status text not null default 'active' check (account_status in ('active','suspended')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Wallet references only. Never keys or seed phrases.
create table if not exists wallets (
  id text primary key,
  user_id text not null references users(id),
  network text not null,
  account_address text not null,
  public_key text not null,
  wallet_type text not null,
  is_primary boolean not null default true,
  created_at timestamptz not null default now(),
  unique (network, public_key)
);
alter table wallets add column if not exists account_component text;

create table if not exists services (
  id text primary key,
  provider_id text not null references users(id),
  current_version int not null,
  status text not null default 'active' check (status in ('active','paused','retired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists service_spec_versions (
  id text primary key,
  service_id text not null references services(id),
  version int not null,
  name text not null,
  description text not null,
  category text not null,
  specification_json jsonb not null,
  canonical_json text not null,
  canonicalization_version text not null,
  hash_algorithm text not null,
  specification_hash text not null,
  price_amount numeric(40,0) not null check (price_amount > 0),
  asset_id text not null,
  publication_status text not null default 'published' check (publication_status in ('published')),
  created_at timestamptz not null default now(),
  unique (service_id, version),
  search tsvector generated always as (to_tsvector('english', name || ' ' || description || ' ' || category)) stored
);
create index if not exists ssv_search_idx on service_spec_versions using gin (search);
create index if not exists ssv_category_idx on service_spec_versions (category);

-- Published versions are immutable: block UPDATE and DELETE at the database level.
create or replace function forbid_spec_mutation() returns trigger as $$
begin raise exception 'service_spec_versions are immutable'; end; $$ language plpgsql;
drop trigger if exists ssv_immutable on service_spec_versions;
create trigger ssv_immutable before update or delete on service_spec_versions
  for each row execute function forbid_spec_mutation();

create table if not exists stored_files (
  id text primary key,
  owner_id text not null references users(id),
  file_name text not null,
  media_type text not null,
  size_bytes int not null check (size_bytes > 0 and size_bytes <= 5242880),
  sha256 text not null,
  content bytea not null,
  created_at timestamptz not null default now()
);

create table if not exists jobs (
  id text primary key,
  network text not null,
  buyer_id text not null references users(id),
  provider_id text not null references users(id),
  service_id text not null references services(id),
  service_version_id text not null references service_spec_versions(id),
  agreement_hash text not null unique,
  amount numeric(40,0) not null check (amount > 0),
  asset_id text not null,
  status text not null check (status in ('awaiting_funding','funding_pending','funded','delivered','revision_requested','released','timeout_settled','refunded','cancelled')),
  contract_component_address text,
  created_via text not null default 'web' check (created_via in ('web','api','agent')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists jobs_buyer_idx on jobs (buyer_id);
create index if not exists jobs_provider_idx on jobs (provider_id);
create index if not exists jobs_status_idx on jobs (status);

create table if not exists job_agreements (
  id text primary key,
  job_id text not null unique references jobs(id),
  agreement_json jsonb not null,
  canonical_json text not null,
  inputs_json jsonb not null,
  canonicalization_version text not null,
  hash_algorithm text not null,
  agreement_hash text not null,
  delivery_window_epochs int not null,
  review_window_epochs int not null,
  revision_window_epochs int not null,
  max_revisions int not null,
  funded_epoch bigint,
  delivery_deadline_epoch bigint,
  created_at timestamptz not null default now()
);

create table if not exists job_deliveries (
  id text primary key,
  job_id text not null references jobs(id),
  provider_id text not null references users(id),
  delivery_number int not null,
  description text not null,
  evidence_commitment text not null,
  submitted_epoch bigint not null,
  review_deadline_epoch bigint not null,
  submitted_at timestamptz not null default now(),
  unique (job_id, delivery_number)
);

create table if not exists job_evidence (
  id text primary key,
  delivery_id text not null references job_deliveries(id),
  evidence_type text not null,
  output_name text,
  file_id text references stored_files(id),
  storage_reference text not null,
  content_hash text not null,
  hash_algorithm text not null,
  metadata_json jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists revision_requests (
  id text primary key,
  job_id text not null unique references jobs(id), -- one revision per job
  delivery_number int not null,
  reason text not null,
  unmet_criteria jsonb not null,
  reason_hash text not null,
  requested_epoch bigint not null,
  revision_deadline_epoch bigint not null,
  created_at timestamptz not null default now()
);

create table if not exists job_events (
  id bigserial primary key,
  job_id text not null references jobs(id),
  event_type text not null,
  actor_id text,
  actor_kind text not null default 'user',
  previous_status text,
  new_status text,
  epoch bigint,
  transaction_id text,
  event_data jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists job_events_job_idx on job_events (job_id);

create table if not exists chain_transactions (
  id text primary key,
  job_id text not null references jobs(id),
  transaction_id text not null,
  transaction_type text not null,
  network text not null,
  status text not null check (status in ('submitted','accepted','rejected','simulated')),
  submitted_at timestamptz not null default now(),
  confirmed_at timestamptz,
  receipt_data jsonb not null default '{}',
  unique (network, transaction_id)
);

create table if not exists completion_records (
  id text primary key,
  job_id text not null unique references jobs(id),
  network text not null,
  buyer_id text not null,
  provider_id text not null,
  service_id text not null,
  service_version int not null,
  service_spec_hash text not null,
  agreement_hash text not null,
  delivery_id text,
  evidence_hash text,
  outcome text not null check (outcome in ('approved','approved_after_revision','timeout_settled','refunded','cancelled')),
  settlement_transaction_id text not null,
  contract_component_address text,
  completed_epoch bigint not null,
  created_at timestamptz not null default now(),
  completed_at timestamptz not null default now()
);
create index if not exists cr_provider_idx on completion_records (provider_id);

create table if not exists sim_clock (
  id int primary key default 1 check (id = 1),
  epoch bigint not null
);
insert into sim_clock (id, epoch) values (1, 1000) on conflict do nothing;

-- Agent access: owner-issued keys with explicit scopes. Only a hash of the key is stored.
create table if not exists agent_keys (
  id text primary key,
  owner_user_id text not null references users(id),
  label text not null,
  key_hash text not null unique,
  scopes text[] not null,
  spending_limit numeric(40,0) not null default 0,
  status text not null default 'active' check (status in ('active','revoked')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists agent_audit (
  id bigserial primary key,
  agent_key_id text not null references agent_keys(id),
  owner_user_id text not null,
  operation text not null,
  permission_used text not null,
  job_id text,
  result text not null,
  created_at timestamptz not null default now()
);

-- Simulation-mode contract state (mirror of the on-chain component). Null for live networks.
alter table jobs add column if not exists sim_state jsonb;

-- Notifications read marker, and idempotent POST replay store.
alter table users add column if not exists notifications_seen_at timestamptz not null default now();
create table if not exists idempotency_keys (
  key text not null,
  actor_id text not null,
  route text not null,
  status int not null,
  response jsonb not null,
  created_at timestamptz not null default now(),
  primary key (actor_id, key)
);

-- Practice mode: each practice session gets its own isolated group of accounts; real accounts have no group.
alter table users add column if not exists practice_group text;
create table if not exists auth_nonces (
  nonce text primary key,
  expires_at timestamptz not null,
  used boolean not null default false
);
create table if not exists app_meta (key text primary key, value text not null);

-- Each practice session has its own clock so one visitor fast-forwarding time never affects another.
create table if not exists practice_clocks (group_id text primary key, epoch bigint not null default 1000);
