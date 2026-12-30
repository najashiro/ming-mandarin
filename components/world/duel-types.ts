export type DuelMode = 'race' | 'hanzi' | 'dragon';
export type DuelOptions = { mode: DuelMode; lessons: number[]; topic: string; help: boolean };
export type Fighter = { id: string; name: string; avatar: number };
export type DuelOption = { zh: string; py: string; es: string; image: string };
export type Question = {
  zh: string;
  py: string;
  es: string;
  audio: string;
  choices: DuelOption[];
  correct: number;
  format: 'listen' | 'read' | 'phrase';
};
export type Pair<T> = [T, T];
export type Match = {
  id: string;
  players: Pair<Fighter>;
  options: DuelOptions;
  round: number; // starts at 1
  phase: 'countdown' | 'playing' | 'reveal' | 'finished';
  until: number; // local Date.now() based end of current phase
  question: Question;
  scores: Pair<number>; // correct counts (dragon: 5 charges to win)
  times: Pair<number>; // spent ms
  picks: Pair<number | null>; // choice index, -1 if timeout
  winner: 0 | 1 | null; // null for draw or unfinished
  cheers: number; // cumulative count
};
export type Invitation = { id: string; players: Pair<Fighter>; options: DuelOptions; until: number };
export type DuelState = {
  incoming: Invitation | null;
  outgoing: Invitation | null;
  active: Match | null;
  live: Match[];
};
export type DuelPrize = { coins: number; bonus: number; rank: string; limited: boolean }; // coins total paid incl bonus
export type ArenaProps = {
  costumes?: Pair<string>;
  match: Match;
  seat: 0 | 1 | null;
  prize: DuelPrize | null;
  onAnswer: (choice: number) => void;
  onExit: () => void;
  onCheer: () => void;
  onRematch: () => void;
};
