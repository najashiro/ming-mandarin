import Link from 'next/link';
import { arcadeGames } from '@/data/arcade-games';
import { ranges, trafficNames, type AnalyticsRange, type Traffic } from '@/lib/analytics/traffic';
import { lessonName, moduleName, number, percent, shortDate } from '@/lib/analytics/presentation';
import { formatStudyTime } from '@/lib/analytics/shared';
import type { AnalyticsDashboardData as Dashboard } from '@/lib/server/analytics';
import { Breakdown, DeviceControl, TrendChart, UpdateButton, type DeviceState } from './AnalyticsControls';

const geoNames = new Intl.DisplayNames('es', { type: 'region' });
const mainSegments = ['external', 'own', 'all'] as const;
const routes = ['external', 'own', 'test', 'bot', 'legacy'] as const;
const href = (days: AnalyticsRange, traffic: Traffic) => '/admin/analytics?range=' + days + '&traffic=' + traffic;
const segmentCount = (data: Dashboard, traffic: Exclude<Traffic, 'all'>) => data.counts[traffic] ?? 0;

function Empty() {
  return <p className="ins-empty">Sin actividad en este periodo.</p>;
}

function Header({ data, days, device }: { data: Dashboard; days: AnalyticsRange; device: DeviceState }) {
  const current = data.traffic;
  return <>
    <div className="ins-heading">
      <div><p className="eyebrow">ANALÍTICA PRIVADA</p><h1>Visitas y práctica</h1></div>
      <div className="ins-filters">
        <nav className="ins-switch" aria-label="Tipo de tráfico">
          {mainSegments.map(value => <Link key={value} prefetch={false} href={href(days, value)}
            aria-current={current === value ? 'page' : undefined}>{trafficNames[value]}</Link>)}
        </nav>
        <nav className="ins-switch" aria-label="Periodo">
          {ranges.map(range => <Link key={range} prefetch={false} href={href(range, current)}
            aria-current={range === days ? 'page' : undefined}>{range === 1 ? 'Hoy' : range + ' días'}</Link>)}
        </nav>
        <UpdateButton/>
      </div>
    </div>
    <div className="ins-meta">
      <span><b>{trafficNames[current]}</b> · {days > 1 ? shortDate(data.since) + ' – ' : ''}{shortDate(data.until)} · Hora de Lima</span>
      <DeviceControl device={device}/>
    </div>
    <nav className="ins-segments" aria-label="Sesiones por tipo de tráfico">
      <span>Sesiones</span>
      {routes.map(type => <Link key={type} prefetch={false} href={href(days, type)}
        aria-current={current === type ? 'page' : undefined}>{trafficNames[type]} <b>{number(segmentCount(data, type))}</b></Link>)}
    </nav>
    {(current === 'legacy' || (current === 'all' && segmentCount(data, 'legacy') > 0)) &&
      <p className="ins-legacy">El histórico sin clasificar puede incluir tus visitas. Carece de información de ubicación, equipo y origen.</p>}
  </>;
}

function Highlights({ data }: { data: Dashboard }) {
  const k = data.kpis;
  const d7 = data.retention.find(item => item.n === 7);
  return <section className="ins-highlights" aria-label="Indicadores principales">
    <article><h2>Visitantes</h2><strong>{number(k.visitors)}</strong>
      <small>{number(k.returning)} en más de un día</small></article>
    <article><h2>Sesiones</h2><strong>{number(k.sessions)}</strong><small>{number(k.pageViews)} vistas de página</small></article>
    <article><h2>Practicaron</h2><strong>{number(k.practicing)}</strong>
      <small>{k.visitors ? percent(k.practicing, k.visitors) + ' de los visitantes' : 'Sin visitantes en este periodo'}</small></article>
    <article><h2>Volvieron a practicar en 7 días</h2>
      <strong>{d7 ? percent(d7.returned, d7.eligible) : '—'}</strong>
      <a href="#retorno">{d7?.eligible ? number(d7.returned) + ' de ' + number(d7.eligible) + ' con seguimiento completo' : 'Sin grupo con 7 días completos'} ↘</a>
    </article>
  </section>;
}

function Audience({ data }: { data: Dashboard }) {
  const options = (dimension: string, label: string) => ({
    label, rows: data.dimensions.filter(item => item.dimension === dimension).map(({ value, sessions }) => ({
      value: dimension === 'country' && /^[A-Z]{2}$/.test(value) ? geoNames.of(value) ?? value : value, sessions,
    })),
  });
  if (!data.dimensions.length) return <p className="ins-legacy">Aún no hay sesiones con datos de procedencia y dispositivos en este grupo.</p>;
  return <section className="ins-audience" aria-label="Procedencia y tecnología">
    <Breakdown title="Ubicación estimada" options={[options('country','País'), options('region','Región'), options('city','Ciudad')]}/>
    <Breakdown title="Dispositivos" options={[options('device','Equipo'), options('os','Sistema'), options('browser','Navegador')]} donut/>
    <Breakdown title="Cómo llegaron" options={[options('source','Origen')]}/>
  </section>;
}

function Steps({ labels, counts, total }: { labels: string[]; counts: number[]; total: number }) {
  return <ul className="ins-bars ins-steps">{counts.map((n,i) => <li key={labels[i]}>
    <span>{labels[i]}</span><div className="ins-track"><i style={{ width: (total ? 100 * n / total : 0) + '%' }}/></div>
    <b>{number(n)}</b><small>{percent(n,total)}</small>
  </li>)}</ul>;
}

function Engagement({ data }: { data: Dashboard }) {
  const k = data.kpis;
  return <>
    <section className="ins-pair" aria-label="Comportamiento y frecuencia">
      <article className="ins-card">
        <header><h2>Del acceso a la práctica</h2><small>Por sesión</small></header>
        <Steps labels={['Con una vista', 'Abrieron material', 'Practicaron después']} counts={data.funnel} total={k.sessions}/>
        <p className="ins-caption">Pasos en orden dentro de la misma sesión. La entrada directa al material también cuenta como visita.</p>
      </article>
      <article className="ins-card">
        <header><h2>Frecuencia de uso</h2><small>Días distintos</small></header>
        <Steps labels={['1 día','2 a 3 días','4 a 7 días','8 días o más']} counts={k.frequency} total={k.visitors}/>
      </article>
    </section>
    <section className="ins-pair ins-history" aria-label="Evolución y retorno">
      <TrendChart trend={data.trend}/>
      <article className="ins-card" id="retorno">
        <header><h2>Retorno a la práctica</h2></header>
        {data.retention.map(item => <div className="ins-retention" key={item.n}>
          <div><b>En {item.n} días</b><strong>{percent(item.returned,item.eligible)}</strong></div>
          <span>{item.eligible ? number(item.returned) + ' de ' + number(item.eligible) + ' volvieron' : 'Aún sin datos'}</span>
          <small>Primera práctica del {shortDate(item.since)} al {shortDate(item.until)}</small>
        </div>)}
        <p className="ins-caption">Cada grupo tuvo el plazo completo para volver a practicar, sin contar el día de inicio.</p>
      </article>
    </section>
  </>;
}

function Starts({ title, items, games = false }: { title: string; items: Dashboard['games']; games?: boolean }) {
  return <article className="ins-card">
    <header><h2>{title}</h2></header>
    {items.length ? <table><thead><tr><th>Actividad</th><th>Inicios</th><th>Finales</th></tr></thead>
      <tbody>{items.map(item => {
        const [id, scope] = item.id.split(':');
        const name = arcadeGames.find(game => game.id === id)?.name ?? (id.startsWith('workbook-') ? 'Cuaderno · ' + (id === 'workbook-mixed' ? 'Mixto' : id.slice(9)) : id);
        return <tr key={item.id}><th scope="row">{games ? name : lessonName(item.id)}
          {games && scope && <small>{lessonName(scope)}</small>}</th>
          <td>{number(item.started)}</td><td>{number(item.completed)}</td></tr>;
      })}</tbody></table> : <Empty/>}
  </article>;
}

function Learning({ data }: { data: Dashboard }) {
  const k = data.kpis;
  return <section className="ins-learning" id="aprendizaje">
    <h2>Uso y aprendizaje</h2>
    <dl className="ins-stats">{[
      ['Tiempo activo',formatStudyTime(k.activeSeconds)], ['Media por sesión',formatStudyTime(k.avgSessionSeconds)],
      ['Mediana',formatStudyTime(k.medianSessionSeconds)], ['Ejercicios',number(k.exercises)],
      ['Aciertos',number(k.correctAnswers)],['Errores',number(k.incorrectAnswers)],
    ].map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <article className="ins-card">
      <header><h2>Actividad por lección</h2><small>Por tiempo activo</small></header>
      {data.lessons.length ? <div className="ins-scroll" role="region" aria-label="Resultados por lección" tabIndex={0}>
        <table><thead><tr>{['Lección','Tiempo','Vistas','Ejercicios','Aciertos','Errores','Hanzi'].map(label => <th key={label}>{label}</th>)}</tr></thead>
          <tbody>{data.lessons.map(item => <tr key={item.id}>
            <th scope="row">{lessonName(item.id)}</th><td>{formatStudyTime(item.activeSeconds)}</td>
            {[item.pageViews,item.exercises,item.correctAnswers,item.incorrectAnswers,item.hanzi].map((n,i) => <td key={i}>{number(n)}</td>)}
          </tr>)}</tbody></table></div> : <Empty/>}
    </article>
    <div className="ins-pair">
      <article className="ins-card"><header><h2>Módulos más usados</h2><small>Tiempo activo</small></header>
        {data.modules.length ? <ul className="ins-bars ins-modules">{data.modules.map(item => <li key={item.id}>
          <span>{moduleName(item.id)}</span><div className="ins-track"><i style={{ width: 100*item.activeSeconds/Math.max(1,data.modules[0].activeSeconds) + '%' }}/></div>
          <b>{formatStudyTime(item.activeSeconds)}</b><small>{number(item.pageViews)} vistas · {number(item.exercises)} ejercicios</small>
        </li>)}</ul> : <Empty/>}
      </article>
      <article className="ins-card"><header><h2>Páginas más usadas</h2></header>
        {data.content.length ? <table><thead><tr><th>Ruta</th><th>Vistas</th><th>Tiempo</th></tr></thead>
          <tbody>{data.content.map(item => <tr key={item.module + item.route}>
            <th scope="row">{moduleName(item.module)}<small>{item.route}</small></th>
            <td>{number(item.pageViews)}</td><td>{formatStudyTime(item.activeSeconds)}</td>
          </tr>)}</tbody></table> : <Empty/>}
      </article>
    </div>
    <div className="ins-pair">
      <Starts title="Juegos" items={data.games} games/>
      <div className="ins-stack"><Starts title="Exámenes" items={data.exams}/>
        <article className="ins-card"><header><h2>Hanzi practicados</h2></header>
          {data.hanzi.length ? <ul className="ins-hanzi">{data.hanzi.map(item => <li key={item.id}>
            <b className="font-hanzi">{item.id}</b><small>{number(item.practiced)} veces</small>
          </li>)}</ul> : <Empty/>}
        </article>
      </div>
    </div>
    <p className="ins-caption">Inicios y finales son eventos independientes. Algunos juegos no informan todos los pasos, especialmente en el histórico.</p>
  </section>;
}

export function AnalyticsDashboard({ data, days, device }: { data: Dashboard; days: AnalyticsRange; device: DeviceState }) {
  return <>
    <Header data={data} days={days} device={device}/>
    <Highlights data={data}/>
    {!data.kpis.visitors && !data.kpis.sessions ? <p className="ins-legacy">Sin actividad en este grupo. Prueba otro periodo o selecciona «Todo» para consultar el histórico.</p> : null}
    <Audience data={data}/>
    <Engagement data={data}/>
    <details className="ins-definitions">
      <summary>Cómo interpretar los datos</summary>
      <p>Cada visitante corresponde a una cuenta identificada o a un navegador anónimo. Cambiar de equipo, borrar datos o iniciar sesión puede generar otra identidad. Hay {number(data.kpis.activeUsers)} cuentas identificadas en este periodo.</p>
      <p>Una práctica es un ejercicio evaluado, una práctica de Hanzi o un examen terminado. El tiempo estima actividad con la pantalla visible. En {number(data.kpis.zeroTime)} sesiones no se registró tiempo.</p>
      <p>Las sesiones se cuentan por su fecha de inicio, según la hora de Lima. Una pestaña nueva puede crear otra sesión. El tiempo diario se imputa al día de actividad.</p>
      <p>El origen y el equipo se estiman al comienzo de la sesión. La ubicación corresponde a la red, puede variar con VPN o redes móviles. El histórico sin clasificar se excluye de esos desgloses.</p>
      <p>«Mis visitas» incluye la cuenta de propietario configurada y los navegadores marcados. Las vistas externas omiten pruebas, posibles bots, visitas propias y el histórico sin clasificar.</p>
    </details>
    <Learning data={data}/>
  </>;
}
