import 'server-only';

import { getCurrentUser } from '@/app/auth';
import { analyticsEventTypes, deriveAnalyticsContext, type AnalyticsEventType } from '@/lib/analytics/shared';
import { analyticsDimensions } from '@/lib/analytics/context';
import { classifyTraffic, type AnalyticsRange, type TrafficFilter, type Traffic } from '@/lib/analytics/traffic';
import { analyticsSessionId, isAnalyticsOwner, isDeviceMarked } from './analytics-device';
import { supabaseRest } from '@/lib/supabase/rest';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type AnalyticsDashboardData = {
  traffic: Traffic;
  since: string;
  until: string;
  counts: Partial<Record<Exclude<Traffic, 'all'>, number>>;
  retention: Array<{ n: number; eligible: number; returned: number; since: string; until: string }>;
  dimensions: Array<{ dimension: string; value: string; sessions: number }>;
  funnel: [number, number, number];
  kpis: {
    practicing: number;
    returning: number;
    frequency: [number, number, number, number];
    zeroTime: number;
    medianSessionSeconds: number;
    pageViews: number;
    visitors: number;
    activeUsers: number;
    sessions: number;
    activeSeconds: number;
    avgSessionSeconds: number;
    exercises: number;
    correctAnswers: number;
    incorrectAnswers: number;
  };
  lessons: Array<{ id: string; activeSeconds: number; pageViews: number; exercises: number; correctAnswers: number; incorrectAnswers: number; hanzi: number }>;
  modules: Array<{ id: string; activeSeconds: number; pageViews: number; exercises: number }>;
  content: Array<{ module: string; route: string; activeSeconds: number; pageViews: number; events: number }>;
  games: Array<{ id: string; started: number; completed: number }>;
  hanzi: Array<{ id: string; practiced: number }>;
  exams: Array<{ id: string; started: number; completed: number }>;
  trend: Array<{ day: string; visitors: number; practicing: number; sessions: number; activeSeconds: number; exercises: number }>;
};

type CollectInput = {
  source?: unknown;
  sessionId?: unknown;
  visitorId?: unknown;
  eventType?: unknown;
  route?: unknown;
  contentId?: unknown;
  activeSeconds?: unknown;
  correct?: unknown;
};

function cleanText(value: unknown, maximum: number) {
  return typeof value === 'string' ? value.trim().slice(0, maximum) : '';
}

export async function recordAnalyticsActivity(input: CollectInput, request: Request) {
  const sessionId = cleanText(input.sessionId, 36);
  const anonymousId = cleanText(input.visitorId, 36);
  const eventType = cleanText(input.eventType, 40) as AnalyticsEventType;
  const route = cleanText(input.route, 300);
  if (!uuidPattern.test(sessionId) || !uuidPattern.test(anonymousId)) throw new Error('Identificador analítico inválido.');
  if (!analyticsEventTypes.includes(eventType)) throw new Error('Evento analítico inválido.');
  if (!route.startsWith('/') || route.startsWith('//')) throw new Error('Ruta analítica inválida.');

  const context = deriveAnalyticsContext(route);
  if (context.module === 'admin') return;
  const [currentUser, marked] = await Promise.all([getCurrentUser(), isDeviceMarked()]);
  const userId = currentUser && !currentUser.isAnonymous ? currentUser.userId : null;
  const visitorKey = userId ? `user:${userId}` : `anon:${anonymousId}`;
  const { bot, ...dimensions } = analyticsDimensions(request, input.source);
  const traffic = classifyTraffic({
    preview: process.env.VERCEL_ENV ? process.env.VERCEL_ENV !== 'production' : process.env.NODE_ENV !== 'production',
    bot, marked, owner: isAnalyticsOwner(userId),
  });
  const activeSeconds = eventType === 'heartbeat' && typeof input.activeSeconds === 'number'
    ? Math.max(1, Math.min(60, Math.round(input.activeSeconds)))
    : 0;

  const contentId = cleanText(input.contentId, 120);
  const validContent = !['heartbeat', 'page_view'].includes(eventType)
    && /^[\p{L}\p{M}\d_:-]+$/u.test(contentId) && !contentId.includes('::');
  const activity = {
    p_session_id: analyticsSessionId(sessionId, visitorKey, traffic),
    p_visitor_key: visitorKey,
    p_user_id: userId,
    p_anonymous_id: userId ? null : anonymousId,
    p_event_type: eventType,
    p_route: context.route,
    p_lesson_id: context.lessonId,
    p_module: context.module,
    p_content_id: validContent ? contentId : '',
    p_active_seconds: activeSeconds,
    p_correct: typeof input.correct === 'boolean' ? input.correct : null,
  };
  await supabaseRest('rpc/record_analytics_activity_v2', {
    method: 'POST', prefer: 'return=minimal',
    body: { ...activity, p_traffic: traffic, p_dimensions: dimensions },
  });
}

export async function getAnalyticsDashboard(days: AnalyticsRange, traffic: TrafficFilter) {
  return supabaseRest<AnalyticsDashboardData>('rpc/admin_analytics_dashboard_v2', {
    method: 'POST',
    body: { p_days: days, p_traffic: traffic },
  });
}
