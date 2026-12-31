-- ============================================================
-- 无限拟合模型 · Supabase 数据库脚本（唯一维护文件）
--
-- 用法：Supabase 控制台 → SQL Editor → 全选复制本文件 → Run
-- 可重复执行，不会清空已有数据

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- ------------------------------------------------------------
-- 1. 策略表（前台保存 / 后台管理 / 数据统计）
-- ------------------------------------------------------------

create table if not exists public.strategies (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  strategy_name text not null,
  description text not null default '',
  position_side text not null,

  input_price numeric not null,
  input_stop_loss numeric not null,
  entry_price numeric not null,
  quantity numeric not null,
  take_profit_price numeric not null,
  stop_loss_price numeric not null,

  open_cost numeric not null,
  open_cost_multiplier integer not null default 2,
  open_cost_total numeric not null default 200,
  price_adjustment_rate numeric not null default 0,
  price_adjustment numeric not null,
  concessions jsonb not null default '[]'::jsonb,
  take_profit_r_multiple numeric not null default 1,

  timeframe text not null,
  timeframe_minutes integer not null,
  valid_periods integer not null default 9,
  duration_minutes integer not null,
  start_at timestamptz,
  expires_at timestamptz,

  outcome_status text not null default 'pending',
  outcome_remark text not null default '',
  grade text not null default '普通',
  view_mode text not null default 'trend',
  view_state jsonb not null default '{}'::jsonb,
  starred boolean not null default false,

  constraint strategies_position_side_check
    check (position_side in ('long', 'short')),
  constraint strategies_timeframe_check
    check (timeframe in ('15m', '1h', '4h', '8h', '1d')),
  constraint strategies_outcome_status_check
    check (outcome_status in ('pending', 'profit', 'loss', 'not_filled')),
  constraint strategies_view_mode_check
    check (view_mode in ('trend', 'counter_trend', 'tier_assist', 'fish')),
  constraint strategies_positive_values_check
    check (
      input_price > 0
      and input_stop_loss > 0
      and input_price <> input_stop_loss
      and entry_price > 0
      and quantity > 0
      and take_profit_price >= 0
      and stop_loss_price > 0
      and open_cost > 0
      and open_cost_multiplier between 1 and 10
      and open_cost_total > 0
      and price_adjustment_rate >= 0
      and take_profit_r_multiple > 0
      and timeframe_minutes > 0
      and valid_periods > 0
      and duration_minutes > 0
    ),
  constraint strategies_side_price_check
    check (
      (position_side = 'long' and entry_price > stop_loss_price)
      or (position_side = 'short' and entry_price < stop_loss_price)
    ),
  constraint strategies_take_profit_direction_check
    check (
      (position_side = 'long' and (take_profit_price = 0 or take_profit_price > entry_price))
      or (position_side = 'short' and (take_profit_price = 0 or take_profit_price < entry_price))
    ),
  constraint strategies_duration_minutes_check
    check (duration_minutes = timeframe_minutes * valid_periods),
  constraint strategies_time_range_check
    check (
      (start_at is null and expires_at is null)
      or (
        start_at is not null
        and expires_at is not null
        and expires_at > start_at
        and expires_at = start_at + duration_minutes * interval '1 minute'
      )
    ),
  constraint strategies_grade_check
    check (grade in ('优质', '普通'))
);

create index if not exists strategies_created_at_idx
on public.strategies (created_at desc);

create index if not exists strategies_strategy_name_trgm_idx
on public.strategies
using gin (strategy_name gin_trgm_ops);

create index if not exists strategies_expires_at_created_at_idx
on public.strategies (expires_at, created_at desc);

create index if not exists strategies_outcome_status_created_at_idx
on public.strategies (outcome_status, created_at desc);

create index if not exists strategies_position_side_created_at_idx
on public.strategies (position_side, created_at desc);

create index if not exists strategies_timeframe_created_at_idx
on public.strategies (timeframe, created_at desc);

create index if not exists strategies_timeframe_outcome_status_created_at_idx
on public.strategies (timeframe, outcome_status, created_at desc);

create or replace function public.get_strategy_stats(
  p_name_search text default null,
  p_timeframe text default null,
  p_outcome_status text default null,
  p_time_filter text default 'all',
  p_today_start timestamptz default null,
  p_today_end timestamptz default null,
  p_now timestamptz default null
)
returns table (
  total_count bigint,
  profit_count bigint,
  loss_count bigint,
  opened_count bigint,
  win_rate numeric,
  open_rate numeric
)
language sql
stable
set search_path = public
as $$
  with filtered as (
    select outcome_status
    from public.strategies
    where (
      nullif(trim(coalesce(p_name_search, '')), '') is null
      or strategy_name ilike '%' || trim(p_name_search) || '%'
    )
      and (
        p_timeframe is null
        or p_timeframe = 'all'
        or timeframe = p_timeframe
      )
      and (
        p_outcome_status is null
        or p_outcome_status = 'all'
        or outcome_status = p_outcome_status
      )
      and (
        coalesce(p_time_filter, 'all') = 'all'
        or (
          p_time_filter = 'active'
          and start_at is not null
          and expires_at is not null
          and start_at <= coalesce(p_now, now())
          and expires_at > coalesce(p_now, now())
          and (p_outcome_status is not null and p_outcome_status <> 'all' or outcome_status = 'pending')
        )
        or (
          p_time_filter = 'dueToday'
          and p_today_start is not null
          and p_today_end is not null
          and expires_at >= p_today_start
          and expires_at < p_today_end
          and (p_outcome_status is not null and p_outcome_status <> 'all' or outcome_status = 'pending')
        )
        or (
          p_time_filter = 'createdToday'
          and p_today_start is not null
          and p_today_end is not null
          and created_at >= p_today_start
          and created_at < p_today_end
        )
      )
  ),
  counted as (
    select
      count(*) as total_count,
      count(*) filter (where outcome_status = 'profit') as profit_count,
      count(*) filter (where outcome_status = 'loss') as loss_count
    from filtered
  )
  select
    total_count,
    profit_count,
    loss_count,
    profit_count + loss_count as opened_count,
    case
      when profit_count + loss_count > 0
        then round((profit_count::numeric / (profit_count + loss_count)) * 100, 2)
      else 0
    end as win_rate,
    case
      when total_count > 0
        then round(((profit_count + loss_count)::numeric / total_count) * 100, 2)
      else 0
    end as open_rate
  from counted;
$$;

create or replace function public.get_recent_10_stats()
returns table (
  total_count bigint,
  profit_count bigint,
  loss_count bigint,
  not_filled_count bigint,
  pending_count bigint,
  opened_count bigint,
  win_rate numeric,
  open_rate numeric
)
language sql
stable
set search_path = public
as $$
  with recent_10 as (
    select outcome_status
    from public.strategies
    order by created_at desc
    limit 10
  ),
  counted as (
    select
      count(*) as total_count,
      count(*) filter (where outcome_status = 'profit') as profit_count,
      count(*) filter (where outcome_status = 'loss') as loss_count,
      count(*) filter (where outcome_status = 'not_filled') as not_filled_count,
      count(*) filter (where outcome_status = 'pending') as pending_count
    from recent_10
  )
  select
    total_count,
    profit_count,
    loss_count,
    not_filled_count,
    pending_count,
    profit_count + loss_count as opened_count,
    case
      when profit_count + loss_count > 0
        then round((profit_count::numeric / (profit_count + loss_count)) * 100, 2)
      else 0
    end as win_rate,
    case
      when total_count > 0
        then round(((profit_count + loss_count)::numeric / total_count) * 100, 2)
      else 0
    end as open_rate
  from counted;
$$;

-- ------------------------------------------------------------
-- 2. 观测日志表
-- ------------------------------------------------------------

create table if not exists public.observation_records (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  items jsonb not null default '[]'::jsonb,

  constraint observation_records_items_not_empty_check
    check (jsonb_array_length(items) > 0)
);

create index if not exists observation_records_created_at_idx
on public.observation_records (created_at desc);

-- ------------------------------------------------------------
-- 3. 公共触发器
-- ------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists strategies_set_updated_at on public.strategies;
create trigger strategies_set_updated_at
before update on public.strategies
for each row
execute function public.set_updated_at();

drop trigger if exists observation_records_set_updated_at on public.observation_records;
create trigger observation_records_set_updated_at
before update on public.observation_records
for each row
execute function public.set_updated_at();

drop function if exists public.set_observation_records_updated_at();

-- ------------------------------------------------------------
-- 4. 登录权限（仅登录用户可读写，未登录无法调用接口）
-- ------------------------------------------------------------

alter table public.strategies enable row level security;
alter table public.observation_records enable row level security;

drop policy if exists "allow anon select strategies" on public.strategies;
drop policy if exists "allow anon insert strategies" on public.strategies;
drop policy if exists "allow anon update strategies" on public.strategies;
drop policy if exists "allow anon delete strategies" on public.strategies;

drop policy if exists "allow authenticated all strategies" on public.strategies;
create policy "allow authenticated all strategies"
on public.strategies
for all
to authenticated
using (true)
with check (true);

drop policy if exists "allow anon select observation_records" on public.observation_records;
drop policy if exists "allow anon insert observation_records" on public.observation_records;
drop policy if exists "allow anon delete observation_records" on public.observation_records;

drop policy if exists "allow authenticated all observation_records" on public.observation_records;
create policy "allow authenticated all observation_records"
on public.observation_records
for all
to authenticated
using (true)
with check (true);

revoke execute on function public.get_strategy_stats(
  text,
  text,
  text,
  text,
  timestamptz,
  timestamptz,
  timestamptz
) from anon;

grant execute on function public.get_strategy_stats(
  text,
  text,
  text,
  text,
  timestamptz,
  timestamptz,
  timestamptz
) to authenticated;

revoke execute on function public.get_recent_10_stats() from anon;
grant execute on function public.get_recent_10_stats() to authenticated;

-- ------------------------------------------------------------
-- 5. 结构升级（表已存在时补字段/约束，不删数据）
-- ------------------------------------------------------------

alter table public.strategies
drop constraint if exists strategies_outcome_status_check;

alter table public.strategies
add constraint strategies_outcome_status_check
check (outcome_status in ('pending', 'profit', 'loss', 'not_filled'));

alter table public.strategies
add column if not exists concessions jsonb not null default '[]'::jsonb;

alter table public.strategies
add column if not exists outcome_remark text not null default '';

alter table public.strategies
add column if not exists grade text not null default '普通';

alter table public.strategies
add column if not exists open_cost_multiplier integer;

alter table public.strategies
add column if not exists open_cost_total numeric;

update public.strategies
set open_cost_total = coalesce(
  nullif(open_cost_total, 0),
  open_cost * greatest(
    case
      when jsonb_typeof(concessions) = 'array' and jsonb_array_length(concessions) > 0
        then jsonb_array_length(concessions)
      else 3
    end,
    1
  ),
  200
)
where open_cost_total is null
  or open_cost_total <= 0;

update public.strategies
set open_cost_multiplier = least(10, greatest(1, round(open_cost_total / 100)::integer))
where open_cost_multiplier is null
  or open_cost_multiplier < 1
  or open_cost_multiplier > 10;

update public.strategies
set open_cost_total = open_cost_multiplier * 100;

alter table public.strategies
alter column open_cost_multiplier set default 2;

alter table public.strategies
alter column open_cost_multiplier set not null;

alter table public.strategies
alter column open_cost_total set default 200;

alter table public.strategies
alter column open_cost_total set not null;

update public.strategies
set grade = case
  when open_cost = 150 or round(open_cost_total) in (500, 1000) then '优质'
  else '普通'
end;

alter table public.strategies
drop constraint if exists strategies_grade_check;

alter table public.strategies
add constraint strategies_grade_check
check (grade in ('优质', '普通'));

alter table public.observation_records
add column if not exists items jsonb not null default '[]'::jsonb;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'observation_records'
      and column_name = 'content'
  ) then
    update public.observation_records
    set items = case
      when content like '%:%' then coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'name', trim(split_part(line, ':', 1)),
              'description', trim(substr(line, strpos(line, ':') + 1))
            )
          )
          from regexp_split_to_table(content, E'\\r?\\n') as legacy(line)
          where length(trim(line)) > 0
            and strpos(line, ':') > 1
        ),
        jsonb_build_array(jsonb_build_object('name', trim(content), 'description', ''))
      )
      else jsonb_build_array(
        jsonb_build_object(
          'name', trim((regexp_split_to_array(content, E'\\r?\\n'))[1]),
          'description', trim(regexp_replace(content, '^[^\r\n]*(\r?\n)?', ''))
        )
      )
    end
    where jsonb_array_length(items) = 0
      and content is not null
      and length(trim(content)) > 0;
  end if;
end $$;

alter table public.observation_records
drop constraint if exists observation_records_content_not_blank_check;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'observation_records'
      and column_name = 'content'
  ) then
    alter table public.observation_records
    alter column content drop not null;
  end if;
end $$;

alter table public.observation_records
drop constraint if exists observation_records_items_not_empty_check;

alter table public.observation_records
add constraint observation_records_items_not_empty_check
check (jsonb_array_length(items) > 0);

alter table public.strategies
drop constraint if exists strategies_positive_values_check;

alter table public.strategies
add constraint strategies_positive_values_check
check (
  input_price > 0
  and input_stop_loss > 0
  and input_price <> input_stop_loss
  and entry_price > 0
  and quantity > 0
  and take_profit_price >= 0
  and stop_loss_price > 0
  and open_cost > 0
  and open_cost_multiplier between 1 and 10
  and open_cost_total > 0
  and price_adjustment_rate >= 0
  and take_profit_r_multiple > 0
  and timeframe_minutes > 0
  and valid_periods > 0
  and duration_minutes > 0
);

alter table public.strategies
drop constraint if exists strategies_take_profit_direction_check;

alter table public.strategies
add constraint strategies_take_profit_direction_check
check (
  (position_side = 'long' and (take_profit_price = 0 or take_profit_price > entry_price))
  or (position_side = 'short' and (take_profit_price = 0 or take_profit_price < entry_price))
);

alter table public.strategies
drop constraint if exists strategies_timeframe_check;

alter table public.strategies
add constraint strategies_timeframe_check
check (timeframe in ('15m', '1h', '4h', '8h', '1d'));

alter table public.strategies
add column if not exists view_mode text;

update public.strategies
set view_mode = 'trend'
where view_mode is null
  or view_mode not in ('trend', 'counter_trend', 'tier_assist', 'fish');

alter table public.strategies
alter column view_mode set default 'trend';

alter table public.strategies
alter column view_mode set not null;

alter table public.strategies
drop constraint if exists strategies_view_mode_check;

alter table public.strategies
add constraint strategies_view_mode_check
check (view_mode in ('trend', 'counter_trend', 'tier_assist', 'fish'));

alter table public.strategies
add column if not exists view_state jsonb;

update public.strategies
set view_state = '{}'::jsonb
where view_state is null;

alter table public.strategies
alter column view_state set default '{}'::jsonb;

alter table public.strategies
alter column view_state set not null;

alter table public.strategies
add column if not exists starred boolean;

update public.strategies
set starred = coalesce(starred, false)
  or coalesce((view_state->>'starred')::boolean, false)
where starred is null
  or (starred = false and coalesce((view_state->>'starred')::boolean, false) = true);

alter table public.strategies
alter column starred set default false;

alter table public.strategies
alter column starred set not null;

create index if not exists strategies_starred_created_at_idx
on public.strategies (starred, created_at desc);

alter table public.strategies
add column if not exists description text not null default '';

-- 旧单允许开始时间留空：start_at / expires_at 成对为空
alter table public.strategies
alter column start_at drop not null;

alter table public.strategies
alter column expires_at drop not null;

alter table public.strategies
drop constraint if exists strategies_time_range_check;

alter table public.strategies
add constraint strategies_time_range_check
check (
  (start_at is null and expires_at is null)
  or (
    start_at is not null
    and expires_at is not null
    and expires_at > start_at
    and expires_at = start_at + duration_minutes * interval '1 minute'
  )
);

-- ------------------------------------------------------------
-- 6. 应用设置（多端同步）
-- unit_cost：单位本金，仅 30 / 50 / 100；每档本金 = 单位本金 × 倍数
-- kelly_ratio：倍数，1–10 的整数，步长 1；每档本金 = 单位本金 × 倍数
-- default_timeframe：前台时间维度默认（15m/1h/4h/8h/1d）
-- developer_mode：开发者模式
-- double_stop_loss：双倍止损开关，多端同步
-- trend_force：旧版趋势力单选（兼容保留）
-- chase_tiers：旧版追模式档位配置（前端已弃用；现按做多/做空固定档位）
-- ------------------------------------------------------------

create table if not exists public.app_settings (
  id text primary key default 'default',
  unit_cost numeric not null default 100,
  kelly_ratio numeric not null default 1,
  default_timeframe text not null default '4h',
  developer_mode boolean not null default false,
  double_stop_loss boolean not null default false,
  trend_force text not null default 'small',
  chase_tiers text not null default 'p20,m20,m50,m80',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint app_settings_unit_cost_check check (unit_cost in (30, 50, 100)),
  constraint app_settings_kelly_ratio_check check (kelly_ratio in (1, 2, 3, 4, 5, 6, 7, 8, 9, 10)),
  constraint app_settings_default_timeframe_check check (default_timeframe in ('15m', '1h', '4h', '8h', '1d')),
  constraint app_settings_trend_force_check check (trend_force in ('small', 'medium', 'large'))
);

alter table public.app_settings
add column if not exists unit_cost numeric;

alter table public.app_settings
add column if not exists kelly_ratio numeric;

alter table public.app_settings
add column if not exists default_timeframe text;

alter table public.app_settings
add column if not exists developer_mode boolean;

alter table public.app_settings
add column if not exists double_stop_loss boolean;

alter table public.app_settings
add column if not exists trend_force text;

alter table public.app_settings
add column if not exists chase_tiers text;

update public.app_settings
set unit_cost = case
  when unit_cost is null or unit_cost <= 0 then 100
  when unit_cost < 40 then 30
  when unit_cost < 75 then 50
  else 100
end
where unit_cost is null or unit_cost not in (30, 50, 100);

update public.app_settings
set kelly_ratio = least(10, greatest(1, round(kelly_ratio)))
where kelly_ratio is null or kelly_ratio not in (1, 2, 3, 4, 5, 6, 7, 8, 9, 10);

update public.app_settings
set default_timeframe = '4h'
where default_timeframe is null or default_timeframe not in ('15m', '1h', '4h', '8h', '1d');

update public.app_settings
set developer_mode = false
where developer_mode is null;

update public.app_settings
set double_stop_loss = false
where double_stop_loss is null;

update public.app_settings
set trend_force = 'small'
where trend_force is null or trend_force not in ('small', 'medium', 'large');

update public.app_settings
set chase_tiers = case trend_force
  when 'small' then 'm20'
  when 'medium' then 'm20'
  when 'large' then 'm20,p20'
  else 'm20'
end
where chase_tiers is null or btrim(chase_tiers) = '';

alter table public.app_settings
alter column unit_cost set default 100;

alter table public.app_settings
alter column kelly_ratio set default 1;

alter table public.app_settings
alter column default_timeframe set default '4h';

alter table public.app_settings
alter column developer_mode set default false;

alter table public.app_settings
alter column double_stop_loss set default false;

alter table public.app_settings
alter column trend_force set default 'small';

alter table public.app_settings
alter column chase_tiers set default 'p20,m20,m50,m80';

alter table public.app_settings
alter column unit_cost set not null;

alter table public.app_settings
alter column kelly_ratio set not null;

alter table public.app_settings
alter column default_timeframe set not null;

alter table public.app_settings
alter column developer_mode set not null;

alter table public.app_settings
alter column double_stop_loss set not null;

alter table public.app_settings
alter column trend_force set not null;

alter table public.app_settings
alter column chase_tiers set not null;

alter table public.app_settings
drop constraint if exists app_settings_unit_cost_positive_check;

alter table public.app_settings
drop constraint if exists app_settings_unit_cost_nonneg_check;

alter table public.app_settings
drop constraint if exists app_settings_unit_cost_check;

alter table public.app_settings
add constraint app_settings_unit_cost_check
check (unit_cost in (30, 50, 100));

alter table public.app_settings
drop constraint if exists app_settings_kelly_ratio_check;

alter table public.app_settings
add constraint app_settings_kelly_ratio_check
check (kelly_ratio in (1, 2, 3, 4, 5, 6, 7, 8, 9, 10));

alter table public.app_settings
drop constraint if exists app_settings_default_timeframe_check;

alter table public.app_settings
add constraint app_settings_default_timeframe_check
check (default_timeframe in ('15m', '1h', '4h', '8h', '1d'));

alter table public.app_settings
drop constraint if exists app_settings_trend_force_check;

alter table public.app_settings
add constraint app_settings_trend_force_check
check (trend_force in ('small', 'medium', 'large'));

insert into public.app_settings (id, unit_cost, kelly_ratio, default_timeframe, developer_mode, double_stop_loss, trend_force, chase_tiers)
values ('default', 100, 1, '4h', false, false, 'small', 'p20,m20,m50,m80')
on conflict (id) do nothing;

drop trigger if exists app_settings_set_updated_at on public.app_settings;
create trigger app_settings_set_updated_at
before update on public.app_settings
for each row
execute function public.set_updated_at();

alter table public.app_settings enable row level security;

drop policy if exists "allow authenticated all app_settings" on public.app_settings;
create policy "allow authenticated all app_settings"
on public.app_settings
for all
to authenticated
using (true)
with check (true);

grant select, insert, update on public.app_settings to authenticated;

notify pgrst, 'reload schema';
