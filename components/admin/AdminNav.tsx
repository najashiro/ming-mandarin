import Link from 'next/link';
import { canViewProfiles, type AppUser } from '@/app/auth';

export function AdminNav({ active, admin }: { active: 'content' | 'images' | 'community' | 'analytics' | 'users'; admin: AppUser }) {
  return <nav className="admin-nav shell" aria-label="Administración">
    <Link className={active === 'content' ? 'selected' : ''} href="/admin/content">Fuentes</Link>
    <Link className={active === 'images' ? 'selected' : ''} href="/admin/images">Imágenes</Link>
    <Link className={active === 'community' ? 'selected' : ''} href="/admin/community">Comunidad</Link>
    <Link className={active === 'analytics' ? 'selected' : ''} href="/admin/analytics">Analítica</Link>
    {canViewProfiles(admin) && <Link prefetch={false} className={active === 'users' ? 'selected' : ''}
      aria-current={active === 'users' ? 'page' : undefined} href="/admin/users">Usuarios</Link>}
  </nav>;
}
