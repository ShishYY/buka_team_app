-- BUKOVEL: NO BRAKES — дни, подтверждения и штрафы.
-- Выполнять в Supabase SQL Editor ПОСЛЕ init.sql. Скрипт можно запускать повторно.

-- ───────────── Дни игры ─────────────

create table if not exists game_days (
    day       integer primary key check (day between 1 and 4),
    status    text not null default 'planned' check (status in ('planned', 'open', 'closed')),
    opened_at timestamptz,
    closed_at timestamptz
);

insert into game_days (day) select generate_series(1, 4) on conflict do nothing;

-- Набор заданий дня. Одно задание может входить только в один день.
create table if not exists day_quests (
    day      integer not null references game_days(day),
    quest_id text not null unique,
    primary key (day, quest_id)
);

-- ───────────── Заявки и подтверждения ─────────────
-- submissions: игрок сказал «сделал». day = null — задание из рулетки.
-- Очки попадают в completed_quests (и в рейтинг) только после двух подтверждений.

create table if not exists submissions (
    telegram_id bigint not null references players(telegram_id),
    quest_id    text not null,
    points      integer not null check (points > 0),
    day         integer references game_days(day),
    created_at  timestamptz not null default now(),
    primary key (telegram_id, quest_id)
);

create table if not exists confirmations (
    telegram_id  bigint not null,
    quest_id     text not null,
    confirmer_id bigint not null references players(telegram_id),
    created_at   timestamptz not null default now(),
    primary key (telegram_id, quest_id, confirmer_id),
    foreign key (telegram_id, quest_id) references submissions(telegram_id, quest_id) on delete cascade,
    check (confirmer_id <> telegram_id)
);

-- Заявку на задание закрытого или ещё не открытого дня подать нельзя.
create or replace function check_submission_day() returns trigger language plpgsql as $$
begin
    if new.day is not null
       and not exists (select 1 from game_days where day = new.day and status = 'open') then
        raise exception 'DAY_NOT_OPEN';
    end if;
    return new;
end $$;

drop trigger if exists submissions_check_day on submissions;
create trigger submissions_check_day before insert on submissions
    for each row execute function check_submission_day();

-- Два подтверждения от других игроков — задание засчитано.
create or replace function credit_if_confirmed() returns trigger language plpgsql as $$
declare
    s submissions%rowtype;
begin
    select * into s from submissions where telegram_id = new.telegram_id and quest_id = new.quest_id;

    if s.day is not null
       and not exists (select 1 from game_days where day = s.day and status = 'open') then
        raise exception 'DAY_NOT_OPEN';
    end if;

    if (select count(*) from confirmations where telegram_id = new.telegram_id and quest_id = new.quest_id) >= 2 then
        insert into completed_quests (telegram_id, quest_id, points)
        values (s.telegram_id, s.quest_id, s.points)
        on conflict do nothing;
    end if;

    return new;
end $$;

drop trigger if exists confirmations_credit on confirmations;
create trigger confirmations_credit after insert on confirmations
    for each row execute function credit_if_confirmed();

-- ───────────── Админские функции ─────────────

-- Выбрать 10 заданий дня (только пока день не открыт).
create or replace function set_day_quests(p_day integer, p_ids text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
    if not exists (select 1 from game_days where day = p_day and status = 'planned') then
        raise exception 'DAY_NOT_PLANNED';
    end if;

    delete from day_quests where day = p_day;
    insert into day_quests (day, quest_id) select p_day, unnest(p_ids);
end $$;

-- Открыть день. Одновременно может быть открыт только один день.
create or replace function open_day(p_day integer) returns void
language plpgsql security definer set search_path = public as $$
begin
    if exists (select 1 from game_days where status = 'open') then
        raise exception 'ANOTHER_DAY_OPEN';
    end if;
    if not exists (select 1 from day_quests where day = p_day) then
        raise exception 'NO_QUESTS';
    end if;

    update game_days set status = 'open', opened_at = now() where day = p_day and status = 'planned';
    if not found then
        raise exception 'DAY_NOT_PLANNED';
    end if;
end $$;

-- Закрыть день: штраф за каждое незасчитанное задание, затем открыть следующий день,
-- если для него уже выбраны задания. Возвращает число оштрафованных игроков.
create or replace function close_day(p_day integer, p_admin bigint, p_penalty integer default 30) returns integer
language plpgsql security definer set search_path = public as $$
declare
    fined integer;
begin
    update game_days set status = 'closed', closed_at = now() where day = p_day and status = 'open';
    if not found then
        raise exception 'DAY_NOT_OPEN';
    end if;

    insert into score_adjustments (telegram_id, admin_id, points, reason)
    select p.telegram_id, p_admin, -p_penalty * m.missed,
           format('Штраф за день %s: не выполнено %s', p_day, m.missed)
    from players p
    cross join lateral (
        select count(*) as missed
        from day_quests d
        where d.day = p_day
          and not exists (
              select 1 from completed_quests c
              where c.telegram_id = p.telegram_id and c.quest_id = d.quest_id
          )
    ) m
    where m.missed > 0;

    get diagnostics fined = row_count;

    if exists (select 1 from day_quests where day = p_day + 1) then
        update game_days set status = 'open', opened_at = now() where day = p_day + 1 and status = 'planned';
    end if;

    return fined;
end $$;

-- Админ отменяет задание игрока: заявка, подтверждения и очки.
create or replace function admin_revoke(p_telegram_id bigint, p_quest_id text) returns void
language plpgsql security definer set search_path = public as $$
begin
    delete from completed_quests where telegram_id = p_telegram_id and quest_id = p_quest_id;
    delete from submissions where telegram_id = p_telegram_id and quest_id = p_quest_id;
end $$;

-- Полный сброс игры. Игроки остаются.
create or replace function reset_game() returns void
language plpgsql security definer set search_path = public as $$
begin
    delete from confirmations where true;
    delete from submissions where true;
    delete from completed_quests where true;
    delete from score_adjustments where true;
    delete from day_quests where true;
    update game_days set status = 'planned', opened_at = null, closed_at = null where true;
end $$;

-- ───────────── RLS и права ─────────────

alter table game_days     enable row level security;
alter table day_quests    enable row level security;
alter table submissions   enable row level security;
alter table confirmations enable row level security;

drop policy if exists game_days_select on game_days;
drop policy if exists day_quests_select on day_quests;
drop policy if exists submissions_select on submissions;
drop policy if exists submissions_insert on submissions;
drop policy if exists confirmations_select on confirmations;
drop policy if exists confirmations_insert on confirmations;

create policy game_days_select     on game_days     for select to anon using (true);
create policy day_quests_select    on day_quests    for select to anon using (true);
create policy submissions_select   on submissions   for select to anon using (true);
create policy submissions_insert   on submissions   for insert to anon with check (true);
create policy confirmations_select on confirmations for select to anon using (true);
create policy confirmations_insert on confirmations for insert to anon with check (true);

grant select         on game_days     to anon;
grant select         on day_quests    to anon;
grant select, insert on submissions   to anon;
grant select, insert on confirmations to anon;

grant execute on function set_day_quests(integer, text[])        to anon;
grant execute on function open_day(integer)                      to anon;
grant execute on function close_day(integer, bigint, integer)    to anon;
grant execute on function admin_revoke(bigint, text)             to anon;
grant execute on function reset_game()                           to anon;

-- ───────────── Realtime ─────────────

do $$
declare
    t text;
begin
    foreach t in array array['game_days', 'day_quests', 'submissions', 'confirmations'] loop
        if not exists (
            select 1 from pg_publication_tables
            where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
        ) then
            execute format('alter publication supabase_realtime add table public.%I', t);
        end if;
    end loop;
end $$;
