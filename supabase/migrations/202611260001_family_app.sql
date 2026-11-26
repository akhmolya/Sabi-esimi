create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  login text not null unique,
  display_name text not null check (length(trim(display_name)) between 1 and 60),
  relation text not null check (relation in ('mama', 'papa', 'ata', 'aje', 'tate')),
  avatar_url text,
  is_organizer boolean not null default false,
  is_disabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.settings (
  singleton boolean primary key default true check (singleton),
  family_name text not null default 'Ахтанов',
  father_name text not null default 'Ақәділ',
  shortlist_size integer not null default 6 check (shortlist_size between 2 and 20),
  comparisons_per_day integer not null default 10 check (comparisons_per_day between 0 and 100),
  collect_start date not null default date '2026-11-27',
  collect_end date not null default date '2026-12-07',
  shortlist_start date not null default date '2026-12-07',
  shortlist_end date not null default date '2026-12-14',
  final_start date not null default date '2026-12-14',
  final_end date not null default date '2026-12-17',
  runoff_start date not null default date '2026-12-17',
  runoff_end date not null default date '2026-12-20',
  emergency_stage text check (emergency_stage is null or emergency_stage in ('collect', 'shortlist', 'final', 'runoff', 'decision')),
  shortlist_generated_at timestamptz,
  updated_at timestamptz not null default now()
);

insert into public.settings (singleton) values (true) on conflict (singleton) do nothing;

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  for_name text not null check (length(trim(for_name)) between 1 and 60),
  relation text not null check (relation in ('mama', 'papa', 'ata', 'aje', 'tate')),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  used_by uuid references public.profiles(id),
  used_at timestamptz,
  revoked_at timestamptz
);

create table public.names (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 60),
  why text not null check (length(trim(why)) between 1 and 200),
  meaning text check (meaning is null or length(meaning) <= 500),
  author_id uuid not null default auth.uid() references public.profiles(id),
  elo_score numeric not null default 1000,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index names_normalized_unique
  on public.names (lower(regexp_replace(trim(name), '\s+', '', 'g')));

create table public.name_details (
  name_id uuid primary key references public.names(id) on delete cascade,
  nicknames text[] not null default '{}',
  namesakes text[] not null default '{}',
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name_id uuid not null references public.names(id) on delete cascade,
  value integer not null check (value between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name_id)
);

create or replace function public.touch_name_on_rating()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  update public.names set updated_at = now() where id = new.name_id;
  return new;
end;
$$;
create trigger ratings_touch_name after insert or update on public.ratings
for each row execute function public.touch_name_on_rating();

create table public.comparisons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  winner_id uuid not null references public.names(id),
  loser_id uuid not null references public.names(id),
  pair_low_id uuid not null references public.names(id),
  pair_high_id uuid not null references public.names(id),
  compared_on date not null default (timezone('Asia/Almaty', now())::date),
  created_at timestamptz not null default now(),
  check (winner_id <> loser_id),
  check (pair_low_id <> pair_high_id),
  unique (user_id, pair_low_id, pair_high_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  name_id uuid not null references public.names(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 1000),
  edited_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.comment_likes (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

create table public.removal_votes (
  name_id uuid not null references public.names(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (name_id, user_id)
);

create table public.shortlist (
  name_id uuid primary key references public.names(id) on delete cascade,
  score numeric not null,
  created_at timestamptz not null default now()
);

create table public.final_votes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  round integer not null default 1 check (round > 0),
  name_id uuid not null references public.names(id),
  updated_at timestamptz not null default now(),
  unique (user_id, round)
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  event_type text not null,
  name_id uuid references public.names(id) on delete set null,
  text text not null,
  created_at timestamptz not null default now()
);

create index ratings_name_idx on public.ratings(name_id);
create index comments_name_idx on public.comments(name_id, created_at);
create index events_created_idx on public.events(created_at desc);
create index comparisons_user_day_idx on public.comparisons(user_id, compared_on);

create or replace function public.is_active_member()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_disabled = false
  );
$$;

create or replace function public.is_organizer()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_disabled = false and is_organizer = true
  );
$$;

create or replace function public.current_stage()
returns text
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  cfg public.settings%rowtype;
  local_day date := timezone('Asia/Almaty', now())::date;
  tied boolean;
  stage_name text;
begin
  if auth.uid() is not null and not public.is_active_member() then
    raise exception 'inactive_member';
  end if;
  select * into strict cfg from public.settings where singleton = true;
  if cfg.emergency_stage is not null then stage_name := cfg.emergency_stage;
  elsif local_day < cfg.collect_start then stage_name := 'upcoming';
  elsif local_day >= cfg.collect_start and local_day < cfg.collect_end then stage_name := 'collect';
  elsif local_day >= cfg.shortlist_start and local_day < cfg.shortlist_end then stage_name := 'shortlist';
  elsif local_day >= cfg.final_start and local_day < cfg.final_end then stage_name := 'final';
  elsif local_day >= cfg.runoff_start and local_day < cfg.runoff_end then
    select count(*) > 1 into tied from (
      select name_id, count(*) as votes from public.final_votes where round = 1 group by name_id
    ) ranked where votes = (select max(votes) from (
      select count(*) as votes from public.final_votes where round = 1 group by name_id
    ) totals);
    if tied then stage_name := 'runoff'; else stage_name := 'decision'; end if;
  else stage_name := 'decision';
  end if;
  if stage_name in ('final', 'runoff', 'decision') and cfg.shortlist_generated_at is null then
    perform pg_advisory_xact_lock(hashtext('sabige-esim-shortlist'));
    select shortlist_generated_at into cfg.shortlist_generated_at
      from public.settings where singleton = true;
    if cfg.shortlist_generated_at is null then perform public.build_shortlist(); end if;
  end if;
  return stage_name;
end;
$$;

create or replace function public.guard_profile_changes()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null
     and (new.is_organizer is distinct from old.is_organizer or new.is_disabled is distinct from old.is_disabled)
     and not public.is_organizer() then
    raise exception 'profile_role_change_forbidden';
  end if;
  if auth.uid() is not null and new.id is distinct from auth.uid() and not public.is_organizer() then
    raise exception 'profile_owner_change_forbidden';
  end if;
  return new;
end;
$$;
create trigger profiles_guard before update on public.profiles
for each row execute function public.guard_profile_changes();

create or replace function public.add_event(p_type text, p_name_id uuid, p_text text)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.events(actor_id, event_type, name_id, text)
  values (auth.uid(), p_type, p_name_id, p_text);
end;
$$;

create or replace function public.log_name_event()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare author_row public.profiles%rowtype;
begin
  select * into author_row from public.profiles where id = new.author_id;
  insert into public.events(actor_id, event_type, name_id, text)
  values (new.author_id, 'name_added', new.id,
    format('%s · %s жаңа есім ұсынды: %s', author_row.display_name, author_row.relation, new.name));
  return new;
end;
$$;
create trigger names_log_event after insert on public.names
for each row execute function public.log_name_event();

create or replace function public.log_comment_event()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare author_row public.profiles%rowtype; name_text text;
begin
  select * into author_row from public.profiles where id = new.author_id;
  select name into name_text from public.names where id = new.name_id;
  insert into public.events(actor_id, event_type, name_id, text)
  values (new.author_id, 'comment_added', new.name_id,
    format('%s · %s пікір қалдырды: %s', author_row.display_name, author_row.relation, name_text));
  return new;
end;
$$;
create trigger comments_log_event after insert on public.comments
for each row execute function public.log_comment_event();

create or replace function public.get_name_cards()
returns table (
  id uuid, author_id uuid, name text, why text, meaning text, created_at timestamptz,
  author_name text, author_relation text, average_rating numeric,
  rating_count bigint, comment_count bigint, my_rating integer, archived boolean
)
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_active_member() then raise exception 'inactive_member'; end if;
  return query
    select n.id, n.author_id, n.name, n.why, n.meaning, n.created_at,
      p.display_name, p.relation,
      coalesce(round(avg(r.value)::numeric, 1), 0),
      count(distinct r.id),
      (select count(*) from public.comments c where c.name_id = n.id),
      own.value,
      n.archived
    from public.names n
    join public.profiles p on p.id = n.author_id
    left join public.ratings r on r.name_id = n.id
    left join public.ratings own on own.name_id = n.id and own.user_id = auth.uid()
    group by n.id, p.display_name, p.relation, own.value
    order by n.created_at desc;
end;
$$;

create or replace function public.set_rating(p_name_id uuid, p_value integer)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_active_member() then raise exception 'inactive_member'; end if;
  if p_value < 1 or p_value > 5 then raise exception 'rating_out_of_range'; end if;
  if public.current_stage() not in ('collect', 'shortlist') then raise exception 'rating_stage_closed'; end if;
  if exists(select 1 from public.names where id = p_name_id and archived) then raise exception 'name_archived'; end if;
  insert into public.ratings(user_id, name_id, value)
  values (auth.uid(), p_name_id, p_value)
  on conflict (user_id, name_id) do update set value = excluded.value, updated_at = now();
end;
$$;

create or replace function public.add_comment(p_name_id uuid, p_body text)
returns uuid
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare result_id uuid;
begin
  if not public.is_active_member() then raise exception 'inactive_member'; end if;
  if public.current_stage() not in ('collect', 'shortlist') then raise exception 'comment_stage_closed'; end if;
  if exists(select 1 from public.names where id = p_name_id and archived) then raise exception 'name_archived'; end if;
  insert into public.comments(name_id, author_id, body)
  values (p_name_id, auth.uid(), trim(p_body))
  returning id into result_id;
  return result_id;
end;
$$;

create or replace function public.build_shortlist()
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare amount integer;
begin
  select shortlist_size into amount from public.settings where singleton = true;
  delete from public.shortlist;
  insert into public.shortlist(name_id, score)
  with stats as (
    select n.id, n.elo_score,
      coalesce(avg(r.value), 0) as avg_rating,
      count(r.id) as rating_count,
      count(r.id) filter (where r.value = 1) as low_count
    from public.names n left join public.ratings r on r.name_id = n.id
    where n.archived = false
    group by n.id
  ), eligible as (
    select *, (low_count::numeric / nullif(rating_count, 0)) <= 0.5 or rating_count = 0 as passes
    from stats
  ), normalized as (
    select id,
      (0.5 * (case when max(avg_rating) over () = min(avg_rating) over () then 1
        else (avg_rating - min(avg_rating) over ()) / nullif(max(avg_rating) over () - min(avg_rating) over (), 0) end)
       + 0.5 * (case when max(elo_score) over () = min(elo_score) over () then 1
        else (elo_score - min(elo_score) over ()) / nullif(max(elo_score) over () - min(elo_score) over (), 0) end)) as combined
    from eligible where passes
  )
  select id, combined from normalized order by combined desc, id limit amount;
  update public.settings set shortlist_generated_at = now() where singleton = true;
end;
$$;

create or replace function public.next_comparison()
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  amount integer;
  used_count integer;
  first_name jsonb;
  second_name jsonb;
begin
  if not public.is_active_member() then raise exception 'inactive_member'; end if;
  if public.current_stage() <> 'shortlist' then raise exception 'comparison_stage_closed'; end if;
  select comparisons_per_day into amount from public.settings where singleton = true;
  select count(*) into used_count from public.comparisons
   where user_id = auth.uid() and compared_on = timezone('Asia/Almaty', now())::date;
  if used_count >= amount then return jsonb_build_object('remaining', 0, 'names', '[]'::jsonb); end if;
  with candidates as (
    select n.id, n.name, n.elo_score, s.name_id is not null as shortlisted
    from public.names n left join public.shortlist s on s.name_id = n.id
    where n.archived = false and (s.name_id is not null or not exists (select 1 from public.shortlist))
  ), pairs as (
    select a.id as aid, b.id as bid, abs(a.elo_score - b.elo_score) as gap,
      exists (select 1 from public.comparisons c where c.user_id = auth.uid()
        and c.pair_low_id = least(a.id, b.id) and c.pair_high_id = greatest(a.id, b.id)) as seen
    from candidates a join candidates b on a.id < b.id
  )
  select (select to_jsonb(c) from public.get_name_cards() c where c.id = pairs.aid),
         (select to_jsonb(c) from public.get_name_cards() c where c.id = pairs.bid)
  into first_name, second_name from pairs order by seen, gap, random() limit 1;
  return jsonb_build_object(
    'remaining', greatest(amount - used_count, 0),
    'names', case when first_name is null or second_name is null then '[]'::jsonb else jsonb_build_array(first_name, second_name) end
  );
end;
$$;

create or replace function public.record_comparison(p_winner_id uuid, p_loser_id uuid)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  low_id uuid := least(p_winner_id, p_loser_id);
  high_id uuid := greatest(p_winner_id, p_loser_id);
  win_elo numeric;
  lose_elo numeric;
  count_today integer;
  limit_today integer;
begin
  if not public.is_active_member() then raise exception 'inactive_member'; end if;
  if public.current_stage() <> 'shortlist' then raise exception 'comparison_stage_closed'; end if;
  if p_winner_id = p_loser_id then raise exception 'comparison_same_name'; end if;
  if exists(select 1 from public.shortlist)
     and (not exists(select 1 from public.shortlist where name_id = p_winner_id)
       or not exists(select 1 from public.shortlist where name_id = p_loser_id)) then
    raise exception 'comparison_name_not_shortlisted';
  end if;
  select comparisons_per_day into limit_today from public.settings where singleton = true;
  select count(*) into count_today from public.comparisons
    where user_id = auth.uid() and compared_on = timezone('Asia/Almaty', now())::date;
  if count_today >= limit_today then raise exception 'comparison_daily_limit'; end if;
  select elo_score into strict win_elo from public.names where id = p_winner_id and archived = false for update;
  select elo_score into strict lose_elo from public.names where id = p_loser_id and archived = false for update;
  insert into public.comparisons(user_id, winner_id, loser_id, pair_low_id, pair_high_id)
    values(auth.uid(), p_winner_id, p_loser_id, low_id, high_id);
  update public.names set elo_score = elo_score + 24 * (1 - 1 / (1 + power(10, (lose_elo - win_elo) / 400)))
    where id = p_winner_id;
  update public.names set elo_score = elo_score + 24 * (0 - 1 / (1 + power(10, (win_elo - lose_elo) / 400)))
    where id = p_loser_id;
end;
$$;

create or replace function public.vote_to_remove(p_name_id uuid)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare total_members integer; remove_count integer;
begin
  if not public.is_active_member() then raise exception 'inactive_member'; end if;
  insert into public.removal_votes(name_id, user_id) values (p_name_id, auth.uid()) on conflict do nothing;
  select count(*) into total_members from public.profiles where is_disabled = false;
  select count(*) into remove_count from public.removal_votes where name_id = p_name_id;
  if remove_count * 2 > total_members then
    update public.names set archived = true where id = p_name_id;
    delete from public.shortlist where name_id = p_name_id;
  end if;
end;
$$;

create or replace function public.cast_final_vote(p_name_id uuid)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare active_stage text := public.current_stage(); vote_round integer := 1;
begin
  if not public.is_active_member() then raise exception 'inactive_member'; end if;
  if active_stage = 'runoff' then vote_round := 2;
  elsif active_stage <> 'final' then raise exception 'voting_closed'; end if;
  if not exists(select 1 from public.shortlist s join public.names n on n.id = s.name_id
      where s.name_id = p_name_id and n.archived = false)
     and not (vote_round = 2 and exists (
       select 1 from public.final_votes where round = 1 and name_id = p_name_id
         and name_id in (select name_id from public.final_votes group by name_id
           having count(*) = (select max(votes) from (select count(*) as votes from public.final_votes where round = 1 group by name_id) t))
     )) then raise exception 'name_not_in_ballot'; end if;
  insert into public.final_votes(user_id, round, name_id) values(auth.uid(), vote_round, p_name_id)
    on conflict (user_id, round) do update set name_id = excluded.name_id, updated_at = now();
end;
$$;

create or replace function public.get_my_final_vote()
returns jsonb
language sql volatile security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object('name_id', name_id) from public.final_votes
  where user_id = auth.uid() and round = case when public.current_stage() = 'runoff' then 2 else 1 end;
$$;

create or replace function public.get_finalists()
returns jsonb
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_active_member() then raise exception 'inactive_member'; end if;
  if public.current_stage() not in ('final', 'runoff') then raise exception 'final_vote_not_open'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(card) order by s.score desc, card.name)
    from public.shortlist s
    join public.get_name_cards() card on card.id = s.name_id
    where public.current_stage() <> 'runoff'
      or card.id in (
        select f.name_id from public.final_votes f join public.names n on n.id = f.name_id
        where f.round = 1 and n.archived = false
        group by f.name_id having count(*) = (
          select max(votes) from (
            select count(*) as votes from public.final_votes where round = 1 group by name_id
          ) totals
        )
      )
  ), '[]'::jsonb);
end;
$$;

create or replace function public.get_final_summary()
returns jsonb
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare vote_round integer := case when public.current_stage() = 'runoff' then 2 else 1 end;
begin
  if not public.is_active_member() then raise exception 'inactive_member'; end if;
  return jsonb_build_object(
    'count', (select count(distinct user_id) from public.final_votes where round = vote_round),
    'has_voted', exists(select 1 from public.final_votes where user_id = auth.uid() and round = vote_round)
  );
end;
$$;

create or replace function public.get_removal_summary(p_name_id uuid)
returns jsonb
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_active_member() then raise exception 'inactive_member'; end if;
  return jsonb_build_object(
    'votes', (select count(*) from public.removal_votes where name_id = p_name_id),
    'members', (select count(*) from public.profiles where is_disabled = false),
    'voted', exists(select 1 from public.removal_votes where name_id = p_name_id and user_id = auth.uid())
  );
end;
$$;

create or replace function public.add_name_detail(p_name_id uuid, p_kind text, p_value text)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_active_member() then raise exception 'inactive_member'; end if;
  if length(trim(p_value)) not between 1 and 80 then raise exception 'detail_length_invalid'; end if;
  if p_kind not in ('nickname', 'namesake') then raise exception 'detail_kind_invalid'; end if;
  insert into public.name_details(name_id, updated_by) values (p_name_id, auth.uid())
  on conflict (name_id) do nothing;
  if p_kind = 'nickname' then
    if (select cardinality(nicknames) from public.name_details where name_id = p_name_id) >= 40 then
      raise exception 'detail_limit_reached';
    end if;
    update public.name_details set nicknames = array(select distinct unnest(nicknames || trim(p_value))),
      updated_by = auth.uid(), updated_at = now() where name_id = p_name_id;
  else
    if (select cardinality(namesakes) from public.name_details where name_id = p_name_id) >= 40 then
      raise exception 'detail_limit_reached';
    end if;
    update public.name_details set namesakes = array(select distinct unnest(namesakes || trim(p_value))),
      updated_by = auth.uid(), updated_at = now() where name_id = p_name_id;
  end if;
end;
$$;

create or replace function public.get_weekly_rating_stats(p_name_id uuid)
returns table(week_start date, average_rating numeric)
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_active_member() then raise exception 'inactive_member'; end if;
  return query
    select date_trunc('week', r.created_at at time zone 'Asia/Almaty')::date,
      round(avg(r.value)::numeric, 1)
    from public.ratings r where r.name_id = p_name_id
    group by 1 order by 1;
end;
$$;

create or replace function public.get_results()
returns jsonb
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  winner_row jsonb;
  tally_rows jsonb;
  final_round integer;
  leaders integer;
begin
  if not public.is_active_member() then raise exception 'inactive_member'; end if;
  if public.current_stage() <> 'decision' then raise exception 'results_not_ready'; end if;
  select coalesce(max(round), 1) into final_round from public.final_votes;
  select count(*) into leaders from (
    select count(*) as votes from public.final_votes where round = final_round group by name_id
  ) ranked where votes = (select max(votes) from (
    select count(*) as votes from public.final_votes where round = final_round group by name_id
  ) totals);
  if leaders <> 1 then raise exception 'final_vote_tie_unresolved'; end if;
  select to_jsonb(card) into winner_row
  from public.get_name_cards() card
  join (
    select name_id, count(*) as votes from public.final_votes where round = final_round
    group by name_id order by votes desc, name_id limit 1
  ) winner on winner.name_id = card.id;
  select coalesce(jsonb_agg(jsonb_build_object('name_id', name_id, 'votes', votes) order by votes desc, name_id), '[]'::jsonb)
    into tally_rows
  from (
    select name_id, count(*) as votes from public.final_votes where round = final_round group by name_id
  ) tally;
  return jsonb_build_object(
    'winner', winner_row,
    'finalists', tally_rows,
    'name_count', (select count(*) from public.names),
    'rating_count', (select count(*) from public.ratings),
    'comment_count', (select count(*) from public.comments)
  );
end;
$$;

create or replace function public.revoke_invite(p_invite_id uuid)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_organizer() then raise exception 'organizer_required'; end if;
  update public.invites set revoked_at = now()
  where id = p_invite_id and used_at is null and revoked_at is null;
  if not found then raise exception 'invite_not_revocable'; end if;
end;
$$;

create or replace function public.set_participant_status(p_user_id uuid, p_disabled boolean, p_organizer boolean)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_organizer() then raise exception 'organizer_required'; end if;
  if p_user_id = auth.uid() and p_disabled then raise exception 'cannot_disable_self'; end if;
  if p_user_id = auth.uid() and not p_organizer and not exists(
    select 1 from public.profiles where id <> auth.uid() and is_organizer and not is_disabled
  ) then raise exception 'cannot_remove_last_organizer'; end if;
  update public.profiles set is_disabled = p_disabled, is_organizer = p_organizer where id = p_user_id;
  if not found then raise exception 'participant_not_found'; end if;
end;
$$;

create or replace function public.register_profile(
  p_user_id uuid, p_login text, p_display_name text, p_relation text, p_token_hash text, p_bootstrap boolean
)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare invite_row public.invites%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_relation not in ('mama', 'papa', 'ata', 'aje', 'tate') then raise exception 'invalid_relation'; end if;
  if p_bootstrap then
    perform pg_advisory_xact_lock(hashtext('sabige-esim-bootstrap'));
    if exists(select 1 from public.profiles) then raise exception 'bootstrap_closed'; end if;
    insert into public.profiles(id, login, display_name, relation, is_organizer)
      values(p_user_id, p_login, p_display_name, p_relation, true);
    return;
  end if;
  select * into invite_row from public.invites
  where token_hash = p_token_hash and used_at is null and revoked_at is null and expires_at > now()
  for update;
  if not found then raise exception 'invalid_invite'; end if;
  insert into public.profiles(id, login, display_name, relation)
    values(p_user_id, p_login, p_display_name, p_relation);
  update public.invites set used_by = p_user_id, used_at = now() where id = invite_row.id;
end;
$$;

create or replace function public.create_invite(
  p_token_hash text, p_for_name text, p_relation text, p_created_by uuid
)
returns uuid
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare new_id uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'service_role_required'; end if;
  if not exists(select 1 from public.profiles where id = p_created_by and is_organizer and not is_disabled) then
    raise exception 'organizer_required';
  end if;
  insert into public.invites(token_hash, for_name, relation, created_by)
    values(p_token_hash, p_for_name, p_relation, p_created_by) returning id into new_id;
  return new_id;
end;
$$;

create or replace function public.validate_invite(p_token_hash text)
returns table(for_name text, relation text)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select i.for_name, i.relation from public.invites i
  where i.token_hash = p_token_hash and i.used_at is null
    and i.revoked_at is null and i.expires_at > now();
$$;

create or replace function public.update_app_settings(
  p_family_name text, p_father_name text, p_shortlist_size integer, p_comparisons_per_day integer,
  p_collect_start date, p_collect_end date, p_shortlist_start date, p_shortlist_end date,
  p_final_start date, p_final_end date, p_runoff_start date, p_runoff_end date, p_emergency_stage text
)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_organizer() then raise exception 'organizer_required'; end if;
  if length(trim(p_family_name)) not between 1 and 60 or length(trim(p_father_name)) not between 1 and 60 then
    raise exception 'family_name_invalid';
  end if;
  if p_shortlist_size not between 2 and 20 or p_comparisons_per_day not between 0 and 100 then
    raise exception 'limits_invalid';
  end if;
  if not (p_collect_start < p_collect_end
    and p_collect_end = p_shortlist_start and p_shortlist_start < p_shortlist_end
    and p_shortlist_end = p_final_start and p_final_start < p_final_end
    and p_final_end = p_runoff_start and p_runoff_start < p_runoff_end) then
    raise exception 'stage_dates_invalid';
  end if;
  if p_emergency_stage is not null and p_emergency_stage not in ('collect', 'shortlist', 'final', 'runoff', 'decision') then
    raise exception 'emergency_stage_invalid';
  end if;
  update public.settings set family_name = p_family_name, father_name = p_father_name,
    shortlist_size = p_shortlist_size, comparisons_per_day = p_comparisons_per_day,
    collect_start = p_collect_start, collect_end = p_collect_end,
    shortlist_start = p_shortlist_start, shortlist_end = p_shortlist_end,
    final_start = p_final_start, final_end = p_final_end,
    runoff_start = p_runoff_start, runoff_end = p_runoff_end,
    emergency_stage = p_emergency_stage, shortlist_generated_at = null, updated_at = now()
  where singleton = true;
end;
$$;

alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.invites enable row level security;
alter table public.names enable row level security;
alter table public.name_details enable row level security;
alter table public.ratings enable row level security;
alter table public.comparisons enable row level security;
alter table public.comments enable row level security;
alter table public.comment_likes enable row level security;
alter table public.removal_votes enable row level security;
alter table public.shortlist enable row level security;
alter table public.final_votes enable row level security;
alter table public.events enable row level security;

create policy "active members can read profiles" on public.profiles for select to authenticated using (public.is_active_member());
create policy "members update their own profile" on public.profiles for update to authenticated using (id = auth.uid() and public.is_active_member()) with check (id = auth.uid() and public.is_active_member());
create policy "active members can read settings" on public.settings for select to authenticated using (public.is_active_member());
create policy "organizers manage invites" on public.invites for all to authenticated using (public.is_organizer()) with check (public.is_organizer());
create policy "active members read names" on public.names for select to authenticated using (public.is_active_member());
create policy "members add own names" on public.names for insert to authenticated with check (author_id = auth.uid() and public.is_active_member() and public.current_stage() = 'collect');
create policy "authors remove unrated names" on public.names for delete to authenticated using (
  author_id = auth.uid() and public.current_stage() = 'collect' and archived = false
  and not exists (select 1 from public.ratings r where r.name_id = id)
  and not exists (select 1 from public.final_votes v where v.name_id = id)
);
create policy "members read name details" on public.name_details for select to authenticated using (public.is_active_member());
create policy "members see only own ratings" on public.ratings for select to authenticated using (user_id = auth.uid() and public.is_active_member());
create policy "members see own comparisons" on public.comparisons for select to authenticated using (user_id = auth.uid() and public.is_active_member());
create policy "members read comments" on public.comments for select to authenticated using (public.is_active_member());
create policy "members create own comments" on public.comments for insert to authenticated with check (author_id = auth.uid() and public.is_active_member());
create policy "authors edit own comments" on public.comments for update to authenticated using (author_id = auth.uid() and public.is_active_member()) with check (author_id = auth.uid() and public.is_active_member());
create policy "authors delete own comments" on public.comments for delete to authenticated using (author_id = auth.uid() and public.is_active_member());
create policy "members read likes" on public.comment_likes for select to authenticated using (public.is_active_member());
create policy "members like as themselves" on public.comment_likes for insert to authenticated with check (user_id = auth.uid() and public.is_active_member());
create policy "members remove own likes" on public.comment_likes for delete to authenticated using (user_id = auth.uid() and public.is_active_member());
create policy "members see own removal votes" on public.removal_votes for select to authenticated using (user_id = auth.uid() and public.is_active_member());
create policy "members read shortlist" on public.shortlist for select to authenticated using (public.is_active_member());
create policy "members read own final vote" on public.final_votes for select to authenticated using (user_id = auth.uid() and public.is_active_member());
create policy "active members read events" on public.events for select to authenticated using (public.is_active_member());

revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles, public.settings, public.names, public.name_details,
  public.comments, public.comment_likes, public.shortlist, public.events to authenticated;
grant update (display_name, relation, avatar_url) on public.profiles to authenticated;
grant update (body, edited_at) on public.comments to authenticated;
grant insert (name, why, meaning, author_id) on public.names to authenticated;
grant delete on public.names to authenticated;
grant select on public.ratings, public.comparisons, public.removal_votes, public.final_votes to authenticated;
grant delete on public.comments to authenticated;
grant select on public.name_details to authenticated;
grant select on public.settings to authenticated;
grant select, insert, update, delete on public.invites to authenticated;
grant select, insert, update, delete on public.comment_likes to authenticated;

revoke all on function public.is_active_member() from public, anon;
revoke all on function public.is_organizer() from public, anon;
revoke all on function public.guard_profile_changes() from public, anon, authenticated;
revoke all on function public.add_event(text, uuid, text) from public, anon, authenticated;
revoke all on function public.log_name_event() from public, anon, authenticated;
revoke all on function public.log_comment_event() from public, anon, authenticated;
revoke all on function public.touch_name_on_rating() from public, anon, authenticated;
revoke all on function public.build_shortlist() from public, anon, authenticated;
revoke all on function public.current_stage() from public, anon;
revoke all on function public.get_name_cards() from public, anon;
revoke all on function public.set_rating(uuid, integer) from public, anon;
revoke all on function public.add_comment(uuid, text) from public, anon;
revoke all on function public.build_shortlist() from public, anon;
revoke all on function public.next_comparison() from public, anon;
revoke all on function public.record_comparison(uuid, uuid) from public, anon;
revoke all on function public.vote_to_remove(uuid) from public, anon;
revoke all on function public.cast_final_vote(uuid) from public, anon;
revoke all on function public.get_my_final_vote() from public, anon;
revoke all on function public.get_finalists() from public, anon;
revoke all on function public.get_final_summary() from public, anon;
revoke all on function public.get_removal_summary(uuid) from public, anon;
revoke all on function public.add_name_detail(uuid, text, text) from public, anon;
revoke all on function public.get_weekly_rating_stats(uuid) from public, anon;
revoke all on function public.get_results() from public, anon;
revoke all on function public.revoke_invite(uuid) from public, anon;
revoke all on function public.set_participant_status(uuid, boolean, boolean) from public, anon;
revoke all on function public.register_profile(uuid, text, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.create_invite(text, text, text, uuid) from public, anon, authenticated;
revoke all on function public.validate_invite(text) from public, anon, authenticated;
revoke all on function public.update_app_settings(text, text, integer, integer, date, date, date, date, date, date, date, date, text) from public, anon;

grant execute on function public.current_stage() to authenticated;
grant execute on function public.is_active_member() to authenticated;
grant execute on function public.is_organizer() to authenticated;
grant execute on function public.get_name_cards() to authenticated;
grant execute on function public.set_rating(uuid, integer) to authenticated;
grant execute on function public.add_comment(uuid, text) to authenticated;
grant execute on function public.next_comparison() to authenticated;
grant execute on function public.record_comparison(uuid, uuid) to authenticated;
grant execute on function public.vote_to_remove(uuid) to authenticated;
grant execute on function public.cast_final_vote(uuid) to authenticated;
grant execute on function public.get_my_final_vote() to authenticated;
grant execute on function public.get_finalists() to authenticated;
grant execute on function public.get_final_summary() to authenticated;
grant execute on function public.get_removal_summary(uuid) to authenticated;
grant execute on function public.add_name_detail(uuid, text, text) to authenticated;
grant execute on function public.get_weekly_rating_stats(uuid) to authenticated;
grant execute on function public.get_results() to authenticated;
grant execute on function public.revoke_invite(uuid) to authenticated;
grant execute on function public.set_participant_status(uuid, boolean, boolean) to authenticated;
grant execute on function public.register_profile(uuid, text, text, text, text, boolean) to service_role;
grant execute on function public.create_invite(text, text, text, uuid) to service_role;
grant execute on function public.validate_invite(text) to service_role;
grant execute on function public.update_app_settings(text, text, integer, integer, date, date, date, date, date, date, date, date, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 10485760, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do update set public = false, file_size_limit = 10485760;

create policy "active members can view avatars" on storage.objects for select to authenticated
using (bucket_id = 'avatars' and public.is_active_member());
create policy "members manage their own avatar" on storage.objects for insert to authenticated
with check (bucket_id = 'avatars' and name = 'avatars/' || auth.uid()::text || '.jpg' and public.is_active_member());
create policy "members update their own avatar" on storage.objects for update to authenticated
using (bucket_id = 'avatars' and name = 'avatars/' || auth.uid()::text || '.jpg' and public.is_active_member())
with check (bucket_id = 'avatars' and name = 'avatars/' || auth.uid()::text || '.jpg' and public.is_active_member());
create policy "members delete their own avatar" on storage.objects for delete to authenticated
using (bucket_id = 'avatars' and name = 'avatars/' || auth.uid()::text || '.jpg' and public.is_active_member());

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'names'
  ) then
    alter publication supabase_realtime add table public.names;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'events'
  ) then
    alter publication supabase_realtime add table public.events;
  end if;
end $$;
