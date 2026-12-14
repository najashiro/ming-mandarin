import { COLORS, LEVEL_COUNTS } from './colors';
import type { MuralState } from './mural';

export type Level = keyof typeof LEVEL_COUNTS;
export type Pigment = (typeof COLORS)[number];
export type Variant = MuralState['variant'];
export const DRAGONS = { river: 'Dragón del río', cloud: 'Dragón de las nubes', mountain: 'Dragón de la montaña' } as const;
export const STAGE_BY_LEVEL = { easy: 'hatchling', medium: 'young', hard: 'master' } as const;
export const STAGE_NAMES = { hatchling: 'Dragón bebé', young: 'Dragón joven', master: 'Dragón maestro' } as const;
const HABITATS = { river: 'del río', cloud: 'de las nubes', mountain: 'de la montaña' };
export function dragonName(mural: Pick<MuralState, 'variant' | 'stage'>) {
  return mural.stage ? STAGE_NAMES[mural.stage] + ' ' + HABITATS[mural.variant] : DRAGONS[mural.variant];
}
export const PARTS = ['cuerpo', 'vientre', 'cresta', 'banda de escamas', 'melena', 'rostro', 'pupila'];
export type Round = {
  level: Level;
  palette: Pigment[];
  orders: Pigment[];
  carried: Pigment | null;
  lives: number;
  mural: MuralState;
};

function shuffle<T>(items: readonly T[], random: () => number) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function startRound(level: Level, lastVariant?: Variant, random = Math.random): Round {
  const palette = shuffle(COLORS, random).slice(0, LEVEL_COUNTS[level]);
  const orders: Pigment[] = [];
  while (orders.length < 6) {
    const batch = shuffle(palette, random);
    if (orders.length && batch[0].id === orders.at(-1)?.id) [batch[0], batch[1]] = [batch[1], batch[0]];
    orders.push(...batch);
  }
  const variants = (Object.keys(DRAGONS) as Variant[]).filter(v => v !== lastVariant);
  const variant = shuffle(variants, random)[0];
  return { level, palette, orders: orders.slice(0, 6), carried: null, lives: 3,
    mural: { variant, stage: STAGE_BY_LEVEL[level], paints: Array<string | null>(6).fill(null), active: 0, awakened: false } };
}

export function applyBrush(round: Round): Round {
  const { mural, carried } = round;
  if (round.lives === 0 || mural.awakened) return round;
  if (mural.active === 6) return { ...round, mural: { ...mural, awakened: true } };
  if (!carried) return round;
  const correct = carried.id === round.orders[mural.active].id;
  const paints = [...mural.paints];
  if (correct || paints[mural.active] === null) paints[mural.active] = carried.hex;
  return { ...round, carried: null, lives: round.lives - (correct ? 0 : 1),
    mural: { ...mural, paints, active: mural.active + (correct ? 1 : 0) } };
}
