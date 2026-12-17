-- BUKOVEL: NO BRAKES — инициализация базы Supabase.
-- Выполнить целиком в Supabase Dashboard -> SQL Editor. Скрипт можно запускать повторно.

-- ───────────── Таблицы ─────────────

create table if not exists players (
    telegram_id bigint primary key,
    name        text not null,
    username    text,
    photo_url   text,
    created_at  timestamptz not null default now()
);

create table if not exists completed_quests (
    telegram_id  bigint not null references players(telegram_id),
    quest_id     text not null,
    points       integer not null check (points > 0),
    completed_at timestamptz not null default now(),
    primary key (telegram_id, quest_id)
);

create table if not exists score_adjustments (
    id          bigint generated always as identity primary key,
    telegram_id bigint not null references players(telegram_id),
    admin_id    bigint not null references players(telegram_id),
    points      integer not null check (points <> 0),
    reason      text not null check (length(trim(reason)) > 0),
    created_at  timestamptz not null default now()
);

-- ───────────── Индексы ─────────────

create index if not exists score_adjustments_telegram_id_idx
    on score_adjustments (telegram_id);
create index if not exists score_adjustments_created_at_idx
    on score_adjustments (created_at desc);

-- ───────────── Рейтинг ─────────────
-- score = сумма очков за задания + сумма админских начислений/штрафов

create or replace view leaderboard
with (security_invoker = true) as
select
    p.telegram_id,
    p.name,
    p.username,
    p.photo_url,
    coalesce(q.points, 0) + coalesce(a.points, 0) as score,
    coalesce(q.completed_count, 0) as completed_count
from players p
left join (
    select telegram_id, sum(points) as points, count(*) as completed_count
    from completed_quests
    group by telegram_id
) q using (telegram_id)
left join (
    select telegram_id, sum(points) as points
    from score_adjustments
    group by telegram_id
) a using (telegram_id);

-- ───────────── RLS ─────────────

alter table players            enable row level security;
alter table completed_quests   enable row level security;
alter table score_adjustments  enable row level security;

drop policy if exists players_select on players;
drop policy if exists players_insert on players;
drop policy if exists players_update on players;
create policy players_select on players for select to anon using (true);
create policy players_insert on players for insert to anon with check (true);
create policy players_update on players for update to anon using (true) with check (true);

drop policy if exists completed_quests_select on completed_quests;
drop policy if exists completed_quests_insert on completed_quests;
create policy completed_quests_select on completed_quests for select to anon using (true);
create policy completed_quests_insert on completed_quests for insert to anon with check (true);

drop policy if exists score_adjustments_select on score_adjustments;
drop policy if exists score_adjustments_insert on score_adjustments;
create policy score_adjustments_select on score_adjustments for select to anon using (true);
create policy score_adjustments_insert on score_adjustments for insert to anon with check (true);

-- ───────────── Grants (DELETE не выдаётся) ─────────────

grant usage on schema public to anon;
grant select, insert, update on players           to anon;
grant select, insert         on completed_quests  to anon;
grant select, insert         on score_adjustments to anon;
grant select                 on leaderboard       to anon;

-- ───────────── Realtime ─────────────

do $$
declare
    t text;
begin
    foreach t in array array['players', 'completed_quests', 'score_adjustments'] loop
        if not exists (
            select 1 from pg_publication_tables
            where pubname = 'supabase_realtime'
              and schemaname = 'public'
              and tablename = t
        ) then
            execute format('alter publication supabase_realtime add table public.%I', t);
        end if;
    end loop;
end $$;
