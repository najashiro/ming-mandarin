begin;
-- El panel recibe solo resúmenes. El primer día de práctica se calcula sobre el
-- historial disponible del segmento, no sobre la primera visita del periodo.
create index if not exists analytics_sessions_period_idx on public.analytics_sessions(started_at, traffic);
create index if not exists analytics_events_journey_idx on public.analytics_events(session_id, id);
create index if not exists analytics_practice_days_idx on public.analytics_daily(visitor_key, day, traffic)
  where exercises + hanzi_practiced + exams_completed > 0;

grant select on public.analytics_sessions, public.analytics_events, public.analytics_daily,
  public.analytics_daily_content, public.analytics_dimensions_daily to service_role;

create or replace function public.admin_analytics_dashboard_v2(p_days integer, p_traffic text)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  today date := (current_timestamp at time zone 'America/Lima')::date;
  first_day date;
  segment text := p_traffic;
  result jsonb;
begin
  if p_days is null or p_days not in (1,7,30,90) or segment is null or
     segment not in ('auto','all','own','external','test','bot','legacy') then
    raise exception 'analytics_filter_invalid';
  end if;
  first_day := today - p_days + 1;
  if segment = 'auto' then
    segment := case when exists (select 1 from public.analytics_daily
      where day between first_day and today and traffic <> 'legacy') then 'external' else 'all' end;
  end if;

  with period_sessions as materialized (
    select id, traffic, active_seconds, (started_at at time zone 'America/Lima')::date as day
    from public.analytics_sessions
    where started_at >= (first_day::timestamp at time zone 'America/Lima')
      and started_at < ((today+1)::timestamp at time zone 'America/Lima')
  ), sessions as materialized (
    select * from period_sessions where segment = 'all' or traffic = segment
  ), daily as materialized (
    select *, exercises + hanzi_practiced + exams_completed > 0 as practiced
    from public.analytics_daily
    where day between first_day and today and (segment = 'all' or traffic = segment)
  ), visitors as (
    select visitor_key, count(distinct day) as days, bool_or(practiced) as practiced,
      bool_or(user_id is not null) as signed_in from daily group by visitor_key
  ), history as materialized (
    select distinct visitor_key, day from public.analytics_daily
    where exercises + hanzi_practiced + exams_completed > 0 and day <= today
      and (segment = 'all' or traffic = segment)
  ), starts as (
    select visitor_key, min(day) as first_practice from history group by visitor_key
  ), cohorts as (
    -- Una cohorte por ventana. Solo días cerrados en Lima, incluso para el corte de hoy.
    select w.n, f.visitor_key, bool_or(h.day is not null) as returned
    from (values (7),(30)) w(n)
    left join starts f on f.first_practice between first_day - w.n - 1 and today - w.n - 1
    left join history h on h.visitor_key = f.visitor_key
      and h.day between f.first_practice + 1 and f.first_practice + w.n
    group by w.n, f.visitor_key
  ), cohort_counts as (
    select n, count(visitor_key) as eligible, count(*) filter (where returned) as returned,
      (first_day - n - 1)::text as since, (today - n - 1)::text as until
    from cohorts group by n
  ), content as materialized (
    select * from public.analytics_daily_content
    where day between first_day and today and (segment = 'all' or traffic = segment)
  ), dimension_totals as (
    select dimension, value, sum(sessions) as sessions from public.analytics_dimensions_daily
    where day between first_day and today and (segment = 'all' or traffic = segment)
    group by dimension, value
  ), grouped_dimensions as (
    select dimension, case when dimension in ('region','city') and sessions < 5 and value <> ''
      then 'Otras ubicaciones' else value end as bucket, sum(sessions) as sessions
    from dimension_totals group by 1,2
  ), journey as (
    -- Todas las etapas se refieren a sesiones iniciadas en el periodo.
    -- Una primera entrada directa a una lección cuenta en los dos primeros pasos.
    select e.session_id, min(e.id) filter (where event_type='page_view') as first_view,
      min(e.id) filter (where event_type='page_view' and (lesson_id<>'' or module in ('games','exam','exams','hanzi','practice'))) as study_view,
      max(e.id) filter (where event_type in ('exercise_completed','hanzi_practiced','exam_completed')) as last_practice
    from public.analytics_events e join sessions s on s.id = e.session_id group by e.session_id
  ), daily_totals as (
    select day, count(distinct visitor_key) as visitors,
      count(distinct visitor_key) filter(where practiced) as practicing,
      sum(active_seconds) as seconds, sum(exercises) as exercises from daily group by day
  ), session_totals as (
    select day, count(*) as sessions from sessions group by day
  ), trend as (
    select (first_day+i)::text as day, coalesce(d.visitors,0) as visitors,
      coalesce(d.practicing,0) as practicing, coalesce(s.sessions,0) as sessions,
      coalesce(d.seconds,0) as "activeSeconds", coalesce(d.exercises,0) as exercises
    from generate_series(0,p_days-1) i left join daily_totals d on d.day = first_day+i
      left join session_totals s on s.day = first_day+i
  )
  select jsonb_build_object(
    'traffic',segment,'since',first_day,'until',today,
    'counts',coalesce((select jsonb_object_agg(traffic,n) from (
      select traffic,count(*) n from period_sessions group by traffic) x),'{}'::jsonb),
    'kpis',(select jsonb_build_object(
      'visitors',count(*),'activeUsers',count(*) filter(where signed_in),
      'practicing',count(*) filter(where practiced),'returning',count(*) filter(where days>=2),
      'frequency',jsonb_build_array(count(*) filter(where days=1),count(*) filter(where days between 2 and 3),
         count(*) filter(where days between 4 and 7),count(*) filter(where days>=8))) from visitors)
      || (select jsonb_build_object('sessions',count(*),'zeroTime',count(*) filter(where active_seconds=0),
        'avgSessionSeconds',coalesce(round(avg(active_seconds)),0),
        'medianSessionSeconds',coalesce(percentile_disc(0.5) within group(order by active_seconds),0)) from sessions)
      || (select jsonb_build_object('activeSeconds',coalesce(sum(active_seconds),0),
        'pageViews',coalesce(sum(page_views),0),'exercises',coalesce(sum(exercises),0),
        'correctAnswers',coalesce(sum(correct_answers),0),'incorrectAnswers',coalesce(sum(incorrect_answers),0)) from daily),
    'retention',(select jsonb_agg(to_jsonb(x) order by n) from cohort_counts x),
    'funnel',(select jsonb_build_array(count(first_view),count(study_view),
      count(*) filter(where last_practice > study_view)) from journey),
    'dimensions',coalesce((select jsonb_agg(jsonb_build_object('dimension',dimension,'value',bucket,'sessions',sessions)
      order by dimension,sessions desc,bucket) from grouped_dimensions),'[]'::jsonb),
    'trend',(select jsonb_agg(to_jsonb(x) order by day) from trend x),
    'lessons',coalesce((select jsonb_agg(to_jsonb(x) order by "activeSeconds" desc, id) from (
      select lesson_id as id, sum(active_seconds) as "activeSeconds", sum(page_views) as "pageViews",
        sum(exercises) as exercises, sum(correct_answers) as "correctAnswers",
        sum(incorrect_answers) as "incorrectAnswers", sum(hanzi_practiced) as hanzi
      from content where lesson_id <> '' group by lesson_id
    ) x),'[]'::jsonb),
    'modules',coalesce((select jsonb_agg(to_jsonb(x) order by "activeSeconds" desc, id) from (
      select module as id, sum(active_seconds) as "activeSeconds", sum(page_views) as "pageViews", sum(exercises) as exercises
      from content group by module order by 2 desc,1 limit 15
    ) x),'[]'::jsonb),
    'content',coalesce((select jsonb_agg(to_jsonb(x) order by "activeSeconds" desc, "pageViews" desc) from (
      select module, case when route like '/ensayo/%' then '/ensayo' else route end as route,
        sum(active_seconds) as "activeSeconds", sum(page_views) as "pageViews", sum(events) as events
      from content group by 1,2 order by 3 desc,4 desc limit 12
    ) x),'[]'::jsonb),
    'games',coalesce((select jsonb_agg(to_jsonb(x) order by started desc,id) from (
      select content_id as id, sum(games_started) as started, sum(games_completed) as completed
      from content where content_id <> '' and (games_started > 0 or games_completed > 0)
      group by content_id order by 2 desc,1 limit 20
    ) x),'[]'::jsonb),
    'hanzi',coalesce((select jsonb_agg(to_jsonb(x) order by practiced desc,id) from (
      select content_id as id, sum(hanzi_practiced) as practiced from content
      where content_id <> '' and hanzi_practiced > 0 group by content_id order by 2 desc,1 limit 12
    ) x),'[]'::jsonb),
    'exams',coalesce((select jsonb_agg(to_jsonb(x) order by started desc,id) from (
      select content_id as id, sum(exams_started) as started, sum(exams_completed) as completed
      from content where content_id <> '' and (exams_started > 0 or exams_completed > 0)
      group by content_id order by 2 desc,1 limit 12
    ) x),'[]'::jsonb)
  ) into result;
  return result;
end;
$$;
revoke all on function public.admin_analytics_dashboard_v2(integer,text) from public,anon,authenticated;
grant execute on function public.admin_analytics_dashboard_v2(integer,text) to service_role;

notify pgrst, 'reload schema';
commit;
