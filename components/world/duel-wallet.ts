import type { DuelPrize, Match } from './duel-types';

export const ranks = [
  { name: 'Bronce', threshold: 0, color: '#f2a16e' },
  { name: 'Plata', threshold: 25, color: '#cee4f3' },
  { name: 'Oro', threshold: 65, color: '#ffcf57' },
  { name: 'Diamante', threshold: 140, color: '#80dfff' },
  { name: 'Dragón de Jade', threshold: 300, color: '#6df1ad' },
];
export function rankOf(points: number) {
  return ranks.filter((item) => item.threshold <= points).at(-1)!;
}
export type RecordRow = {
  name: string;
  avatar: number;
  xp: number;
  wins: number;
  points: number;
  key: string;
};
export type Wallet = {
  key: string;
  day: string;
  week: string;
  coins: number;
  paid: number;
  firstWin: boolean;
  xp: number;
  wins: number;
  points: number;
  receipts: string[];
  friends: string[];
  board: RecordRow[];
  owned: string[];
  outfit: string;
  arcade: number[];
  jobs?: string[];
  paidToday?: string[];
  weekly?: boolean;
  ticket?: { seat: string; title: number; day: string; pair: boolean };
  bike?: boolean;
  home?: boolean;
  decor?: number;
  delivery?: boolean;
  drinks?: number;
};
export const clubKey = 'ming-world:online:club-v1';
// One boundary across the room, including browsers outside Peru. Lima has no DST.
export function period(now: number) {
  const date = new Date(now - 5 * 3600000);
  const day = date.toISOString().slice(0, 10);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return { day, week: date.toISOString().slice(0, 10) };
}
export function renew(w: Wallet, now = Date.now()): Wallet {
  const { day, week } = period(now);
  if (w.day !== day)
    w = { ...w, day, paid: 0, firstWin: false, arcade: [0, 0, 0], paidToday: [], delivery: false };
  if (w.week !== week) w = { ...w, week, wins: 0, points: 0, board: [], weekly: false };
  return w;
}
export function freshWallet(now = Date.now()): Wallet {
  return {
    key: crypto.randomUUID(),
    ...period(now),
    coins: 0,
    paid: 0,
    firstWin: false,
    xp: 0,
    wins: 0,
    points: 0,
    receipts: [],
    friends: [],
    board: [],
    owned: [],
    outfit: '',
    arcade: [0, 0, 0],
  };
}
export function readWallet(fallback?: Wallet): Wallet {
  try {
    const data = JSON.parse(localStorage.getItem(clubKey) || 'null');
    if (
      data &&
      typeof data.key === 'string' &&
      Array.isArray(data.receipts) &&
      Array.isArray(data.friends) &&
      Array.isArray(data.owned) &&
      Array.isArray(data.board) &&
      Array.isArray(data.arcade) &&
      ['coins', 'xp', 'paid', 'wins', 'points'].every((k) => Number.isSafeInteger(data[k]) && data[k] >= 0)
    )
      return renew(data);
  } catch {
    /* Continue in memory when storage is unavailable. */
  }
  return renew(fallback ?? freshWallet());
}
export function saveWallet(w: Wallet) {
  try {
    localStorage.setItem(clubKey, JSON.stringify(w));
    return true;
  } catch {
    return false;
  }
}
export function settle(
  previous: Wallet,
  match: Match,
  seat: 0 | 1,
  now = Date.now(),
): { wallet: Wallet; prize: DuelPrize | null } {
  const w = renew(previous, now);
  if (
    match.phase !== 'finished' ||
    match.players.some((p) => p.id === 'bot') ||
    w.receipts.includes(match.id)
  )
    return { wallet: w, prize: null };
  const win = match.winner === seat,
    draw = match.winner === null;
  const limited = w.paid >= 3;
  const bonus = !limited && win && !w.firstWin ? 5 : 0;
  const coins = limited ? 0 : (draw ? 7 : win ? 10 : 5) + bonus;
  const points = draw ? 6 : win ? 10 : 3;
  const wallet = {
    ...w,
    coins: w.coins + coins,
    paid: Math.min(w.paid + 1, 3),
    firstWin: w.firstWin || win,
    xp: w.xp + points,
    wins: w.wins + Number(win),
    points: w.points + points,
    receipts: [...w.receipts.slice(-95), match.id],
  };
  return { wallet, prize: { limited, coins, bonus, rank: rankOf(wallet.xp).name } };
}
export function recordArcade(previous: Wallet, mode: 0 | 1 | 2, score: number, now = Date.now()) {
  const w = renew(previous, now);
  if (!Number.isInteger(score) || score < 0 || score > 5 || score <= w.arcade[mode]) return w;
  const arcade = w.arcade.slice();
  const bonus = w.arcade[mode] === 0 && w.arcade.filter((n) => n > 0).length === 2 ? 3 : 0;
  arcade[mode] = score;
  return { ...w, arcade, coins: w.coins + score - w.arcade[mode] + bonus };
}

export function transferJobs(w: Wallet, p: { time: boolean; directions: boolean }) {
  const jobs = w.jobs || [];
  const pending = (['time', 'directions'] as const).filter((k) => p[k] && !jobs.includes(k));
  if (!pending.length) return w;
  return {
    ...w,
    jobs: [...jobs, ...pending],
    coins: w.coins + pending.reduce((n, k) => n + (k === 'time' ? 5 : 10), 0),
  };
}
export function payDaily(w: Wallet, key: string, amount: number) {
  if (w.paidToday?.includes(key) || !Number.isSafeInteger(amount) || amount < 1) return w;
  return { ...w, coins: w.coins + amount, paidToday: [...(w.paidToday || []), key] };
}
export function featured(day: string) {
  return (Math.floor(Date.parse(day) / 86400000) % 3) as 0 | 1 | 2;
}
export function settleCabinet(w: Wallet, mode: 0 | 1 | 2, score: number, now = Date.now()) {
  const initial = renew(w, now),
    next = recordArcade(initial, mode, score, now);
  const extra = featured(next.day) === mode ? next.arcade[mode] - initial.arcade[mode] : 0;
  return { ...next, coins: next.coins + extra };
}
