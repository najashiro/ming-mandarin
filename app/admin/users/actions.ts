'use server';

import { requireProfileAdmin } from '@/app/auth';
import { getProfileDirectory, type Filters } from '@/lib/server/profile-directory';

// Los nombres buscados viajan en el cuerpo de la solicitud, fuera de la URL.
export async function queryProfiles(filters: Filters) {
  const admin = await requireProfileAdmin();
  if (!filters || typeof filters.search !== 'string' || filters.search.length > 40
    || !['newest', 'recent', 'xp', 'frequency', 'name'].includes(filters.order)
    || !['all', 'active', 'inactive', 'empty'].includes(filters.status)
    || !Number.isSafeInteger(filters.page) || filters.page < 1 || filters.page > 1000000
    || typeof filters.hideSelf !== 'boolean') return null;
  return getProfileDirectory(admin.userId, filters).catch(() => null);
}
