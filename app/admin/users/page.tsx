import { requireProfileAdmin } from '@/app/auth';
import { SiteShell } from '@/components/SiteShell';
import { AdminNav } from '@/components/admin/AdminNav';
import { getProfileDirectory, type Filters } from '@/lib/server/profile-directory';
import { ProfileDirectoryPanel } from './ProfileDirectoryPanel';
import '../analytics/analytics.css';
import './users.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Usuarios', robots: { index: false, follow: false } };

export default async function AdminUsersPage() {
  const admin = await requireProfileAdmin();
  const filters: Filters = { search: '', status: 'all', order: 'newest', page: 1, hideSelf: false };
  const directory = await getProfileDirectory(admin.userId, filters).catch(() => null);
  return <SiteShell><main className="insights directory shell">
    <AdminNav active="users" admin={admin}/>
    {directory ? <ProfileDirectoryPanel initial={directory} initialFilters={filters}/> :
      <section className="ins-card ins-notice">
        <h1>Usuarios no disponibles</h1>
        <p>No se pudo consultar la lista de perfiles.</p>
        <a href="/admin/users">Volver a intentar</a>
      </section>}
  </main></SiteShell>;
}
