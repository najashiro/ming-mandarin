import Link from 'next/link';
import type { CurriculumScope } from '@/data/types';
import { studyScopeOptions } from '@/lib/study-options';
import { ScopeSelect } from './ScopeSelect';

export function CurriculumNav({ scope, section, compact = false }: { scope: CurriculumScope; section?: string; compact?: boolean }) {
  const suffix = section ? `/${section}` : '';
  const availableScopes = section === 'readings' ? studyScopeOptions.filter(item => ['l7', 'l1-l2-l3-l4-l5-l6-l7', 'l6', 'l1-l2-l3-l4-l5-l6', 'l4', 'l5', 'l1-l2-l3-l4', 'l1-l2-l3-l4-l5'].includes(item.value)) : studyScopeOptions;
  const options = availableScopes.map(item => ({ ...item, href: `/study/${item.value}${suffix}` }));
  return <nav className={`curriculum-nav shell${compact ? ' curriculum-nav-compact' : ''}`} aria-label="Alcance de estudio">
    {section && !compact && <Link prefetch={false} href={`/study/${scope}`} aria-label="Volver a la ruta de esta lección">← Ruta</Link>}
    {!compact && <div className="curriculum-links">{options.map(item => <Link prefetch={false} className={item.value === scope ? 'selected' : ''} aria-current={item.value === scope ? 'page' : undefined} href={item.href} key={item.value}>{item.label}</Link>)}</div>}
    <ScopeSelect value={scope} options={options} label={compact ? 'Lección' : 'Estudiando'}/>
  </nav>;
}
