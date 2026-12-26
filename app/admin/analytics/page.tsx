import { headers } from 'next/headers';
import { requireAdmin } from '@/app/auth';
import { SiteShell } from '@/components/SiteShell';
import { AdminNav } from '@/components/admin/AdminNav';
import { AnalyticsDashboard } from '@/components/admin/AnalyticsDashboard';
import { maskedOwnIp } from '@/lib/analytics/context';
import { analyticsFilters } from '@/lib/analytics/traffic';
import { getAnalyticsDashboard } from '@/lib/server/analytics';
import { isAnalyticsOwner, isDeviceMarked } from '@/lib/server/analytics-device';
import './analytics.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Visitas y práctica', robots: { index: false, follow: false } };

export default async function AdminAnalyticsPage({ searchParams }: {
  searchParams: Promise<{ range?: string; traffic?: string }>;
}) {
  const [admin, query, requestHeaders, marked] = await Promise.all([
    requireAdmin('/admin/analytics'), searchParams, headers(), isDeviceMarked(),
  ]);
  const { days, segment } = analyticsFilters(query.range, query.traffic);
  const data = await getAnalyticsDashboard(days, segment).catch(() => null);
  const owner = isAnalyticsOwner(admin.userId);
  const ip = maskedOwnIp(new Request('https://ming.local', { headers: requestHeaders }));
  return <SiteShell><main className="insights shell">
    <AdminNav admin={admin} active="analytics"/>
    {data ? <AnalyticsDashboard data={data} days={days}
      device={{ marked, owner, editable: owner || !process.env.ANALYTICS_OWNER_ID?.trim(), ip }}/> :
      <section className="ins-card ins-notice">
        <h1>Analítica no disponible</h1>
        <p>No se pudieron leer las métricas. Comprueba la conexión y las migraciones 0015 y 0016 de Supabase.</p>
        <a href="/admin/analytics">Volver a consultar</a>
      </section>}
  </main></SiteShell>;
}
