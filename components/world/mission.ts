import { lines, type LineId } from './lines';

export const story = ['intro', 'plaza', 'visit', 'call', 'market', 'door'] as const;
export const jobs = ['time', 'directions'] as const;
export const steps = [...story, ...jobs] as const;
export type Chapter = (typeof steps)[number];
export type Encounter = Exclude<Chapter, 'call'>;
export const birthday = ['call', 'market', 'door'] as const;
export const isJob = (id: Chapter) => id === 'time' || id === 'directions';
export const rewards = { time: 5, directions: 10 } as const;
export const clock = [
  '16:15',
  '16:30',
  '16:45',
  '17:00',
  '17:15',
  '17:30',
  '17:45',
  '18:00',
  '18:15',
] as const;
export const hours = [
  'at415',
  'at430',
  'at445',
  'at500',
  'at515',
  'at530',
  'at545',
  'at600',
  'at615',
] as const;

export type Turn = {
  speaker: LineId;
  replies: readonly (readonly [LineId, TurnKey | 'exit' | 'success'])[];
};
export type TurnKey =
  | 'time'
  | 'directions'
  | 'findLibrary'
  | 'jobThanks'
  | 'clockThanks'
  | 'intro'
  | 'introName'
  | 'introCountry'
  | 'introStudy'
  | 'introMeet'
  | 'plaza'
  | 'plazaPhoto'
  | 'plazaBrother'
  | 'plazaParents'
  | 'visit'
  | 'visitTired'
  | 'visitEvening'
  | 'visitMovie'
  | 'visitConfirm'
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
// The virtual clock advances by one quarter-hour per first completion.
function clockTurn(index: number): Turn {
  const from = Math.max(0, Math.min(index - 1, hours.length - 3));
  const options = hours.slice(from, from + 3);
  if (index % 3 !== 0) options.unshift(...options.splice(index % 3));
  return {
    speaker: 'askHour',
    replies: options.map((id) => [id, id === hours[index] ? 'clockThanks' : 'time']),
  };
}
export function turnAt(key: TurnKey, stage = 0) {
  return key === 'time' ? clockTurn(stage) : turns[key];
}

// Míng adaptations of the introduction (L1–2), family photos (L3), plans (L4),
// birthday (L5.2), phone call (L6.2) and strawberry negotiation (L7.1).
// A reply can change the next question or close the conversation.
export const turns: Record<TurnKey, Turn> = {
  time: clockTurn(0),
  directions: {
    speaker: 'askCanteen',
    replies: [
      ['library', 'directions'],
      ['canteen', 'findLibrary'],
      ['office', 'directions'],
    ],
  },
  findLibrary: {
    speaker: 'askLibrary',
    replies: [
      ['library', 'jobThanks'],
      ['gym', 'findLibrary'],
      ['canteen', 'findLibrary'],
    ],
  },
  jobThanks: {
    speaker: 'gratitude',
    replies: [
      ['youreWelcome', 'success'],
      ['goodbye', 'success'],
    ],
  },
  clockThanks: {
    speaker: 'thanks',
    replies: [
      ['youreWelcome', 'success'],
      ['goodbye', 'success'],
    ],
  },
  intro: {
    speaker: 'introHello',
    replies: [
      ['hi', 'introName'],
      ['politeHello', 'introName'],
      ['goodbye', 'exit'],
    ],
  },
  introName: {
    speaker: 'askName',
    replies: [
      ['mary', 'introCountry'],
      ['libo', 'introStudy'],
    ],
  },
  introCountry: {
    speaker: 'askCountry',
    replies: [
      ['peru', 'introStudy'],
      ['mexico', 'introStudy'],
      ['spain', 'introStudy'],
    ],
  },
  introStudy: {
    speaker: 'askStudy',
    replies: [
      ['alsoChinese', 'introMeet'],
      ['studyEnglish', 'introMeet'],
    ],
  },
  introMeet: {
    speaker: 'glad',
    replies: [
      ['gladToo', 'success'],
      ['gladMeet', 'success'],
    ],
  },
  plaza: {
    speaker: 'twoPhotos',
    replies: [
      ['whosePhoto', 'plazaPhoto'],
      ['prettyPhoto', 'plazaPhoto'],
    ],
  },
  plazaPhoto: {
    speaker: 'familyPhoto',
    replies: [
      ['askBrother', 'plazaBrother'],
      ['askParents', 'plazaParents'],
    ],
  },
  plazaBrother: {
    speaker: 'olderBrother',
    replies: [
      ['askParents', 'plazaParents'],
      ['interestingPhoto', 'success'],
    ],
  },
  plazaParents: {
    speaker: 'parentsJobs',
    replies: [
      ['interestingPhoto', 'success'],
      ['pretty', 'success'],
    ],
  },
  visit: {
    speaker: 'askClass',
    replies: [
      ['grammarClass', 'visitTired'],
      ['morningPlan', 'visitTired'],
    ],
  },
  visitTired: {
    speaker: 'askTired',
    replies: [
      ['notTired', 'visitMovie'],
      ['tiredToday', 'visitEvening'],
    ],
  },
  visitEvening: {
    speaker: 'freeTomorrow',
    replies: [
      ['goToMovie', 'success'],
      ['practiceTogether', 'success'],
      ['noTime', 'exit'],
    ],
  },
  visitMovie: {
    speaker: 'inviteMovie',
    replies: [
      ['movieTitle', 'visitConfirm'],
      ['greatIdea', 'success'],
      ['practiceInstead', 'success'],
    ],
  },
  visitConfirm: {
    speaker: 'movieYes',
    replies: [
      ['greatIdea', 'success'],
      ['practiceInstead', 'success'],
    ],
  },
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
export function matchReply(key: TurnKey, speech: string, stage = 0) {
  // Recognize whole offered utterances, including common dictation formats.
  const clean = (zh: string) =>
    zh
      .normalize('NFKC')
      .replace(
        /(?<!\d)([4568]|11):(00|15|30|45)(?!\d)/g,
        (_, h: string, m: string) =>
          h + '点' + ({ '00': '', '15': '一刻', '30': '半', '45': '四十五分' }[m] ?? ''),
      )
      .replace(
        /(?<!\d)(4|5|6|8|11)点/g,
        (_, h: string) => (({ '4': '四', '5': '五', '6': '六', '8': '八', '11': '十一' })[h] ?? h) + '点',
      )
      .replace(/点45分/g, '点四十五分')
      .replace(/[\s\p{P}]/gu, '')
      .replace(/14块/g, '十四块')
      .replace(/2斤/g, '两斤');
  return turnAt(key, stage).replies.find(([id]) => clean(lines[id].zh) === clean(speech));
}
export type Progress = Record<Chapter, boolean> & {
  name: string;
  active: Chapter | null;
  helped: Chapter[];
  spoken: Chapter[];
};
export const storageKey = 'ming-world:beijing-35:v1';
export const fresh = (): Progress => ({
  name: '',
  active: null,
  intro: false,
  plaza: false,
  visit: false,
  call: false,
  market: false,
  door: false,
  time: false,
  directions: false,
  helped: [],
  spoken: [],
});
export const completed = (p: Progress) => steps.filter((k) => p[k]).length;
export const balance = (p: Progress) =>
  (p.market ? 0 : 30) + (p.time ? rewards.time : 0) + (p.directions ? rewards.directions : 0);
export const unlocked = (p: Progress, key: Chapter) => key !== 'door' || (p.call && p.market);
export function suggest(p: Progress): Chapter {
  if (p.active && !p[p.active] && unlocked(p, p.active)) return p.active;
  // Continue a previous birthday trip, including saves made before the city expansion.
  if (!p.door && (p.call || p.market)) return !p.call ? 'call' : !p.market ? 'market' : 'door';
  return steps.find((k) => !p[k] && unlocked(p, k)) ?? 'intro';
}
export function playerName(value: unknown) {
  return typeof value === 'string'
    ? Array.from(
        value
          .normalize('NFC')
          .replace(/[\p{Cc}\p{Cf}]/gu, '')
          .trim(),
      )
        .slice(0, 18)
        .join('')
    : '';
}
export function loadProgress(raw: string | null): Progress {
  try {
    const p = JSON.parse(raw ?? 'null');
    if (!p || !birthday.every((k) => typeof p[k] === 'boolean') || (p.door && (!p.call || !p.market)))
      return fresh();
    const valid = (list: unknown) => steps.filter((k) => Array.isArray(list) && list.includes(k));
    const next = fresh();
    for (const k of steps) next[k] = p[k] === true;
    next.name = playerName(p.name);
    next.active = steps.find((k) => k === p.active && unlocked(next, k)) ?? null;
    next.helped = valid(p.helped);
    next.spoken = valid(p.spoken);
    return next;
  } catch {
    return fresh();
  }
}
export function complete(p: Progress, k: Chapter): Progress {
  if (!unlocked(p, k) || p[k]) return p;
  return { ...p, [k]: true, active: p.active === k ? null : p.active };
}
export function record(p: Progress, k: Chapter, kind: 'helped' | 'spoken') {
  return p[k] || p[kind].includes(k) ? p : { ...p, [kind]: [...p[kind], k] };
}
