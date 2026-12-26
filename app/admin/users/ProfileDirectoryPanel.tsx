'use client';

import { useEffect, useRef, useState } from 'react';
import { number, percent, shortDate } from '@/lib/analytics/presentation';
import type { DirectoryEntry, Filters, ProfileDirectory } from '@/lib/server/profile-directory';
import { queryProfiles } from './actions';

const states = { active: 'Activo', inactive: 'Inactivo', empty: 'Sin actividad' };
const date = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Lima' });
const time = new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Lima' });
const ages = Array.from({ length: 30 }, (_, i) => 29 - i);

function Timestamp({ value }: { value: string }) {
  const at = new Date(value);
  return <time dateTime={value}>{date.format(at)}<small>{time.format(at)}</small></time>;
}

function ProfileDetails({ row }: { row: DirectoryEntry }) {
  return <div className="dir-details">
    <dl>
      <div><dt>Ejercicios</dt><dd>{row.attempts
        ? number(row.correct) + ' de ' + number(row.attempts) + ' correctos · ' + percent(row.correct, row.attempts)
        : 'Sin intentos'}</dd></div>
      <div><dt>Hanzi</dt><dd>{row.hanzi
        ? number(row.completed) + ' de ' + number(row.hanzi) + ' completados'
        : 'Sin intentos'}</dd></div>
      <div><dt>Exámenes enviados</dt><dd>{row.best === null ? 'Ninguno' : number(row.exams) + ' · Mejor nota ' + row.best + '/100'}</dd></div>
      <div><dt>Última racha guardada</dt><dd>{number(row.streak)} {row.streak === 1 ? 'día' : 'días'}</dd></div>
    </dl>
    <dl>
      <div><dt>Lecciones de los ejercicios</dt><dd>{row.lessons.join(', ') || 'Sin registro'}</dd></div>
      <div><dt>Exámenes iniciados</dt><dd>{row.examScopes.join(', ') || 'Sin registro'}</dd></div>
      <div><dt>Juegos vinculados</dt><dd>{row.games.join(', ') || 'Sin registro'}</dd></div>
    </dl>
  </div>;
}

function ProfileRow({ row }: { row: DirectoryEntry }) {
  const initial = Array.from(row.name.trim())[0] || '·';
  return <details className="dir-row">
    <summary className="dir-grid">
      <span className="dir-person">
        <span className="dir-avatar" aria-hidden="true">{initial}</span>
        <span><bdi>{row.name}</bdi>{row.self && <em>Tú</em>}
          <small>{row.guest === null ? 'Perfil' : row.guest ? 'Invitado' : 'Cuenta'}</small></span>
      </span>
      <span className="dir-date"><span className="dir-label">Registro</span><Timestamp value={row.createdAt}/></span>
      <span className="dir-date"><span className="dir-label">Última actividad</span>
        {row.lastAt ? <Timestamp value={row.lastAt}/> : 'Sin registro'}</span>
      <span className="dir-frequency">
        <span className="dir-label">Últimos 30 días</span>
        <span>{row.days.length} {row.days.length === 1 ? 'día' : 'días'}</span>
        <span className="dir-strip" aria-hidden="true">{ages.map(age =>
          <i key={age} className={row.days.includes(age) ? 'present' : undefined}/>)}</span>
      </span>
      <span className="dir-xp"><span className="dir-label">Puntos</span>{number(row.xp)} XP</span>
      <span className={'dir-status ' + row.status}>{states[row.status]}</span>
      <span className="dir-chevron" aria-hidden="true"/>
    </summary>
    <ProfileDetails row={row}/>
  </details>;
}

function Summary({ data }: { data: ProfileDirectory }) {
  return <section className="ins-highlights" aria-label="Resumen de perfiles">
    <article><h2>Perfiles</h2><strong>{number(data.total)}</strong><small>Incluye invitados</small></article>
    <article><h2>Nuevos</h2><strong>{number(data.newProfiles)}</strong><small>Últimos 7 días</small></article>
    <article><h2>Activos</h2><strong>{number(data.active)}</strong><small>Últimos 7 días</small></article>
    <article><h2>Volvieron</h2><strong>{number(data.returning)}</strong><small>2 o más días en 30 días</small></article>
  </section>;
}

export function ProfileDirectoryPanel({ initial, initialFilters }: { initial: ProfileDirectory; initialFilters: Filters }) {
  const [filters, setFilters] = useState(initialFilters);
  const [result, setResult] = useState({ data: initial, filters: initialFilters, failed: false });
  const list = useRef<HTMLElement>(null);
  const { data, failed } = result;
  const pending = filters !== result.filters;
  const first = (filters.page - 1) * data.pageSize;
  const last = first + data.rows.length;

  useEffect(() => {
    if (!pending) return;
    let current = true;
    const timer = setTimeout(async () => {
      const updated = await queryProfiles(filters).catch(() => null);
      if (current) setResult(previous => ({ data: updated ?? previous.data, filters, failed: !updated }));
    }, filters.search !== result.filters.search ? 300 : 0);
    return () => { current = false; clearTimeout(timer); };
  }, [filters, pending, result.filters.search]);

  function change(values: Partial<Filters>) {
    setFilters(previous => ({ ...previous, page: 1, ...values }));
  }
  function goTo(page: number) {
    change({ page });
    list.current?.focus();
    list.current?.scrollIntoView({ block: 'start' });
  }

  return <>
    <div className="ins-heading">
      <div><p className="eyebrow">ADMINISTRACIÓN PRIVADA</p><h1>Usuarios</h1></div>
      <div className="dir-actions">
        <label><input type="checkbox" checked={filters.hideSelf} onChange={event => change({ hideSelf: event.target.checked })}/>
          Excluir mi perfil</label>
        <button type="button" className="ins-refresh" aria-label="Actualizar usuarios" disabled={pending}
          onClick={() => setFilters({ ...filters })}>
          <svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 11a8 8 0 1 0-2 7M20 5v6h-6"/>
          </svg>
        </button>
      </div>
    </div>
    <p className="dir-description">Perfiles creados en Míng y actividad de estudio guardada. {shortDate(data.today)} · Hora de Lima</p>
    {!failed && <Summary data={data}/>}
    <section className="dir-list ins-card" ref={list} tabIndex={-1} aria-label="Lista de usuarios" aria-busy={pending}>
      <div className="dir-toolbar">
        <label className="dir-search">
          <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>
          </svg>
          <input type="search" placeholder="Buscar por nombre" aria-label="Buscar por nombre" maxLength={40} autoComplete="off"
            value={filters.search} onChange={event => change({ search: event.target.value })}/>
        </label>
        <select aria-label="Filtrar por actividad" value={filters.status} onChange={event => change({ status: event.target.value as Filters['status'] })}>
          <option value="all">Todos los estados</option><option value="active">Activos</option>
          <option value="inactive">Inactivos</option><option value="empty">Sin actividad</option>
        </select>
        <select aria-label="Ordenar perfiles" value={filters.order} onChange={event => change({ order: event.target.value as Filters['order'] })}>
          <option value="newest">Registro más reciente</option><option value="recent">Última actividad</option>
          <option value="frequency">Más días activos</option><option value="xp">Más puntos</option><option value="name">Nombre A–Z</option>
        </select>
      </div>
      <div className="dir-count">
        <span role="status">{pending ? 'Consultando…' : failed ? 'Consulta interrumpida' :
          data.matches ? (first + 1) + '–' + last + ' de ' + number(data.matches) + (data.matches === 1 ? ' perfil' : ' perfiles') : 'Sin resultados'}</span>
        <span>Selecciona un perfil para ver su progreso.</span>
      </div>
      {failed ? <div className="dir-empty" role="alert">
        <p>No se pudo actualizar la lista.</p><button type="button" onClick={() => setFilters({ ...filters })}>Reintentar</button>
      </div> : data.rows.length ? <>
        <div className="dir-head dir-grid" aria-hidden="true">
          <span>Perfil</span><span>Registro</span><span>Última actividad</span><span>Días activos · 30 días</span><span>Puntos</span><span>Estado</span>
        </div>
        <div className="dir-rows" key={JSON.stringify(result.filters)}>{data.rows.map((row, index) =>
          <ProfileRow key={row.createdAt + '-' + index} row={row}/>)}</div>
        {data.matches > data.pageSize && <nav className="dir-pagination" aria-label="Páginas de usuarios">
          <button type="button" disabled={pending || filters.page === 1} onClick={() => goTo(filters.page - 1)}>Anterior</button>
          <span>{filters.page} de {Math.ceil(data.matches / data.pageSize)}</span>
          <button type="button" disabled={pending || last >= data.matches} onClick={() => goTo(filters.page + 1)}>Siguiente</button>
        </nav>}
      </> : <div className="dir-empty">
        <p>{data.total ? 'Ningún perfil coincide con la búsqueda.' : 'No hay perfiles para mostrar.'}</p>
        <button type="button" onClick={() => change(initialFilters)}>Restablecer filtros</button>
      </div>}
    </section>
    <details className="dir-guide">
      <summary>¿Qué cuenta como actividad?</summary>
      <p>Un perfil está activo si registró actividad hoy o en los seis días anteriores en Lima. «Inactivo» indica actividad anterior. «Sin actividad» significa que aún no hay registros vinculados.</p>
      <p>Se cuentan ejercicios, estudio de Hanzi, exámenes y juegos asociados al perfil. Cada marca verde representa un día con actividad guardada, con hoy a la derecha. Algunos repasos conservan solo la fecha más reciente.</p>
      <p>Los visitantes sin perfil y las partidas anónimas quedan fuera de esta lista. Una persona puede crear varios perfiles de invitado. La racha muestra el último valor guardado por Míng.</p>
    </details>
  </>;
}
