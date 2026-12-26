-- Solo para un clúster PostgreSQL local desechable, sin roles ni datos previos.
-- Desde la raíz, apuntando a ese clúster: psql -X -v ON_ERROR_STOP=1 -f supabase/tests/admin_users.sql
-- También se puede ejecutar en memoria desde la raíz con @electric-sql/pglite instalado:
-- node --input-type=module <<'JS'
-- import { PGlite } from '@electric-sql/pglite'
-- import { readFileSync } from 'node:fs'
-- const db = new PGlite()
-- const read = file => readFileSync('supabase/' + file, 'utf8')
-- const test = read('tests/admin_users.sql').replace(/^\\ir .*$/m, () => read('migrations/0017_admin_users.sql'))
-- try { await db.exec(test) } finally { await db.close() }
-- JS
-- El esquema mínimo y los roles se descartan al cerrar el clúster de pruebas.
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users (id uuid primary key, is_anonymous boolean, email text, raw_user_meta_data jsonb);
create table public.profiles (
  id uuid primary key references auth.users, display_name text, created_at timestamptz, xp integer, streak integer
);
create table public.practice_attempts (user_id uuid, created_at timestamptz, exercise_id text, correct boolean, answer text);
create table public.hanzi_attempts (user_id uuid, created_at timestamptz, completed boolean);
create table public.user_mastery (user_id uuid, last_seen_at timestamptz, exposures integer);
create table public.exam_sessions (user_id uuid, started_at timestamptz, lesson_id text);
create table public.exam_attempts (user_id uuid, created_at timestamptz, score integer);
create table public.analytics_sessions (id uuid primary key, user_id uuid, anonymous_id uuid, traffic text);
create table public.analytics_events (session_id uuid, occurred_at timestamptz, event_type text, content_id text);
create table public.time_game_scores (user_id uuid, played_at timestamptz, game_id text);
grant select on public.profiles, public.practice_attempts, public.hanzi_attempts,
  public.user_mastery, public.exam_sessions, public.exam_attempts,
  public.analytics_sessions, public.analytics_events, public.time_game_scores to service_role;

\ir ../migrations/0017_admin_users.sql

begin;
set local plpgsql.check_asserts = on;
set local time zone 'Asia/Tokyo';

do $$
declare
  role_name text;
  lookup regprocedure := 'ming_private.is_guest_profile(uuid)'::regprocedure;
  directory regprocedure := 'public.admin_profile_directory(text,text,text,integer,uuid,boolean)'::regprocedure;
begin
  foreach role_name in array array['anon','authenticated'] loop
    assert not has_schema_privilege(role_name, 'ming_private', 'USAGE');
    assert not has_function_privilege(role_name, lookup, 'EXECUTE');
    assert not has_function_privilege(role_name, directory, 'EXECUTE');
  end loop;
  assert has_function_privilege('service_role',directory,'EXECUTE');
  assert has_function_privilege('service_role',lookup,'EXECUTE');
  assert not has_table_privilege('service_role','auth.users','SELECT');
  assert not (select prosecdef from pg_proc where oid = directory), 'El directorio debe respetar los permisos de su invocador';
end $$;

-- Veinticuatro perfiles, con fechas empatadas para probar la estabilidad del orden.
do $$
declare
  midnight timestamptz := date_trunc('day', now() at time zone 'America/Lima') at time zone 'America/Lima';
  learner uuid := '10000000-0000-4000-8000-000000000002';
  quiet uuid := '10000000-0000-4000-8000-000000000004';
  gamer uuid := '10000000-0000-4000-8000-000000000006';
begin
  insert into auth.users
  select ('10000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid, i not in (1,6),
    'sensible'||i||'@example.invalid','{"full_name":"METADATO_PRIVADO"}'
  from generate_series(1,24) i;
  insert into public.profiles
  select id, case i when 1 then 'Administrador' when 2 then 'María Pérez' when 3 then 'Pedro'
    when 4 then 'Sin actividad' when 5 then 'Sol' when 6 then 'Nora' when 7 then 'Reloj'
    when 8 then 'Prueba %_' else 'Perfil '||lpad(i::text,2,'0') end,
    midnight - (case i when 1 then 1 when 4 then 6 when 5 then 7 else 60 end)*interval '1 day',
    case i when 1 then 999 when 2 then 380 else 0 end, case i when 2 then 4 else 0 end
  from (select id,row_number() over (order by id) as i from auth.users) u;

  insert into public.practice_attempts values
    (learner,midnight-interval '30 days','ej1',true,'RESPUESTA_PRIVADA'),
    (learner,midnight-interval '29 days','ej1',false,'RESPUESTA_PRIVADA'),
    (learner,midnight-interval '29 days','ej2',true,'RESPUESTA_PRIVADA'),
    ('10000000-0000-4000-8000-000000000003',midnight-interval '6 days 1 second','ej1',true,'RESPUESTA_PRIVADA');
  insert into public.hanzi_attempts values
    (learner,midnight-interval '8 days',true), (learner,midnight-interval '8 days',false);
  insert into public.user_mastery values
    (learner,midnight-interval '7 days',2), (quiet,now(),0),
    ('10000000-0000-4000-8000-000000000005',midnight-interval '6 days',1);
  insert into public.exam_sessions values
    (learner,midnight-interval '4 days','l1'), (learner,midnight-interval '3 days','l1');
  insert into public.exam_attempts values
    (learner,midnight-interval '3 days',87), (learner,midnight-interval '2 days',62);
  insert into public.time_game_scores values
    (learner,now(),'hora'), ('10000000-0000-4000-8000-000000000007',midnight-interval '30 days','hora');

  -- El identificador anónimo coincide a propósito con el perfil inactivo.
  insert into public.analytics_sessions values
    ('20000000-0000-4000-8000-000000000001',null,quiet,'external'),
    ('20000000-0000-4000-8000-000000000002',quiet,null,'test'),
    ('20000000-0000-4000-8000-000000000003',quiet,null,'bot'),
    ('20000000-0000-4000-8000-000000000004',quiet,null,'external'),
    ('20000000-0000-4000-8000-000000000005',gamer,null,'external');
  insert into public.analytics_events values
    ('20000000-0000-4000-8000-000000000001',now(),'game_completed','JUEGO_ANONIMO'),
    ('20000000-0000-4000-8000-000000000002',now(),'game_completed','PRUEBA'),
    ('20000000-0000-4000-8000-000000000003',now(),'game_started','BOT'),
    ('20000000-0000-4000-8000-000000000004',now(),'page_view',''),
    ('20000000-0000-4000-8000-000000000005',midnight-interval '1 day','game_started','dragon:DETALLE_PRIVADO'),
    ('20000000-0000-4000-8000-000000000005',midnight-interval '1 hour','game_completed','dragon:DETALLE_PRIVADO');
end $$;

set local role service_role;
do $$
declare
  viewer uuid := '10000000-0000-4000-8000-000000000001';
  today date := (now() at time zone 'America/Lima')::date;
  report jsonb;
  first_page jsonb;
  second_page jsonb;
  entry jsonb;
  invalid record;
begin
  report := public.admin_profile_directory('','all','recent',1,viewer,true);
  assert report @> '{"total":23,"matches":23,"newProfiles":1,"active":3,"returning":1,"pageSize":20}', 'Resumen sin mi perfil';
  assert (report->>'today')::date = today;
  assert report::text !~ '(@example[.]invalid|METADATO_PRIVADO|RESPUESTA_PRIVADA|DETALLE_PRIVADO|JUEGO_ANONIMO|10000000-|20000000-)',
    'El directorio expuso información cruda';
  entry := report#>'{rows,0}';
  assert entry @> '{"name":"María Pérez","self":false,"guest":true,"status":"active","xp":380,"streak":4,
    "attempts":3,"correct":2,"hanzi":2,"completed":1,"exams":2,"best":87,"exerciseIds":["ej1","ej2"]}';
  assert jsonb_array_length(entry->'exerciseIds') = 2 and entry->'scopes' = '["l1"]'::jsonb;
  assert entry->'days' = '[29,8,7,4,3,2,0]'::jsonb and entry->'gameIds' = '["hora"]'::jsonb;
  assert (entry->>'lastAt')::timestamptz = now(), 'La partida más reciente debe determinar la última actividad';
  entry := report#>'{rows,1}';
  assert entry @> '{"name":"Nora","guest":false,"status":"active","days":[1]}';
  assert entry->'gameIds' = '["dragon"]'::jsonb;
  assert (entry->>'lastAt')::timestamptz = (today::timestamp at time zone 'America/Lima') - interval '1 hour';

  report := public.admin_profile_directory('sin actividad','empty','name',1,viewer,true);
  assert report @> '{"matches":1,"total":23,"active":3,"returning":1}';
  entry := report#>'{rows,0}';
  assert entry @> '{"lastAt":null,"status":"empty","best":null,"attempts":0,"exams":0,"hanzi":0}';
  assert entry->'days' = '[]'::jsonb and entry->'gameIds' = '[]'::jsonb, 'Se atribuyó una sesión de navegador o una prueba';
  assert public.admin_profile_directory('','empty','newest',1,viewer,true)->>'matches' = '18';
  assert public.admin_profile_directory('','active','recent',1,viewer,true)->>'matches' = '3';
  report := public.admin_profile_directory('','inactive','recent',1,viewer,true);
  assert report->>'matches' = '2' and report#>>'{rows,0,name}' = 'Pedro';
  assert report#>'{rows,0,days}' = '[7]'::jsonb and report#>'{rows,1,days}' = '[]'::jsonb;
  assert public.admin_profile_directory('  MARIA PEREZ ','active','name',1,viewer,true)->>'matches' = '1';
  assert public.admin_profile_directory('%_','all','name',1,viewer,true)->>'matches' = '1', 'Búsqueda literal';
  report := public.admin_profile_directory('inexistente','all','name',1,viewer,true);
  assert report @> '{"matches":0,"total":23}' and report->'rows' = '[]'::jsonb;
  assert public.admin_profile_directory('','all','frequency',1,viewer,true)#>>'{rows,0,name}' = 'María Pérez';
  assert public.admin_profile_directory('','all','name',1,viewer,false)#>>'{rows,0,name}' = 'Administrador';
  report := public.admin_profile_directory('','all','xp',1,viewer,false);
  assert report @> '{"matches":24,"total":24,"newProfiles":2}' and report#>'{rows,0,self}' = 'true'::jsonb;

  first_page := public.admin_profile_directory('','all','newest',1,viewer,true)->'rows';
  second_page := public.admin_profile_directory('','all','newest',2,viewer,true)->'rows';
  assert first_page#>>'{0,name}' = 'Sin actividad';
  assert jsonb_array_length(first_page) = 20 and jsonb_array_length(second_page) = 3;
  assert (select count(distinct x->>'name') = 23 from jsonb_array_elements(first_page || second_page) x),
    'La paginación omitió o repitió perfiles';
  assert public.admin_profile_directory('','all','newest',3,viewer,true)->'rows' = '[]'::jsonb;

  for invalid in select * from (values (repeat('x',41),'all','name',1),('','otro','name',1),
    ('','all','otro',1),('','all','recent',0),('','all','name',1000001)) v(q,status,sort,page_no)
  loop
    begin
      perform public.admin_profile_directory(invalid.q,invalid.status,invalid.sort,invalid.page_no,viewer,true);
      raise exception 'Se aceptó un filtro inválido';
    exception when raise_exception then
      if sqlerrm <> 'directory_filter_invalid' then raise; end if;
    end;
  end loop;
end $$;
reset role;
rollback;
