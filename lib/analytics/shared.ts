export const analyticsEventTypes = [
  'page_view',
  'heartbeat',
  'exercise_completed',
  'hanzi_practiced',
  'game_started',
  'game_completed',
  'exam_started',
  'exam_completed',
] as const;

export type AnalyticsEventType = typeof analyticsEventTypes[number];

export type AnalyticsContext = {
  route: string;
  lessonId: string;
  module: string;
};

export const ANALYTICS_HEARTBEAT_MS = 30_000;
export const ANALYTICS_IDLE_TIMEOUT_MS = 5 * 60_000;
export const ANALYTICS_SESSION_TIMEOUT_MS = 30 * 60_000;

const standalone = new Set(['', 'course', 'errors', 'leaderboard', 'login', 'practice', 'profile', 'progress', 'reset-password', 'ensayo']);
const studyRoute = /^\/(?:study\/(l[1-7](?:-l[1-7]){0,6})|lesson\/([1-7]))(?:\/(vocabulary|exercises|dialogues|exam|daily|grammar|readings|reading|radicals|hanzi|games|name|states|greetings|pinyin|listening))?(?:\/(directions|workbook|fruit-market|vocabulary-mix|dragon-colors|lianxi|grammar))?$/;

// Nunca enviar slugs privados, parámetros ni rutas de error con datos libres.
export function deriveAnalyticsContext(pathname: string): AnalyticsContext {
  const path = pathname.split(/[?#]/)[0].replace(/\/$/, '');
  if (/^\/admin(?:\/|$)/.test(path)) return { route: '/admin', lessonId: '', module: 'admin' };
  const study = studyRoute.exec(path);
  if (study) return { route: path, lessonId: study[1] ?? study[2], module: study[3] ?? 'course' };
  const section = path.split('/')[1] ?? '';
  if (!standalone.has(section)) return { route: '/other', lessonId: '', module: 'other' };
  return { route: '/' + section, lessonId: '', module: section || 'home' };
}

export function effectiveElapsedSeconds(input: {
  from: number;
  to: number;
  lastInteractionAt: number;
  visible: boolean;
}) {
  if (!input.visible || input.to <= input.from || input.to - input.lastInteractionAt > ANALYTICS_IDLE_TIMEOUT_MS) return 0;
  return Math.min(60, Math.floor((input.to - input.from) / 1000));
}

export function formatStudyTime(totalSeconds: number) {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  if (hours) return `${hours} h ${minutes} min`;
  if (minutes) return `${minutes} min`;
  return `${safe} s`;
}
