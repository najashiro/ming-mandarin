begin;

-- Sólo se consulta si el perfil es invitado. El rol de la aplicación no
-- necesita permisos de lectura sobre correos ni otros datos de auth.users.
create schema if not exists ming_private;
revoke all on schema ming_private from public, anon, authenticated;
grant usage on schema ming_private to service_role;

create function ming_private.is_guest_profile(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select u.is_anonymous from auth.users u where u.id = p_id;
$$;
revoke all on function ming_private.is_guest_profile(uuid) from public, anon, authenticated;
grant execute on function ming_private.is_guest_profile(uuid) to service_role;

create function public.admin_profile_directory(
  p_search text, p_status text, p_order text, p_page integer, p_viewer uuid, p_hide_self boolean
) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  today date := (current_timestamp at time zone 'America/Lima')::date;
  page_size constant integer := 20;
  result jsonb;
begin
  if p_search is null or length(p_search) > 40 or p_page is null or p_page not between 1 and 1000000
    or p_viewer is null or p_hide_self is null
    or p_order is null or p_order not in ('newest','recent','xp','frequency','name')
    or p_status is null or p_status not in ('all','active','inactive','empty') then
    raise exception 'directory_filter_invalid';
  end if;

  with games as materialized (
    -- Sólo sesiones con cuenta explícita. Jamás unir identificadores de navegador.
    select s.user_id, e.occurred_at as moment, split_part(e.content_id, ':', 1) as game
    from public.analytics_sessions s join public.analytics_events e on e.session_id = s.id
    where s.user_id is not null and s.traffic not in ('bot','test')
      and e.event_type in ('game_started','game_completed')
    union all
    select user_id, played_at, game_id from public.time_game_scores
  ), activity as (
    select user_id, created_at as moment from public.practice_attempts
    union all select user_id, created_at from public.hanzi_attempts
    union all select user_id, last_seen_at from public.user_mastery where exposures > 0
    union all select user_id, started_at from public.exam_sessions
    union all select user_id, created_at from public.exam_attempts
    union all select user_id, moment from games
  ), by_day as (
    select user_id, (moment at time zone 'America/Lima')::date as day, max(moment) as last_at
    from activity where moment <= current_timestamp group by 1, 2
  ), usage as (
    select user_id, max(last_at) as last_at,
      array_agg(today-day order by day) filter (where day >= today-29) as days
    from by_day group by user_id
  ), directory as materialized (
    select p.id, p.display_name, p.created_at, p.xp, p.streak, u.last_at, coalesce(u.days, '{}') as days,
      case when u.last_at is null then 'empty'
        when (u.last_at at time zone 'America/Lima')::date >= today-6 then 'active'
        else 'inactive' end as status
    from public.profiles p left join usage u on u.user_id = p.id
    where not p_hide_self or p.id <> p_viewer
  ), matching as materialized (
    select * from directory
    where (p_status = 'all' or status = p_status) and
      strpos(translate(lower(display_name),'áéíóúü','aeiouu'),translate(lower(trim(p_search)),'áéíóúü','aeiouu')) > 0
  ), selected as materialized (
    select *, row_number() over (order by
      case when p_order = 'recent' then last_at end desc nulls last,
      case when p_order = 'xp' then xp end desc,
      case when p_order = 'frequency' then cardinality(days) end desc,
      case when p_order = 'name' then lower(display_name) end,
      created_at desc, id) as position
    from matching order by position limit page_size offset (p_page - 1)*page_size
  ), practice as (
    select a.user_id, count(*) as attempts, count(*) filter (where a.correct) as correct,
      array_agg(distinct a.exercise_id) as exercises
    from public.practice_attempts a join selected p on p.id = a.user_id group by 1
  ), characters as (
    select a.user_id, count(*) as attempts, count(*) filter (where a.completed) as completed
    from public.hanzi_attempts a join selected p on p.id = a.user_id group by 1
  ), exams as (
    select a.user_id, count(*) as attempts, max(a.score) as best
    from public.exam_attempts a join selected p on p.id = a.user_id group by 1
  ), entries as (
    select p.position, jsonb_build_object(
      'name', p.display_name, 'self', p.id = p_viewer, 'guest', ming_private.is_guest_profile(p.id),
      'createdAt', p.created_at, 'lastAt', p.last_at, 'days', p.days, 'status', p.status,
      'xp', p.xp, 'streak', p.streak,
      'attempts', coalesce(a.attempts,0), 'correct', coalesce(a.correct,0),
      'hanzi', coalesce(h.attempts,0), 'completed', coalesce(h.completed,0),
      'exams', coalesce(x.attempts,0), 'best', x.best, 'exerciseIds', coalesce(a.exercises,'{}'),
      'scopes', array(select distinct s.lesson_id from public.exam_sessions s where s.user_id = p.id),
      'gameIds', array(select distinct g.game from games g where g.user_id = p.id and g.game <> '')
    ) as entry
    from selected p
    left join practice a on a.user_id = p.id left join characters h on h.user_id = p.id
    left join exams x on x.user_id = p.id
  )
  select jsonb_build_object(
    'today', today, 'total', count(*),
    'newProfiles', count(*) filter (where (created_at at time zone 'America/Lima')::date >= today-6),
    'active', count(*) filter (where status = 'active'),
    'returning', count(*) filter (where cardinality(days) > 1),
    'matches', (select count(*) from matching), 'pageSize', page_size,
    'rows', coalesce((select jsonb_agg(entry order by position) from entries),'[]'::jsonb)
  ) into result from directory;
  return result;
end;
$$;
revoke all on function public.admin_profile_directory(text,text,text,integer,uuid,boolean) from public, anon, authenticated;
grant execute on function public.admin_profile_directory(text,text,text,integer,uuid,boolean) to service_role;
notify pgrst, 'reload schema';
commit;
