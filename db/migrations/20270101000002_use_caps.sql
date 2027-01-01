-- migrate:up

-- The daily caps on the paid calls (label, receipt and bottle scans, Fill nutrition), saved (brief saved-day-caps, ADR 209). Before this they lived in
-- one instance's memory, so a restart, deploy or scale to zero reset them.
--   use_counts  how many of one feature one account has used in its current 24 hours. Removed with the account (cascade); erase_my_data() leaves it.
--   use_totals  how many the whole server has used in its current 24 hours: one row a feature, no account, never a sum of the rows above.
-- A feature name, a count and a start time only: no photo, line or answer. Expand only.
-- The API role has no grant on either table; it reaches them only through the two security-definer functions below, which take the account from app.user_id.

create table use_counts (
  user_id    bigint not null references users(id) on delete cascade,
  feature    text not null check (feature ~ '^[a-z]{1,20}$'),
  started_at timestamptz not null,
  uses       integer not null check (uses > 0),
  primary key (user_id, feature)
);
create index use_counts_started on use_counts (started_at);

create table use_totals (
  feature    text primary key check (feature ~ '^[a-z]{1,20}$'),
  started_at timestamptz not null,
  uses       integer not null check (uses > 0)
);

alter table use_counts enable row level security;
alter table use_totals enable row level security;
-- No grant goes with this policy; it is what would still hold one account to its own rows if a grant were ever added.
create policy own_rows on use_counts for select to ironlog_app
  using (user_id = nullif(current_setting('app.user_id', true), '')::bigint);

-- What is left of both caps and how long each window still runs (0 when there is none). A null p_person_max means this account has no cap of its
-- own (an admin's receipts): "personLeft" is then null. Counts nothing.
create function use_cap_state(p_feature text, p_person_max integer, p_server_max integer) returns jsonb
  language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid bigint := nullif(current_setting('app.user_id', true), '')::bigint;
  t timestamptz := clock_timestamp();
  p use_counts%rowtype;
  s use_totals%rowtype;
begin
  if uid is null then raise exception 'use_cap: no signed-in user'; end if;
  if p_feature is null or p_server_max is null then raise exception 'use_cap: bad argument' using errcode = '22023'; end if;
  select * into p from use_counts where user_id = uid and feature = p_feature and started_at > t - interval '24 hours';
  select * into s from use_totals where feature = p_feature and started_at > t - interval '24 hours';
  return jsonb_build_object(
    'personLeft', case when p_person_max is null then null else greatest(0, p_person_max - coalesce(p.uses, 0)) end,
    'personResetSec', case when p.started_at is null then 0 else greatest(1, ceil(extract(epoch from (p.started_at + interval '24 hours' - t)))) end,
    'serverLeft', greatest(0, p_server_max - coalesce(s.uses, 0)),
    'serverResetSec', case when s.started_at is null then 0 else greatest(1, ceil(extract(epoch from (s.started_at + interval '24 hours' - t)))) end);
end
$$;

-- The check and the count in one step: counts one use for the account and for the server, or neither. Answers use_cap_state() as it is afterwards,
-- plus "ok". Also removes ended rows, a few at a time.
create function use_cap_take(p_feature text, p_person_max integer, p_server_max integer) returns jsonb
  language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid bigint := nullif(current_setting('app.user_id', true), '')::bigint;
  t timestamptz;
  state jsonb;
  ok boolean;
begin
  -- The caller's user row is locked before the one lock for all writers, so a wait on that row (a sync holds it) never stalls anyone else.
  perform 1 from users where id = uid for key share;
  perform pg_advisory_xact_lock(hashtext('use_cap'));
  state := use_cap_state(p_feature, p_person_max, p_server_max);
  ok := (state ->> 'serverLeft')::integer > 0 and (p_person_max is null or (state ->> 'personLeft')::integer > 0);
  delete from use_counts where (user_id, feature) in
    (select user_id, feature from use_counts where started_at <= clock_timestamp() - interval '24 hours' limit 200);
  if ok then
    t := clock_timestamp();
    if p_person_max is not null then
      -- An account deleted while its request was on the way has no row to write, and the use still counts for the server.
      insert into use_counts as a (user_id, feature, started_at, uses) select id, p_feature, t, 1 from users where id = uid
        on conflict (user_id, feature) do update set
          started_at = case when a.started_at > t - interval '24 hours' then a.started_at else t end,
          uses = case when a.started_at > t - interval '24 hours' then a.uses + 1 else 1 end;
    end if;
    insert into use_totals as a (feature, started_at, uses) values (p_feature, t, 1)
      on conflict (feature) do update set
        started_at = case when a.started_at > t - interval '24 hours' then a.started_at else t end,
        uses = case when a.started_at > t - interval '24 hours' then a.uses + 1 else 1 end;
    state := use_cap_state(p_feature, p_person_max, p_server_max);
  end if;
  return state || jsonb_build_object('ok', ok);
end
$$;

revoke all on function use_cap_state(text, integer, integer) from public;
revoke all on function use_cap_take(text, integer, integer) from public;
grant execute on function use_cap_state(text, integer, integer) to ironlog_app;
grant execute on function use_cap_take(text, integer, integer) to ironlog_app;

-- migrate:down

-- Rollback: revert the code first (the old code ignores these). Dropping the tables loses the counts, which only resets the caps.
drop function use_cap_take(text, integer, integer);
drop function use_cap_state(text, integer, integer);
drop policy own_rows on use_counts;
drop table use_totals;
drop table use_counts;
