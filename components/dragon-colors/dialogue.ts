import type { Pigment } from './game';
import { DRAGON_THANKS } from './sound';

export const MARKET_THOUGHT = '老师要什么？';
export const DRAGON_GRATITUDE = { hanzi: '谢谢！', clips: [DRAGON_THANKS] };

function masterClip(line: string) {
  // A fresh URL also updates audio already saved by Míng for offline play.
  return `/audio/dragon-colors/dialogue/${line}.mp3?v=2`;
}
const fixedLines = {
  // DLG-L7-1, turn 1. Chen's existing recording also plays at the fruit market.
  shop: { hanzi: '您好，您要什么？', clips: ['/audio/fruit-market-vendors/fmv-chen-greeting-v2.mp3'] },
  right: { hanzi: '对，很好！', clips: [masterClip('right')] },
  eye: { hanzi: '好，请你再画一下。', clips: [masterClip('eye')] },
  won: { hanzi: '太好了！', clips: [masterClip('won')] },
};

export type DragonLineKind = 'order' | 'wrong' | keyof typeof fixedLines;
export type DragonLine = { hanzi: string; clips: string[] };

export function dragonLine(kind: DragonLineKind, color?: Pigment): DragonLine {
  if (kind !== 'order' && kind !== 'wrong') return fixedLines[kind];
  if (!color) throw new Error('El encargo y la corrección necesitan el pigmento pedido.');
  // L7 uses 色 + 的 for an object understood from the scene (黑色的、蓝色的).
  // Each rendition is one utterance so the color and its trailing 的 flow together.
  return {
    hanzi: kind === 'order' ? `请去买${color.hanzi}的。` : `不是这个。我要${color.hanzi}的。`,
    clips: [masterClip(`${kind}-${color.id}`)],
  };
}
