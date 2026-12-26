-- Los datos anteriores no tienen una procedencia verificable. Conservarlos
-- como históricos sin atribuirlos a visitantes externos ni a visitas propias.
begin;

alter table public.analytics_sessions
  add column traffic text not null default 'legacy'
    check (traffic in ('legacy', 'external', 'own', 'bot', 'test'));

alter table public.analytics_daily
  add column traffic text not null default 'legacy'
    check (traffic in ('legacy', 'external', 'own', 'bot', 'test')),
  drop constraint analytics_daily_pkey,
  add primary key (day, traffic, visitor_key);

alter table public.analytics_daily_content
  add column traffic text not null default 'legacy'
    check (traffic in ('legacy', 'external', 'own', 'bot', 'test')),
  drop constraint analytics_daily_content_pkey,
  add primary key (day, traffic, lesson_id, module, route, content_id);

-- Distribuciones independientes. No hay identificadores ni referencias a
-- sesiones y tampoco se conservan combinaciones de las siete dimensiones.
create table public.analytics_dimensions_daily (
  day date not null,
  traffic text not null check (traffic in ('external', 'own', 'bot', 'test')),
  dimension text not null check (dimension in ('country', 'region', 'city', 'device', 'os', 'browser', 'source')),
  value text not null check (char_length(value) <= 80),
  sessions integer not null check (sessions > 0),
  primary key (day, traffic, dimension, value)
);

alter table public.analytics_dimensions_daily enable row level security;
revoke all on public.analytics_dimensions_daily from public, anon, authenticated;

-- Las funciones usan los permisos de la clave de servicio. Las tablas y la
-- secuencia existentes ya tienen restringidos los roles web desde 0005.
grant select, insert, update on public.analytics_sessions, public.analytics_daily,
  public.analytics_daily_content, public.analytics_dimensions_daily to service_role;
grant insert on public.analytics_events to service_role;
grant usage on sequence public.analytics_events_id_seq to service_role;

create or replace function public.record_analytics_activity_v2(
  p_session_id uuid,
  p_visitor_key text,
  p_user_id uuid,
  p_anonymous_id uuid,
  p_event_type text,
  p_route text,
  p_lesson_id text,
  p_module text,
  p_content_id text,
  p_active_seconds integer,
  p_correct boolean,
  p_traffic text,
  p_dimensions jsonb
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_day date := (current_timestamp at time zone 'America/Lima')::date;
  v_new_session integer;
  v_page_view integer := case when p_event_type = 'page_view' then 1 else 0 end;
  v_meaningful integer := case when p_event_type <> 'heartbeat' then 1 else 0 end;
begin
  if p_traffic is null or p_traffic not in ('legacy', 'external', 'own', 'bot', 'test') then
    raise exception 'analytics_traffic_invalid';
  end if;
  if p_event_type is null or p_event_type not in ('page_view', 'heartbeat', 'exercise_completed', 'hanzi_practiced', 'game_started', 'game_completed', 'exam_started', 'exam_completed') then
    raise exception 'analytics_event_invalid';
  end if;
  p_active_seconds := case when p_event_type = 'heartbeat' then greatest(0, least(coalesce(p_active_seconds, 0), 60)) else 0 end;
  p_route := left(coalesce(p_route, '/'), 300);
  p_lesson_id := left(coalesce(p_lesson_id, ''), 40);
  p_module := left(coalesce(p_module, 'other'), 60);
  p_content_id := left(coalesce(p_content_id, ''), 120);

  -- Solo la transacción que crea la sesión cuenta su inicio, aun si dos
  -- eventos llegan a la vez o si hay actividad a ambos lados de medianoche.
  insert into public.analytics_sessions (
    id, traffic, visitor_key, user_id, anonymous_id, active_seconds, page_views, event_count
  ) values (
    p_session_id, p_traffic, p_visitor_key, p_user_id, p_anonymous_id, p_active_seconds, v_page_view, v_meaningful
  ) on conflict (id) do nothing;
  get diagnostics v_new_session = row_count;

  if v_new_session = 0 then
    -- La verificación y el incremento se hacen bajo el mismo bloqueo.
    -- El cliente anterior conservaba la identidad inicial tras iniciar sesión.
    update public.analytics_sessions as s set
      last_seen_at = greatest(s.last_seen_at, now()),
      active_seconds = s.active_seconds + p_active_seconds,
      page_views = s.page_views + v_page_view,
      event_count = s.event_count + v_meaningful
    where s.id = p_session_id and s.traffic = p_traffic
      and (p_traffic = 'legacy' or (
        s.visitor_key = p_visitor_key
        and s.user_id is not distinct from p_user_id
        and s.anonymous_id is not distinct from p_anonymous_id
      ))
    returning s.visitor_key, s.user_id, s.anonymous_id
      into p_visitor_key, p_user_id, p_anonymous_id;
    if not found then
      raise exception 'analytics_session_mismatch';
    end if;
  end if;

  insert into public.analytics_daily as d (
    day, traffic, visitor_key, user_id, anonymous_id, sessions, active_seconds, page_views, exercises,
    correct_answers, incorrect_answers, hanzi_practiced, games_started, games_completed, exams_started, exams_completed
  ) values (
    v_day, p_traffic, p_visitor_key, p_user_id, p_anonymous_id, v_new_session, p_active_seconds,
    v_page_view,
    case when p_event_type = 'exercise_completed' then 1 else 0 end,
    case when p_event_type = 'exercise_completed' and p_correct is true then 1 else 0 end,
    case when p_event_type = 'exercise_completed' and p_correct is false then 1 else 0 end,
    case when p_event_type = 'hanzi_practiced' then 1 else 0 end,
    case when p_event_type = 'game_started' then 1 else 0 end,
    case when p_event_type = 'game_completed' then 1 else 0 end,
    case when p_event_type = 'exam_started' then 1 else 0 end,
    case when p_event_type = 'exam_completed' then 1 else 0 end
  ) on conflict (day, traffic, visitor_key) do update set
    sessions = d.sessions + excluded.sessions, active_seconds = d.active_seconds + excluded.active_seconds,
    page_views = d.page_views + excluded.page_views, exercises = d.exercises + excluded.exercises,
    correct_answers = d.correct_answers + excluded.correct_answers, incorrect_answers = d.incorrect_answers + excluded.incorrect_answers,
    hanzi_practiced = d.hanzi_practiced + excluded.hanzi_practiced, games_started = d.games_started + excluded.games_started,
    games_completed = d.games_completed + excluded.games_completed, exams_started = d.exams_started + excluded.exams_started,
    exams_completed = d.exams_completed + excluded.exams_completed, updated_at = now()
  where d.user_id is not distinct from excluded.user_id
    and d.anonymous_id is not distinct from excluded.anonymous_id;
  if not found then
    raise exception 'analytics_visitor_mismatch';
  end if;

  insert into public.analytics_daily_content as c (
    day, traffic, lesson_id, module, route, content_id, active_seconds, page_views, events, exercises,
    correct_answers, incorrect_answers, hanzi_practiced, games_started, games_completed, exams_started, exams_completed
  ) values (
    v_day, p_traffic, p_lesson_id, p_module, p_route, p_content_id, p_active_seconds,
    v_page_view, v_meaningful,
    case when p_event_type = 'exercise_completed' then 1 else 0 end,
    case when p_event_type = 'exercise_completed' and p_correct is true then 1 else 0 end,
    case when p_event_type = 'exercise_completed' and p_correct is false then 1 else 0 end,
    case when p_event_type = 'hanzi_practiced' then 1 else 0 end,
    case when p_event_type = 'game_started' then 1 else 0 end,
    case when p_event_type = 'game_completed' then 1 else 0 end,
    case when p_event_type = 'exam_started' then 1 else 0 end,
    case when p_event_type = 'exam_completed' then 1 else 0 end
  ) on conflict (day, traffic, lesson_id, module, route, content_id) do update set
    active_seconds = c.active_seconds + excluded.active_seconds, page_views = c.page_views + excluded.page_views,
    events = c.events + excluded.events, exercises = c.exercises + excluded.exercises,
    correct_answers = c.correct_answers + excluded.correct_answers, incorrect_answers = c.incorrect_answers + excluded.incorrect_answers,
    hanzi_practiced = c.hanzi_practiced + excluded.hanzi_practiced, games_started = c.games_started + excluded.games_started,
    games_completed = c.games_completed + excluded.games_completed, exams_started = c.exams_started + excluded.exams_started,
    exams_completed = c.exams_completed + excluded.exams_completed, updated_at = now();

  if v_new_session = 1 and p_traffic <> 'legacy' then
    -- El servidor entrega categorías normalizadas. Una dimensión ausente,
    -- no textual o con apariencia de dirección se cuenta como desconocida.
    -- El orden estable evita tomar bloqueos de agregados en orden opuesto.
    insert into public.analytics_dimensions_daily as a (day, traffic, dimension, value, sessions)
    select v_day, p_traffic, k.name,
      case when jsonb_typeof(p_dimensions -> k.name) = 'string'
        and char_length(label.val) <= 80
        and label.val !~ '[[:cntrl:]@:/?&=#{}]'
        and label.val !~ '([0-9]{1,3}[.]){3}[0-9]{1,3}'
        then label.val else '' end,
      1
    from unnest(array['country', 'region', 'city', 'device', 'os', 'browser', 'source']) as k(name)
    cross join lateral (select btrim(p_dimensions ->> k.name) as val) as label
    order by k.name
    on conflict (day, traffic, dimension, value) do update set
      sessions = a.sessions + excluded.sessions;
  end if;

  if p_event_type <> 'heartbeat' then
    insert into public.analytics_events (session_id, event_type, route, lesson_id, module, content_id, correct)
    values (p_session_id, p_event_type, p_route, p_lesson_id, p_module, p_content_id, p_correct);
  end if;
end;
$$;

-- Durante la transición, las versiones antiguas siguen usando esta firma y
-- el resumen admin_analytics_dashboard original sigue leyendo todos los datos.
create or replace function public.record_analytics_activity(
  p_session_id uuid,
  p_visitor_key text,
  p_user_id uuid,
  p_anonymous_id uuid,
  p_event_type text,
  p_route text,
  p_lesson_id text,
  p_module text,
  p_content_id text,
  p_active_seconds integer,
  p_correct boolean
) returns void
language sql
security invoker
set search_path = ''
as $$
  select public.record_analytics_activity_v2(
    p_session_id, p_visitor_key, p_user_id, p_anonymous_id, p_event_type,
    p_route, p_lesson_id, p_module, p_content_id, p_active_seconds, p_correct,
    'legacy', null::jsonb
  );
$$;

revoke all on function public.record_analytics_activity_v2(uuid, text, uuid, uuid, text, text, text, text, text, integer, boolean, text, jsonb) from public, anon, authenticated;
revoke all on function public.record_analytics_activity(uuid, text, uuid, uuid, text, text, text, text, text, integer, boolean) from public, anon, authenticated;
grant execute on function public.record_analytics_activity_v2(uuid, text, uuid, uuid, text, text, text, text, text, integer, boolean, text, jsonb) to service_role;
grant execute on function public.record_analytics_activity(uuid, text, uuid, uuid, text, text, text, text, text, integer, boolean) to service_role;

notify pgrst, 'reload schema';
commit;
