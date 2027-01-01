-- migrate:up

-- The assistant's spending caps, saved (brief assistant-spend-cap, ADR 207). Before this they lived in one instance's memory, so a restart, deploy or scale to zero reset them.
--   assistant_spend        what one account has spent in its current 24 hours. Removed with the account (cascade); erase_my_data() deliberately leaves it.
--   assistant_spend_total  what the whole server has spent in its current 24 hours: one row, no account, never a sum of the rows above, so no deletion lowers it.
-- Money and a start time only: no question, answer, model or token count. Expand only.
-- The API role has no grant on either table; it reaches them only through the three security-definer functions below, which take the account from app.user_id.

create table assistant_spend (
  user_id    bigint primary key references users(id) on delete cascade,
  started_at timestamptz not null,
  usd        numeric(16,10) not null check (usd >= 0)
);
create index assistant_spend_started on assistant_spend (started_at);

create table assistant_spend_total (
  id         boolean primary key default true check (id),
  started_at timestamptz not null,
  usd        numeric(16,10) not null check (usd >= 0)
);

alter table assistant_spend enable row level security;
alter table assistant_spend_total enable row level security;
-- No grant goes with this policy; it is what would still hold one account to its own row if a grant were ever added.
create policy own_rows on assistant_spend for select to ironlog_app
  using (user_id = nullif(current_setting('app.user_id', true), '')::bigint);

-- The two totals still inside their 24 hours (0 when there is none) and how many seconds each has left.
create function assistant_spend_state() returns jsonb
  language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid bigint := nullif(current_setting('app.user_id', true), '')::bigint;
  t timestamptz := clock_timestamp();
  p assistant_spend%rowtype;
  s assistant_spend_total%rowtype;
begin
  if uid is null then raise exception 'assistant_spend: no signed-in user'; end if;
  select * into p from assistant_spend where user_id = uid and started_at > t - interval '24 hours';
  select * into s from assistant_spend_total where started_at > t - interval '24 hours';
  return jsonb_build_object(
    'personUsd', coalesce(p.usd, 0),
    'personResetSec', case when p.started_at is null then 0 else greatest(1, ceil(extract(epoch from (p.started_at + interval '24 hours' - t)))) end,
    'serverUsd', coalesce(s.usd, 0),
    'serverResetSec', case when s.started_at is null then 0 else greatest(1, ceil(extract(epoch from (s.started_at + interval '24 hours' - t)))) end);
end
$$;

-- Adds a cost (or, below zero, gives back a hold) to both totals. A cost starts a new 24 hours when the last one has ended; a give-back
-- never does, and never takes a total below zero. One lock for all writers, so a check and its hold cannot be split by another.
create function assistant_spend_add(p_usd numeric) returns void
  language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid bigint := nullif(current_setting('app.user_id', true), '')::bigint;
  t timestamptz;
begin
  if uid is null then raise exception 'assistant_spend: no signed-in user'; end if;
  if p_usd is null or p_usd = 'NaN'::numeric then raise exception 'assistant_spend: bad amount' using errcode = '22023'; end if;
  -- The caller's user row is locked before the one lock for all writers, so a wait on that row (a sync holds it) never stalls anyone else.
  perform 1 from users where id = uid for key share;
  perform pg_advisory_xact_lock(hashtext('assistant_spend'));
  t := clock_timestamp();
  if p_usd < 0 then
    update assistant_spend set usd = greatest(0, usd + p_usd) where user_id = uid and started_at > t - interval '24 hours';
    update assistant_spend_total set usd = greatest(0, usd + p_usd) where started_at > t - interval '24 hours';
    return;
  end if;
  -- An account deleted while its question was running has no row to write, and its cost still counts for the server. The lock taken on the
  -- user's row above makes a delete in progress finish first, so the insert cannot fail on it and take the server total down with it.
  insert into assistant_spend as a (user_id, started_at, usd) select id, t, p_usd from users where id = uid
    on conflict (user_id) do update set
      started_at = case when a.started_at > t - interval '24 hours' then a.started_at else t end,
      usd = case when a.started_at > t - interval '24 hours' then a.usd + p_usd else p_usd end;
  insert into assistant_spend_total as a (id, started_at, usd) values (true, t, p_usd)
    on conflict (id) do update set
      started_at = case when a.started_at > t - interval '24 hours' then a.started_at else t end,
      usd = case when a.started_at > t - interval '24 hours' then a.usd + p_usd else p_usd end;
end
$$;

-- The check and the hold in one step: holds p_amount against both totals only when both are under their cap and have at least p_need left.
-- Answers assistant_spend_state() as it was before the hold, plus "held". Also removes ended rows, a few at a time.
create function assistant_spend_hold(p_amount numeric, p_need numeric, p_person_max numeric, p_server_max numeric) returns jsonb
  language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid bigint := nullif(current_setting('app.user_id', true), '')::bigint;
  state jsonb;
  ok boolean;
begin
  if p_amount is null or p_need is null or p_person_max is null or p_server_max is null or p_amount < 0 then
    raise exception 'assistant_spend: bad amount' using errcode = '22023';
  end if;
  -- The caller's user row is locked before the one lock for all writers, so a wait on that row (a sync holds it) never stalls anyone else.
  perform 1 from users where id = uid for key share;
  perform pg_advisory_xact_lock(hashtext('assistant_spend'));
  state := assistant_spend_state();
  ok := (state ->> 'personUsd')::numeric < p_person_max and p_person_max - (state ->> 'personUsd')::numeric >= p_need
    and (state ->> 'serverUsd')::numeric < p_server_max and p_server_max - (state ->> 'serverUsd')::numeric >= p_need;
  delete from assistant_spend where user_id in (select user_id from assistant_spend where started_at <= clock_timestamp() - interval '24 hours' limit 200);
  if ok then
    perform assistant_spend_add(p_amount);
  end if;
  return state || jsonb_build_object('held', ok);
end
$$;

revoke all on function assistant_spend_state() from public;
revoke all on function assistant_spend_add(numeric) from public;
revoke all on function assistant_spend_hold(numeric, numeric, numeric, numeric) from public;
grant execute on function assistant_spend_state() to ironlog_app;
grant execute on function assistant_spend_add(numeric) to ironlog_app;
grant execute on function assistant_spend_hold(numeric, numeric, numeric, numeric) to ironlog_app;

-- migrate:down

-- Rollback: revert the code first (the old code ignores these). Dropping the tables loses the totals, which only resets the caps.
drop function assistant_spend_hold(numeric, numeric, numeric, numeric);
drop function assistant_spend_add(numeric);
drop function assistant_spend_state();
drop policy own_rows on assistant_spend;
drop table assistant_spend_total;
drop table assistant_spend;
