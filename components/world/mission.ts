import { lines, type LineId } from './lines';

export type Chapter = 'call' | 'market' | 'door';
export type Turn = {
  speaker: LineId;
  replies: readonly (readonly [LineId, TurnKey | 'exit' | 'success'])[];
};
export type TurnKey =
  | 'call'
  | 'find'
  | 'route'
  | 'again'
  | 'explain'
  | 'address'
  | 'market'
  | 'apples'
  | 'cost'
  | 'taste'
  | 'deal'
  | 'payment'
  | 'door'
  | 'party'
  | 'toast';
// The story adapts the phone call (L6.2), strawberry negotiation (L7.1)
// and birthday (L5.2). The choices are communicative, not an answer key.
export const turns: Record<TurnKey, Turn> = {
  call: {
    speaker: 'where',
    replies: [
      ['location', 'find'],
      ['dontKnow', 'find'],
    ],
  },
  find: {
    speaker: 'l6t4',
    replies: [
      ['l6t5', 'route'],
      ['l6t7', 'find'],
    ],
  },
  route: {
    speaker: 'l6t6',
    replies: [
      ['l6t7', 'again'],
      ['l6t9', 'explain'],
      ['l6t11', 'address'],
    ],
  },
  again: {
    speaker: 'l6t8',
    replies: [
      ['l6t9', 'explain'],
      ['l6t11', 'address'],
    ],
  },
  explain: {
    speaker: 'l6t10',
    replies: [
      ['l6t11', 'address'],
      ['thanks', 'address'],
    ],
  },
  address: {
    speaker: 'l6t12',
    replies: [
      ['l6t13', 'success'],
      ['thanks', 'success'],
    ],
  },
  market: {
    speaker: 'l7t1',
    replies: [
      ['l7t8', 'cost'],
      ['buy', 'cost'],
      ['price', 'apples'],
    ],
  },
  apples: {
    speaker: 'l7t5',
    replies: [
      ['l7t8', 'cost'],
      ['thanks', 'exit'],
    ],
  },
  cost: {
    speaker: 'l7t9',
    replies: [
      ['l7t10', 'taste'],
      ['bargain', 'deal'],
      ['thanks', 'exit'],
    ],
  },
  taste: {
    speaker: 'l7t11',
    replies: [
      ['l7t12', 'deal'],
      ['cheaper', 'deal'],
    ],
  },
  deal: {
    speaker: 'l7t13',
    replies: [
      ['buyTwo', 'payment'],
      ['thanks', 'exit'],
    ],
  },
  payment: {
    speaker: 'okay',
    replies: [
      ['pay', 'success'],
      ['l7t16', 'success'],
    ],
  },
  door: {
    speaker: 'welcome',
    replies: [
      ['birthday', 'toast'],
      ['hi', 'party'],
    ],
  },
  party: {
    speaker: 'happy',
    replies: [
      ['wish', 'toast'],
      ['birthdayGift', 'toast'],
    ],
  },
  toast: {
    speaker: 'toast',
    replies: [
      ['cheers', 'success'],
      ['shortWish', 'success'],
    ],
  },
};
export function matchReply(key: TurnKey, speech: string) {
  // Recognize only a whole offered utterance. Transcription is not a tone score.
  const clean = (zh: string) =>
    zh
      .normalize('NFKC')
      .replace(/[\s\p{P}]/gu, '')
      .replace(/14块/g, '十四块')
      .replace(/2斤/g, '两斤');
  return turns[key].replies.find(([id]) => clean(lines[id].zh) === clean(speech));
}
export type Progress = {
  call: boolean;
  market: boolean;
  door: boolean;
  helped: Chapter[];
  spoken: Chapter[];
};
export const storageKey = 'ming-world:beijing-35:v1';
export const fresh = (): Progress => ({ call: false, market: false, door: false, helped: [], spoken: [] });
export const steps = ['call', 'market', 'door'] as const;
export const completed = (p: Progress) => steps.filter((k) => p[k]).length;
export function loadProgress(raw: string | null): Progress {
  try {
    const p = JSON.parse(raw ?? 'null');
    if (!p || !steps.every((k) => typeof p[k] === 'boolean') || (p.door && (!p.call || !p.market))) return fresh();
    const valid = (list: unknown) => steps.filter((k) => Array.isArray(list) && list.includes(k));
    return { call: p.call, market: p.market, door: p.door, helped: valid(p.helped), spoken: valid(p.spoken) };
  } catch {
    return fresh();
  }
}
export function complete(p: Progress, k: Chapter) {
  return k === 'door' && (!p.call || !p.market) ? p : { ...p, [k]: true };
}
export function record(p: Progress, k: Chapter, kind: 'helped' | 'spoken') {
  return p[k] || p[kind].includes(k) ? p : { ...p, [kind]: [...p[kind], k] };
}
