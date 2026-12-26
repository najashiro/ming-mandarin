-- Solo en una base local vacía con 0005, 0015 y 0016. Datos ficticios.
begin;
set local plpgsql.check_asserts = on;
set local time zone 'Asia/Tokyo'; -- El día de negocio sigue siendo el de Lima.

do $$
declare
  rel regclass;
  fn regprocedure;
  web_role text;
begin
  assert not exists (select from public.analytics_sessions)
     and not exists (select from public.analytics_daily)
     and not exists (select from public.analytics_daily_content)
     and not exists (select from public.analytics_dimensions_daily), 'Se requiere una base de prueba vacía';
  foreach web_role in array array['anon','authenticated'] loop
    foreach rel in array array['public.analytics_sessions'::regclass, 'public.analytics_events'::regclass,
      'public.analytics_daily'::regclass, 'public.analytics_daily_content'::regclass,
      'public.analytics_dimensions_daily'::regclass] loop
      assert (select relrowsecurity from pg_class where oid = rel), 'Tabla sin RLS';
      assert not has_table_privilege(web_role, rel, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'), 'Permisos web sobre tablas';
    end loop;
    foreach fn in array array[
      'public.record_analytics_activity(uuid,text,uuid,uuid,text,text,text,text,text,integer,boolean)'::regprocedure,
      'public.record_analytics_activity_v2(uuid,text,uuid,uuid,text,text,text,text,text,integer,boolean,text,jsonb)'::regprocedure,
      'public.admin_analytics_dashboard(integer)'::regprocedure,
      'public.admin_analytics_dashboard_v2(integer,text)'::regprocedure
    ] loop
      assert not has_function_privilege(web_role, fn, 'EXECUTE'), 'RPC disponible al navegador';
      assert has_function_privilege('service_role', fn, 'EXECUTE'), 'RPC inaccesible al servidor';
    end loop;
  end loop;
  assert (select array_agg(attname::text order by attname) from pg_attribute
    where attrelid = 'public.analytics_dimensions_daily'::regclass and attnum > 0 and not attisdropped)
    = array['day','dimension','sessions','traffic','value'], 'Las dimensiones solo deben contener agregados';
end $$;

set local role service_role;
do $$
declare
  visitor uuid := '10000000-0000-4000-8000-000000000001';
  other_id uuid := '10000000-0000-4000-8000-000000000002';
  old_session uuid := '20000000-0000-4000-8000-000000000001';
  study_session uuid := '20000000-0000-4000-8000-000000000002';
  labels jsonb := '{"country":"PE","region":"PE-LIM","city":"Lima · PE","device":"Móvil","os":"iOS",
    "browser":"Safari","source":"Buscadores","ip":"192.0.2.44","raw":"Etiqueta privada"}';
  report jsonb;
  traffic_type text;
  requested_id uuid;
begin
  -- El cliente anterior conserva la identidad inicial, sin generar dimensiones ficticias.
  perform public.record_analytics_activity(old_session,'anon:'||visitor,null,visitor,'page_view','/','','home','',0,null);
  perform public.record_analytics_activity(old_session,'user:'||other_id,other_id,null,'heartbeat','/','','home','',14,null);
  assert public.admin_analytics_dashboard(1) @> '{"kpis":{"visitors":1,"activeUsers":0,"sessions":1,"activeSeconds":14}}';
  assert public.admin_analytics_dashboard_v2(1,'auto') @> '{"traffic":"all","counts":{"legacy":1},"dimensions":[]}';
  assert (select count(*) = 0 from public.analytics_dimensions_daily);

  -- Una sola sesión con varias acciones. La primera etiqueta prevalece y el pulso se limita a 60 s.
  perform public.record_analytics_activity_v2(study_session,'anon:'||visitor,null,visitor,
    'page_view','/study/l1/hanzi','l1','hanzi','',0,null,'external',labels);
  perform public.record_analytics_activity_v2(study_session,'anon:'||visitor,null,visitor,
    'heartbeat','/study/l1/hanzi','l1','hanzi','',90,null,'external','{"country":"US"}');
  perform public.record_analytics_activity_v2(study_session,'anon:'||visitor,null,visitor,
    'exercise_completed','/study/l1/hanzi','l1','hanzi','',0,true,'external',null);
  assert (select count(*) = 7 and count(distinct dimension) = 7 and sum(sessions) = 7
    and bool_and(value = labels ->> dimension) from public.analytics_dimensions_daily);
  assert (select count(*) = 2 from public.analytics_events where session_id = study_session), 'Pulso guardado como evento';
  assert (select count(*) = 1 and sum(active_seconds) = 60 and sum(correct_answers) = 1
    from public.analytics_daily_content where traffic = 'external');

  -- El mismo UUID de sesión no admite cambios de segmento ni de identidad.
  foreach traffic_type in array array['own','external','legacy'] loop
    requested_id := case when traffic_type = 'external' then other_id else visitor end;
    begin
      perform public.record_analytics_activity_v2(study_session,'anon:'||requested_id,null,requested_id,
        'page_view','/','','home','',0,null,traffic_type,null);
      raise exception 'Colisión de sesión aceptada';
    exception when raise_exception then
      if sqlerrm <> 'analytics_session_mismatch' then raise; end if;
    end;
  end loop;
  begin
    perform public.record_analytics_activity_v2(gen_random_uuid(),'anon:'||visitor,null,other_id,
      'page_view','/','','home','',0,null,'external',null);
    raise exception 'Dos identidades en una clave diaria';
  exception when raise_exception then
    if sqlerrm <> 'analytics_visitor_mismatch' then raise; end if;
  end;
  assert (select page_views = 1 and event_count = 2 from public.analytics_sessions where id = study_session);

  -- El mismo visitante y ruta en varios segmentos no deben mezclar sus contadores.
  foreach traffic_type in array array['own','test','bot'] loop
    perform public.record_analytics_activity_v2(gen_random_uuid(),'anon:'||visitor,null,visitor,
      'page_view','/study/l1/hanzi','l1','hanzi','',0,null,traffic_type,
      '{"city":"192.0.2.44","region":"2001:db8::1","browser":{"raw":"Etiqueta privada"},
        "os":17,"device":null,"source":"https://example.invalid/?correo=dato"}');
  end loop;
  assert (select count(*) = 21 and bool_and(value = '') from public.analytics_dimensions_daily
    where traffic in ('own','test','bot')), 'Se conservaron datos crudos o faltaron categorías desconocidas';
  report := public.admin_analytics_dashboard_v2(1,'auto');
  assert report @> '{"traffic":"external","counts":{"external":1,"own":1,"legacy":1,"test":1,"bot":1},
    "kpis":{"visitors":1,"sessions":1,"pageViews":1,"activeSeconds":60,"practicing":1,"correctAnswers":1}}';
  assert report->'funnel' = '[1,1,1]'::jsonb;
  assert report::text not like '%'||visitor::text||'%' and report::text not like '%'||study_session::text||'%';
  assert public.admin_analytics_dashboard_v2(1,'all') @> '{"kpis":{"visitors":1,"sessions":5,"pageViews":5}}';
  assert public.admin_analytics_dashboard_v2(1,'own') @> '{"kpis":{"sessions":1,"practicing":0,"activeSeconds":0}}';
  assert (select count(*) = 4 and bool_and(page_views = 1) from public.analytics_daily_content where lesson_id = 'l1');

  -- Comprobar los dos lados del umbral, dentro del segmento solicitado.
  for i in 2..5 loop
    perform public.record_analytics_activity_v2(gen_random_uuid(),'anon:'||visitor,null,visitor,
      'page_view','/','','home','',0,null,'external',labels);
    report := public.admin_analytics_dashboard_v2(1,'external');
    if i = 4 then
      assert report::text not like '%Lima · PE%' and report::text not like '%PE-LIM%';
      assert report->'dimensions' @> '[{"dimension":"city","value":"Otras ubicaciones","sessions":4},
        {"dimension":"region","value":"Otras ubicaciones","sessions":4}]';
    end if;
  end loop;
  assert report->'dimensions' @> '[{"dimension":"city","value":"Lima · PE","sessions":5},
    {"dimension":"region","value":"PE-LIM","sessions":5}]';
  assert jsonb_array_length(report->'dimensions') = 7;
  assert report->'kpis' @> '{"sessions":5,"visitors":1,"zeroTime":4,"medianSessionSeconds":0,"avgSessionSeconds":12}';

  begin
    perform public.admin_analytics_dashboard_v2(3,'external');
    raise exception 'Ventana fuera de catálogo aceptada';
  exception when raise_exception then
    if sqlerrm <> 'analytics_filter_invalid' then raise; end if;
  end;
end $$;

do $$
declare
  today date := (now() at time zone 'America/Lima')::date;
  midnight timestamptz := today::timestamp at time zone 'America/Lima';
  visitor uuid := gen_random_uuid();
  sid uuid := gen_random_uuid();
  report jsonb;
begin
  -- Simular el último pulso de ayer y el primero de hoy sin alterar el reloj.
  insert into public.analytics_sessions (id, visitor_key, anonymous_id, traffic, started_at, last_seen_at)
    values (sid,'anon:'||visitor,visitor,'test',midnight - interval '5 minutes',midnight - interval '1 second');
  insert into public.analytics_daily (day, visitor_key, anonymous_id, traffic, sessions)
    values (today - 1,'anon:'||visitor,visitor,'test',1);
  perform public.record_analytics_activity_v2(sid,'anon:'||visitor,null,visitor,
    'heartbeat','/','','home','',20,null,'test','{"city":"Etiqueta inválida"}');
  assert (select sessions = 0 and active_seconds = 20 from public.analytics_daily
    where day = today and visitor_key = 'anon:'||visitor and traffic = 'test');
  assert (select sum(sessions) = 7 from public.analytics_dimensions_daily where traffic = 'test');
  assert public.admin_analytics_dashboard_v2(1,'test') @> '{"kpis":{"sessions":1,"visitors":2,"activeSeconds":20}}';
  report := public.admin_analytics_dashboard_v2(7,'test');
  assert report->'kpis' @> '{"sessions":2,"returning":1}';
  assert report#>'{kpis,frequency}' = '[1,1,0,0]'::jsonb;
  assert jsonb_array_length(report->'trend') = 7 and report#>>'{trend,0,day}' = (today-6)::text;
  assert report#>'{trend,5,sessions}' = '1'::jsonb and report#>'{trend,6,sessions}' = '1'::jsonb;

  -- Las cohortes cubren siete fechas de primera práctica y solo ventanas cerradas.
  -- Retornos justo en D7/D30 cuentan. D8/D31, una vista y el tráfico propio no cuentan.
  insert into public.analytics_daily (day, visitor_key, traffic, exercises, hanzi_practiced, exams_completed)
  select today - age_days, person, segment, exercises, hanzi, exams from (values
    (14,'week-on-time','external',1,0,0), (7,'week-on-time','external',0,1,0),
    (9,'week-too-late','external',0,1,0), (1,'week-too-late','external',0,0,1),
    (8,'week-no-return','external',0,0,1), (1,'week-no-return','external',0,0,0),
    (6,'week-no-return','own',1,0,0), (7,'week-incomplete','external',1,0,0),
    (15,'week-outside','external',1,0,0), (10,'week-outside','external',1,0,0),
    (37,'month-on-time','external',0,1,0), (7,'month-on-time','external',0,0,1),
    (32,'month-too-late','external',1,0,0), (1,'month-too-late','external',1,0,0),
    (31,'month-no-return','external',1,0,0), (30,'month-incomplete','external',1,0,0),
    (38,'month-outside','external',1,0,0), (35,'month-outside','external',1,0,0)
  ) fixtures(age_days,person,segment,exercises,hanzi,exams);
  report := public.admin_analytics_dashboard_v2(7,'external');
  assert report->'retention' = jsonb_build_array(
    jsonb_build_object('n',7,'eligible',3,'returned',1,'since',today-14,'until',today-8),
    jsonb_build_object('n',30,'eligible',3,'returned',1,'since',today-37,'until',today-31)
  ), 'Cohortes D7/D30 incorrectas';
  assert public.admin_analytics_dashboard_v2(1,'external')->'retention'
    @> '[{"n":7,"eligible":1,"returned":0},{"n":30,"eligible":1,"returned":0}]';
  assert public.admin_analytics_dashboard_v2(7,'all')->'retention' @> '[{"n":7,"eligible":3,"returned":2}]';
  assert jsonb_array_length(public.admin_analytics_dashboard_v2(90,'external')->'trend') = 90;
end $$;
reset role;
rollback;
