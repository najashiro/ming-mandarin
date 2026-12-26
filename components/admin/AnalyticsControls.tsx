'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { resetAnalyticsSession } from '@/lib/analytics/client';
import { number, percent, shortDate } from '@/lib/analytics/presentation';
import { formatStudyTime } from '@/lib/analytics/shared';
import type { AnalyticsDashboardData } from '@/lib/server/analytics';
import { MingIcon } from '@/components/MingIcon';

export type DeviceState = { marked: boolean; owner: boolean; editable: boolean; ip: string | null };

export function DeviceControl({ device }: { device: DeviceState }) {
  const [marked, setMarked] = useState(device.marked);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const router = useRouter();
  async function changeMarker() {
    setSaving(true);
    setError(false);
    try {
      const result = await fetch('/api/admin/analytics/device', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ marked: !marked }),
      });
      if (!result.ok || (await result.json()).marked !== !marked) throw new Error();
      resetAnalyticsSession();
      setMarked(!marked);
      router.refresh();
    } catch { setError(true); } finally { setSaving(false); }
  }
  return <details className="ins-own">
    <summary><span className={marked || device.owner ? 'ins-on' : ''}/>
      {marked ? 'Navegador marcado' : device.owner ? 'Mi cuenta está excluida' : 'Identificar mis visitas'}
    </summary>
    <div>
      <b>Mi acceso</b>
      <p>{device.owner ? 'Tu cuenta está excluida de las visitas externas. ' : ''}
        {marked ? 'Este perfil se reconoce como propio incluso al cerrar sesión.' :
          'Marca solo un navegador personal. La marca dura 90 días e incluye a quienes usen este perfil.'}</p>
      <p>IP actual · {device.ip ?? 'No disponible'} · No se guarda en la analítica.</p>
      {device.editable ? <button type="button" disabled={saving} onClick={changeMarker}>
        {saving ? 'Guardando…' : marked ? 'Quitar marca' : 'Este navegador es mío'}
      </button> : <small>Solo el propietario puede cambiar esta marca.</small>}
      {error ? <p role="alert">No se pudo guardar la marca. Vuelve a intentarlo.</p> : null}
    </div>
  </details>;
}

export function UpdateButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <button type="button" className="ins-refresh" disabled={pending} aria-busy={pending}
    onClick={() => startTransition(() => router.refresh())} aria-label="Actualizar datos" title="Actualizar datos">
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 10a8 8 0 1 0-1.5 7M20 4v6h-6"/>
    </svg>
  </button>;
}

const palette = ['#1d6a59', '#cb853b', '#547f92', '#b75948', '#7e8c65', '#917498'];
type Rows = Array<{ value: string; sessions: number }>;

export function Breakdown({ title, options, donut = false }: {
  title: string; options: Array<{ label: string; rows: Rows }>; donut?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const { rows } = options[index];
  const total = rows.reduce((n, item) => n + item.sessions, 0);
  const showDonut = donut && !index && total > 0;
  const limit = 5;
  const visible = expanded ? rows : rows.slice(0, limit);
  const arcs = rows.reduce<number[]>((acc, item) => [...acc, acc[acc.length - 1] + item.sessions], [0]);
  return <article className="ins-card ins-breakdown">
    <header><h2>{title}</h2><small>{number(total)} ses.</small></header>
    {options.length > 1 && <div className="ins-toggle" role="group" aria-label={title}>
      {options.map(({ label }, i) => <button key={label} type="button" aria-pressed={index === i}
        onClick={() => { setIndex(i); setExpanded(false); }}>{label}</button>)}
    </div>}
    {total ? <div className={showDonut ? 'ins-devices' : undefined}>
      {showDonut && <div className="ins-donut" aria-hidden="true">
        <svg viewBox="0 0 100 100">{rows.map(({ value, sessions }, i) => <circle cx="50" cy="50" r="42" key={value}
          fill="none" stroke={palette[i % palette.length]} strokeWidth="12" pathLength="100"
          strokeDasharray={String(100 * sessions / total) + ' 100'} strokeDashoffset={-100 * arcs[i] / total}/>)}</svg>
        <b>{number(total)}<small>sesiones</small></b>
      </div>}
      <ul className="ins-bars">{visible.map(({ value, sessions }, i) => <li key={value}>
        <span>{showDonut && <i style={{ background: palette[i % palette.length] }}/>} {value || 'Sin dato'}</span>
        {!showDonut && <div className="ins-track"><i style={{ width: 100 * sessions / total + '%' }}/></div>}
        <b>{number(sessions)}</b><small>{percent(sessions, total)}</small>
      </li>)}</ul>
    </div> : <p className="ins-empty">Sin datos para este filtro.</p>}
    {rows.length > limit && <button className="ins-more" type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? 'Mostrar menos' : 'Ver todos (' + rows.length + ')'}
    </button>}
    {index > 0 && !donut && <p className="ins-caption">Las ubicaciones con menos de 5 sesiones se agrupan.</p>}
  </article>;
}

type TrendPoint = AnalyticsDashboardData['trend'][number];
const metrics = { visitors: 'Visitantes', sessions: 'Sesiones', exercises: 'Ejercicios', activeSeconds: 'Tiempo' } as const;

export function TrendChart({ trend }: { trend: TrendPoint[] }) {
  const [metric, setMetric] = useState<keyof typeof metrics>('visitors');
  const [focus, setFocus] = useState<number | null>(null);
  const active = focus !== null && trend[focus] ? focus : trend.length - 1;
  const point = trend[active];
  if (!point) return null;
  const max = Math.max(1, ...trend.map(item => item[metric]));
  const format = (value: number) => metric === 'activeSeconds' ? formatStudyTime(value) : number(value);
  const ticks = Math.min(5, trend.length);
  return <article className="ins-card ins-trend">
    <header><h2>Actividad diaria</h2>
      <label><span className="ins-sr">Métrica diaria</span><select value={metric} onChange={event => setMetric(event.target.value as keyof typeof metrics)}>
        {Object.entries(metrics).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
    </header>
    <div className="ins-readout" aria-live="polite">
      <b>{shortDate(point.day)}</b><span>{metrics[metric]} · {format(point[metric])}</span>
      <span>Con práctica · {number(point.practicing)}</span>
    </div>
    <div className="ins-plot">
      <div className="ins-axis"><small>{format(max)}</small><small>0</small></div>
      <div className="ins-columns">{trend.map((item, i) => <button type="button" key={item.day}
        aria-label={shortDate(item.day) + ' · ' + format(item[metric]) + ' · con práctica ' + item.practicing}
        aria-pressed={i === active} onMouseEnter={() => setFocus(i)} onFocus={() => setFocus(i)} onClick={() => setFocus(i)}>
        <i style={{ height: 100 * item[metric] / max + '%' }}/>
        {metric === 'visitors' && item.practicing > 0 && <em style={{ height: 100 * item.practicing / max + '%' }}/>}
      </button>)}</div>
    </div>
    <div className="ins-dates">{Array.from({ length: ticks }, (_, i) => {
      const date = trend[Math.round(i * (trend.length - 1) / Math.max(1, ticks - 1))].day;
      return <small key={date}>{shortDate(date)}</small>;
    })}</div>
    <p className="ins-caption"><MingIcon name="progress" width="15" height="15"/>
      {metric === 'visitors' ? 'El tramo verde oscuro indica cuántos practicaron.' : 'Selecciona una barra para consultar ese día.'}</p>
  </article>;
}
