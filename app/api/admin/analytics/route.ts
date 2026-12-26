import { analyticsFilters } from '@/lib/analytics/traffic';
import { getAnalyticsDashboard } from '@/lib/server/analytics';
import { apiAdmin, jsonError } from '@/lib/server/api';

export async function GET(request: Request) {
  try {
    await apiAdmin();
    const params = new URL(request.url).searchParams;
    const { days, segment } = analyticsFilters(params.get('range'), params.get('traffic'));
    return Response.json(await getAnalyticsDashboard(days, segment), { headers: { 'cache-control': 'private, no-store' } });
  } catch (error) {
    return jsonError(error);
  }
}
