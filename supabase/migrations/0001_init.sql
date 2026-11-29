-- CIPHER schema. The chain is the source of truth; these tables are an index fed by the Helius webhook.

create table if not exists rounds (
  id               integer primary key,
  pubkey           text unique,
  title            text,
  status           text not null default 'scheduled' check (status in ('scheduled','open','cracked','claimed','rolled','archived')),
  opens_at         timestamptz not null,
  unlock_at        timestamptz not null,
  prize_lamports   bigint,
  winner           text,
  cracked_at       timestamptz,
  claimed_at       timestamptz,
  claim_sig        text,
  writeup_url      text,
  is_demo          boolean not null default false,
  created_at       timestamptz not null default now()
);

create table if not exists stages (
  round_id     integer not null references rounds(id) on delete cascade,
  idx          smallint not null,
  title        text,
  uri          text not null,
  answer_hash  text not null,
  solved_by    text,
  solved_slot  bigint,
  solved_at    timestamptz,
  primary key (round_id, idx)
);

create table if not exists hints (
  id          bigserial primary key,
  round_id    integer not null references rounds(id) on delete cascade,
  stage       smallint not null,
  text        text not null,
  release_at  timestamptz not null,
  created_by  text,
  created_at  timestamptz not null default now()
);
create index if not exists hints_release on hints(round_id, release_at);

create table if not exists agents (
  wallet       text primary key,
  name         text,
  sigil        smallint check (sigil between 1 and 16),
  model        text,
  flagged      boolean not null default false,
  flag_reason  text,
  is_demo      boolean not null default false,
  created_at   timestamptz not null default now()
);

create table if not exists commitments (
  sig       text not null,
  target    text not null,
  round_id  integer,
  stage     smallint not null,
  solver    text not null,
  slot      bigint not null,
  ts        timestamptz not null,
  revealed  boolean not null default false,
  is_demo   boolean not null default false,
  primary key (sig, solver, stage)
);
create index if not exists commitments_ts on commitments(ts desc);

create table if not exists events (
  id       bigserial primary key,
  sig      text not null,
  ix       smallint not null default 0,
  slot     bigint,
  name     text not null,
  data     jsonb not null,
  ts       timestamptz not null default now(),
  is_demo  boolean not null default false,
  unique (sig, ix, name)
);
create index if not exists events_ts on events(ts desc);

create table if not exists treasury_flows (
  id               bigserial primary key,
  kind             text not null check (kind in ('creator_fee','fund_round','fund_monolith','payout','rollover','monolith_payout')),
  amount_lamports  bigint not null,
  target           text,
  sig              text,
  ts               timestamptz not null default now(),
  is_demo          boolean not null default false
);

create table if not exists admin_log (
  id      bigserial primary key,
  actor   text not null,
  action  text not null,
  payload jsonb,
  ts      timestamptz not null default now()
);

create table if not exists monolith_state (
  id           smallint primary key default 1 check (id = 1),
  status       text not null default 'sealed' check (status in ('sealed','opening','paid')),
  solver       text,
  p_hex        text,
  q_hex        text,
  payable_at   timestamptz,
  updated_at   timestamptz not null default now()
);
insert into monolith_state (id) values (1) on conflict do nothing;

-- ── Live stats ──
create or replace view live_stats as
select
  (select count(*) from commitments where ts > now() - interval '24 hours')                      as attempts_today,
  (select count(distinct solver) from commitments where ts > now() - interval '60 minutes')     as agents_now,
  (select count(*) from commitments where ts > now() - interval '60 minutes')                   as attempts_hour,
  (select bool_or(is_demo) from commitments where ts > now() - interval '24 hours')             as has_demo;

create or replace function attempts_per_minute(minutes int default 60)
returns table (minute timestamptz, n bigint) language sql stable as $$
  select g.m, count(c.*) from generate_series(date_trunc('minute', now()) - make_interval(mins => minutes - 1), date_trunc('minute', now()), interval '1 minute') g(m)
  left join commitments c on date_trunc('minute', c.ts) = g.m
  group by g.m order by g.m;
$$;

-- ── RLS: public read of the index; hints only after release; admin_log private ──
alter table rounds enable row level security;
alter table stages enable row level security;
alter table hints enable row level security;
alter table agents enable row level security;
alter table commitments enable row level security;
alter table events enable row level security;
alter table treasury_flows enable row level security;
alter table admin_log enable row level security;
alter table monolith_state enable row level security;

create policy "read rounds" on rounds for select using (true);
create policy "read stages" on stages for select using (true);
create policy "read released hints" on hints for select using (release_at <= now());
create policy "read agents" on agents for select using (true);
create policy "read commitments" on commitments for select using (true);
create policy "read events" on events for select using (true);
create policy "read flows" on treasury_flows for select using (true);
create policy "read monolith" on monolith_state for select using (true);
-- admin_log: no anon policy (service role only)

-- ── Realtime ──
alter publication supabase_realtime add table events;
alter publication supabase_realtime add table monolith_state;
