import { recordAnalyticsActivity } from '@/lib/server/analytics';

export async function POST(request: Request) {
  try {
    if (request.headers.get('sec-fetch-site') === 'cross-site' ||
        !request.headers.get('content-type')?.startsWith('application/json') ||
        Number(request.headers.get('content-length')) > 4096) {
      return Response.json({ recorded: false }, { status: 202 });
    }
    const body = await request.json();
    await recordAnalyticsActivity(body, request);
    return Response.json({ recorded: true }, { status: 202 });
  } catch {
    // La analítica nunca debe bloquear el estudio si Supabase no está disponible.
    return Response.json({ recorded: false }, { status: 202 });
  }
}
