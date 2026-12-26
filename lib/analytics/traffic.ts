export const trafficNames = {
  external: 'Externas', own: 'Mis visitas', all: 'Todo',
  legacy: 'Sin clasificar', test: 'Pruebas', bot: 'Posibles bots',
} as const;

export type Traffic = keyof typeof trafficNames;
export type TrafficFilter = Traffic | 'auto';
export const ranges = [1, 7, 30, 90] as const;
export type AnalyticsRange = (typeof ranges)[number];

export function analyticsFilters(range?: string | null, traffic?: string | null) {
  const days = ranges.find(value => String(value) === range) ?? 30;
  const segment: TrafficFilter = traffic && Object.hasOwn(trafficNames, traffic) ? traffic as Traffic : 'auto';
  return { days, segment };
}

export function classifyTraffic(input: { preview: boolean; bot: boolean; owner: boolean; marked: boolean }) {
  if (input.preview) return 'test';
  if (input.bot) return 'bot';
  return input.owner || input.marked ? 'own' : 'external';
}
