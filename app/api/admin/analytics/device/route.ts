import { cookies } from 'next/headers';
import { cookieOptions } from '@/lib/supabase/auth';
import { apiAdmin, ApiError, jsonError } from '@/lib/server/api';
import { DEVICE_COOKIE, DEVICE_MAX_AGE, deviceMarker, isAnalyticsOwner } from '@/lib/server/analytics-device';

export async function POST(request: Request) {
  try {
    const user = await apiAdmin();
    if (process.env.ANALYTICS_OWNER_ID?.trim() && !isAnalyticsOwner(user.userId)) {
      throw new ApiError(403, 'Solo el propietario puede marcar este navegador.');
    }
    const origin = request.headers.get('origin');
    if (!origin || new URL(origin).host !== request.headers.get('host') ||
        request.headers.get('content-type')?.split(';')[0] !== 'application/json' ||
        (request.headers.has('sec-fetch-site') && request.headers.get('sec-fetch-site') !== 'same-origin')) {
      throw new ApiError(403, 'Origen no válido.');
    }
    const { marked } = await request.json();
    if (typeof marked !== 'boolean') throw new ApiError(400, 'Marca no válida.');
    (await cookies()).set(DEVICE_COOKIE, marked ? deviceMarker() : '', cookieOptions(marked ? DEVICE_MAX_AGE : 0));
    return Response.json({ marked }, { headers: { 'cache-control': 'private, no-store' } });
  } catch (error) {
    return jsonError(error);
  }
}
