import { canPlay, makeQuestion } from './duel-bank';
import type { DuelOptions, DuelState, Fighter, Invitation, Match, Pair } from './duel-types';

type Seat = 0 | 1;
type Play = [number, number, number, number]; // host pick, elapsed, guest pick, elapsed
type RecordData = Record<string, unknown>;
type Handlers = {
  me: Fighter;
  send: (payload: unknown) => void;
  update: (state: DuelState) => void;
  notify: (message: string) => void;
  finish: (match: Match, seat: Seat) => void;
};
type Replica = { match: Match; seen: number; seq: number; plays: Play[] };

export const ROUND_MS = 12_000;
const countdown = 3000,
  reveal = 1800,
  inviteMs = 25_000,
  heartbeat = 3000;
const duration = { countdown, playing: ROUND_MS, reveal, finished: 0 };

function record(value: unknown): value is RecordData {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function integer(n: unknown, max: number, min = 0): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;
}
function readOptions(raw: unknown): DuelOptions | null {
  if (!record(raw)) return null;
  const { mode, topic, lessons, help } = raw;
  if (
    (mode !== 'race' && mode !== 'hanzi' && mode !== 'dragon') ||
    typeof topic !== 'string' ||
    topic.length > 50 ||
    typeof help !== 'boolean' ||
    !Array.isArray(lessons) ||
    !integer(lessons.length, 7, 1) ||
    !lessons.every((n) => integer(n, 7, 1)) ||
    new Set(lessons).size !== lessons.length
  )
    return null;
  const opts = { mode, topic, help, lessons: [...lessons].sort((a, b) => a - b) } satisfies DuelOptions;
  return canPlay(opts) ? opts : null;
}
function validPlay(entry: unknown): entry is Play {
  if (!Array.isArray(entry) || entry.length !== 4) return false;
  return [0, 2].every(
    (i) =>
      integer(entry[i], 3, -1) &&
      integer(entry[i + 1], ROUND_MS) &&
      (entry[i] !== -1 || entry[i + 1] === ROUND_MS),
  );
}
function outcome(options: DuelOptions, scores: Pair<number>, times: Pair<number>, round: number) {
  const lead = scores[0] - scores[1];
  const hanzi = options.mode === 'hanzi';
  const over = hanzi ? round === 10 : round === 12 || (lead !== 0 && Math.max(...scores) >= 5);
  const by = lead || (hanzi ? times[1] - times[0] : 0);
  const winner: Seat | null = !by ? null : by > 0 ? 0 : 1;
  return { over, winner };
}
function idle(plays: Play[]) {
  const n = plays.length;
  return n >= 2 && [0, 2].some((slot) => plays[n - 1][slot] === -1 && plays[n - 2][slot] === -1);
}
function tally(scores: Pair<number>, times: Pair<number>, play: Play, correct: number) {
  if (play[0] === correct) scores[0]++;
  if (play[2] === correct) scores[1]++;
  times[0] += play[1];
  times[1] += play[3];
}

// The host sends a short, append-only record of completed rounds. No names, audio paths,
// arbitrary text, correct answers, scores, winners or rewards come from the wire.
function readFrame(packet: RecordData, invite: Invitation, prev?: Replica): Replica | null {
  const { phase, remaining, seq, plays, cheers } = packet;
  if (phase !== 'countdown' && phase !== 'playing' && phase !== 'reveal' && phase !== 'finished') return null;
  if (
    !integer(remaining, duration[phase]) ||
    !integer(seq, 10000, 1) ||
    !integer(cheers, 1000) ||
    !Array.isArray(plays) ||
    plays.length > 12 ||
    !plays.every(validPlay)
  )
    return null;
  const { id, players, options } = invite;
  if (phase === 'countdown' && plays.length) return null;
  const settled = phase === 'reveal' || phase === 'finished';
  const round = settled ? plays.length : plays.length + 1;
  if (round < 1 || round > (options.mode === 'hanzi' ? 10 : 12) || idle(plays)) return null;
  const before = prev?.match;
  if (prev && before) {
    if (
      seq <= prev.seq ||
      cheers < before.cheers ||
      prev.plays.length > plays.length ||
      before.players[0].id !== players[0].id ||
      before.players[1].id !== players[1].id ||
      JSON.stringify(before.options) !== JSON.stringify(options) ||
      prev.plays.some((p, i) => p.some((n, j) => plays[i][j] !== n))
    )
      return null;
    const order = { countdown: 0, playing: 1, reveal: 2, finished: 3 };
    if (round === before.round && order[phase] < order[before.phase]) return null;
  }
  const scores: Pair<number> = before ? [...before.scores] : [0, 0];
  const times: Pair<number> = before ? [...before.times] : [0, 0];
  let result = outcome(options, scores, times, prev?.plays.length ?? 0);
  for (let i = prev?.plays.length ?? 0; i < plays.length; i++) {
    if (result.over) return null;
    const q = before?.round === i + 1 ? before.question : makeQuestion(options, id, i + 1);
    tally(scores, times, plays[i], q.correct);
    result = outcome(options, scores, times, i + 1);
  }
  if (phase === 'finished' ? !result.over : !settled && result.over) return null;
  const question = before?.round === round ? before.question : makeQuestion(options, id, round);
  const now = Date.now();
  const until =
    before?.phase === phase && before.round === round
      ? Math.min(before.until, now + remaining)
      : now + remaining;
  const picks: Match['picks'] = settled ? [plays[round - 1][0], plays[round - 1][2]] : [null, null];
  return {
    seen: now,
    seq,
    plays,
    match: {
      id,
      players,
      options,
      round,
      question,
      phase,
      until,
      picks,
      scores,
      times,
      winner: phase === 'finished' ? result.winner : null,
      cheers,
    },
  };
}

export function createDuelEngine({ me, send, update, notify, finish }: Handlers) {
  let incoming: Invitation | null = null,
    outgoing: Invitation | null = null,
    active: Match | null = null;
  let accepting = false,
    disposed = false;
  const peers = new Map<string, Fighter>();
  const replicas = new Map<string, Replica>();
  const retired = new Set<string>();
  const lastCheer = new Map<string, number>();
  const invitations = new Map<string, number>();
  let plays: Play[] = [],
    seq = 0,
    lastFrame = 0,
    botAt = 0;
  let elapsed: Pair<number> = [0, 0];
  let timer: ReturnType<typeof setInterval> | undefined;

  function publish() {
    if (disposed) return;
    const live = Array.from(replicas.values(), (r) => r.match).filter((m) => m.players[1].id !== me.id);
    const running = incoming || outgoing || replicas.size || (active && active.phase !== 'finished');
    if (!timer && running) timer = setInterval(tick, 100);
    if (timer && !running) {
      clearInterval(timer);
      timer = undefined;
    }
    // The opponent's choice stays private until both sides have committed.
    const publicMatch =
      active?.phase === 'playing' && active.players[0].id === me.id && active.picks[1] !== null
        ? { ...active, picks: [active.picks[0], null] as Match['picks'] }
        : active;
    update({ incoming, outgoing, active: publicMatch, live });
  }
  function retire(id: string) {
    replicas.delete(id);
    retired.add(id);
    if (retired.size > 64) retired.delete(retired.values().next().value!);
  }
  function available() {
    return !disposed && !incoming && !outgoing && (!active || active.phase === 'finished');
  }
  function broadcast(m: Match) {
    if (m.players[1].id === 'bot') return;
    lastFrame = Date.now();
    send({
      kind: 'frame',
      id: m.id,
      guest: m.players[1].id,
      options: m.options,
      phase: m.phase,
      cheers: m.cheers,
      seq: ++seq,
      plays: [...plays],
      remaining: Math.max(0, Math.min(duration[m.phase], m.until - lastFrame)),
    });
  }
  function host(m: Match) {
    active = m;
    broadcast(m);
    if (m.phase === 'finished') {
      retire(m.id);
      if (m.players[1].id !== 'bot') finish(m, 0);
    }
    publish();
  }
  function start(invite: Invitation) {
    const { id, players, options } = invite;
    outgoing = null;
    seq = 0;
    plays = [];
    lastCheer.clear();
    host({
      id,
      players,
      options,
      round: 1,
      phase: 'countdown',
      until: Date.now() + countdown,
      question: makeQuestion(options, id, 1),
      scores: [0, 0],
      times: [0, 0],
      picks: [null, null],
      winner: null,
      cheers: 0,
    });
  }
  function invite(foe: Fighter, settings: DuelOptions) {
    const options = readOptions(settings);
    const other = peers.get(foe.id);
    if (!available() || !other || !options) return false;
    active = null;
    const id = crypto.randomUUID();
    outgoing = { id, players: [me, other], options, until: Date.now() + inviteMs };
    publish();
    send({ kind: 'invite', id, to: other.id, options });
    return true;
  }
  function practice(settings: DuelOptions) {
    const options = readOptions(settings);
    if (!available() || !options) return false;
    const bot = { id: 'bot', name: 'Míng', avatar: (me.avatar + 1) % 4 };
    start({ id: crypto.randomUUID(), players: [me, bot], options, until: Date.now() });
    return true;
  }
  function accept() {
    if (disposed || !incoming || accepting || incoming.until <= Date.now()) return false;
    accepting = true;
    incoming = { ...incoming, until: Date.now() + 8000 };
    send({ kind: 'accept', id: incoming.id, to: incoming.players[0].id });
    return true;
  }
  function reset(reason = '') {
    if (incoming) retire(incoming.id);
    if (outgoing) retire(outgoing.id);
    if (active && active.players.some((p) => p.id === me.id)) retire(active.id);
    incoming = outgoing = active = null;
    accepting = false;
    publish();
    if (reason) notify(reason);
  }
  function leave(reason = '') {
    if (disposed) return;
    const m = active;
    const pending = incoming ?? outgoing;
    if (pending) {
      send({
        kind: incoming && !accepting ? 'decline' : 'cancel',
        id: pending.id,
        to: pending.players[incoming ? 0 : 1].id,
      });
    } else if (
      m &&
      m.phase !== 'finished' &&
      m.players[1].id !== 'bot' &&
      m.players.some((p) => p.id === me.id)
    )
      send({ kind: 'cancel', id: m.id });
    reset(reason);
  }
  function decline() {
    if (incoming) leave();
  }
  function watch(id: string) {
    const live = replicas.get(id);
    if (!available() || !live || live.match.players[1].id === me.id) return false;
    active = live.match;
    publish();
    return true;
  }
  function cheer() {
    const m = active;
    if (!m || m.players.some((p) => p.id === me.id) || m.phase === 'finished' || disposed) return false;
    const now = Date.now();
    if (now - (lastCheer.get(me.id) ?? -Infinity) < 1300) return false;
    lastCheer.set(me.id, now);
    send({ kind: 'cheer', id: m.id, to: m.players[0].id });
    return true;
  }
  function settle(m: Match) {
    const play: Play = [
      m.picks[0] ?? -1,
      m.picks[0] === null ? ROUND_MS : elapsed[0],
      m.picks[1] ?? -1,
      m.picks[1] === null ? ROUND_MS : elapsed[1],
    ];
    plays.push(play);
    if (idle(plays)) {
      leave('Duelo interrumpido por dos turnos sin responder.');
      return;
    }
    const scores: Pair<number> = [...m.scores],
      times: Pair<number> = [...m.times];
    tally(scores, times, play, m.question.correct);
    host({ ...m, phase: 'reveal', until: Date.now() + reveal, scores, times, picks: [play[0], play[2]] });
  }
  function lock(m: Match, seat: Seat, pick: number, spent: number) {
    elapsed[seat] = spent;
    const picks: Match['picks'] = [...m.picks];
    picks[seat] = pick;
    active = { ...m, picks };
    if (picks[0] !== null && picks[1] !== null) settle(active);
    else if (seat === 0) publish();
  }
  function answer(pick: number) {
    const m = active;
    if (disposed || !m || m.phase !== 'playing' || !integer(pick, m.question.choices.length - 1))
      return false;
    const seat = m.players.findIndex((p) => p.id === me.id);
    const left = m.until - Date.now();
    if (seat < 0 || m.picks[seat] !== null || left <= 0) return false;
    const spent = Math.max(0, ROUND_MS - left);
    if (seat === 0) lock(m, 0, pick, spent);
    else {
      active = { ...m, picks: [null, pick] };
      publish();
      send({ kind: 'answer', id: m.id, round: m.round, pick, spent, to: m.players[0].id });
    }
    return true;
  }

  function sync(sender: Fighter, id: string, data: RecordData) {
    const guest = data.guest === me.id ? me : typeof data.guest === 'string' && peers.get(data.guest);
    if (!guest || sender.id === guest.id) return;
    const prev = replicas.get(id);
    if (prev && prev.match.players[0].id !== sender.id) return;
    const participating = guest.id === me.id;
    const admitted = accepting && incoming?.id === id && incoming.players[0].id === sender.id;
    if (participating && !admitted && (active?.id !== id || active.players[1].id !== me.id)) return;
    if (!participating && (id === outgoing?.id || id === incoming?.id || (id === active?.id && !prev)))
      return;
    if (
      !prev &&
      (data.phase === 'finished' || (participating && data.phase !== 'countdown' && data.phase !== 'playing'))
    )
      return;
    if (!prev && Array.from(replicas.values()).some((r) => r.match.players[0].id === sender.id)) return;
    const options = readOptions(data.options);
    if (!options || (admitted && JSON.stringify(incoming?.options) !== JSON.stringify(options))) return;
    const replica = readFrame(data, { id, players: [sender, guest], options, until: 0 }, prev);
    if (!replica) return;
    const m = replica.match;
    if (participating) {
      if (!prev && m.round !== 1) return;
      if (prev && replica.plays.length > prev.plays.length) {
        // The host cannot complete a game on our behalf or rewrite our selection.
        if (replica.plays.length !== prev.plays.length + 1) return;
        const committed = replica.plays[prev.plays.length][2];
        if ((active?.picks[1] ?? -1) !== committed) {
          leave('Las respuestas no coincidieron. Vuelve a desafiar.');
          return;
        }
      }
      if (active?.phase === 'playing' && m.phase === 'playing' && active.round === m.round)
        m.picks[1] = active.picks[1];
      accepting = false;
      incoming = null;
    }
    if (m.phase === 'finished') retire(id);
    else replicas.set(id, replica);
    if (participating || active?.id === id) {
      active = m;
      if (participating && m.phase === 'finished') finish(m, 1);
    }
    publish();
  }
  function receive(sender: Fighter, data: unknown, busy = false) {
    if (disposed || !record(data)) return;
    const other = peers.get(sender.id);
    const { kind, id, to } = data;
    if (
      !other ||
      typeof id !== 'string' ||
      !/^[0-9a-f-]{36}$/.test(id) ||
      retired.has(id) ||
      (to !== undefined && to !== me.id)
    )
      return;
    if (kind === 'invite' && to === me.id) {
      if (incoming?.id === id || outgoing?.id === id || active?.id === id || replicas.has(id)) return;
      const now = Date.now();
      if (now - (invitations.get(sender.id) ?? -Infinity) < 1000) return;
      invitations.set(sender.id, now);
      const options = readOptions(data.options);
      if (!available() || (busy && active?.phase !== 'finished') || !options) {
        send({ kind: 'decline', id, to: sender.id });
        return;
      }
      active = null;
      incoming = { id, players: [other, me], options, until: now + inviteMs };
      publish();
      return;
    }
    if (kind === 'accept' && outgoing?.id === id && outgoing.players[1].id === sender.id && to === me.id) {
      if (outgoing.until > Date.now()) start(outgoing);
      return;
    }
    if (kind === 'decline' || kind === 'cancel') {
      if (outgoing?.id === id && outgoing.players[1].id === sender.id) {
        reset(kind === 'decline' ? 'Tu compañero no aceptó el desafío.' : 'El desafío se canceló.');
      } else if (kind === 'cancel') {
        if (
          (incoming?.id === id && incoming.players[0].id === sender.id) ||
          (active?.id === id && active.players.some((p) => p.id === sender.id))
        ) {
          retire(id);
          reset('El otro jugador salió del desafío.');
        } else if (replicas.get(id)?.match.players.some((p) => p.id === sender.id)) {
          retire(id);
          publish();
        }
      }
      return;
    }
    if (kind === 'frame') {
      sync(other, id, data);
      return;
    }
    const m = active;
    if (!m || m.id !== id || m.players[0].id !== me.id || m.players[1].id === 'bot' || to !== me.id) return;
    const now = Date.now();
    if (
      kind === 'cheer' &&
      m.players[1].id !== other.id &&
      m.cheers < 1000 &&
      now - (lastCheer.get(other.id) ?? -Infinity) >= 1000
    ) {
      lastCheer.set(other.id, now);
      host({ ...m, cheers: m.cheers + 1 });
    } else if (
      kind === 'answer' &&
      m.players[1].id === other.id &&
      m.phase === 'playing' &&
      data.round === m.round &&
      m.picks[1] === null &&
      now < m.until + 750 &&
      integer(data.pick, m.question.choices.length - 1) &&
      integer(data.spent, ROUND_MS)
    ) {
      // Prefer time measured on the answering device within a small latency allowance.
      const observed = Math.max(0, Math.min(ROUND_MS, now - m.until + ROUND_MS));
      lock(m, 1, data.pick, Math.max(observed - 750, Math.min(observed, data.spent)));
    }
  }

  function presence(players: Fighter[]) {
    if (disposed) return;
    peers.clear();
    for (const p of players) {
      if (p.id !== me.id) peers.set(p.id, { id: p.id, name: p.name, avatar: p.avatar });
    }
    for (const id of invitations.keys()) if (!peers.has(id)) invitations.delete(id);
    for (const id of lastCheer.keys()) if (!peers.has(id) && id !== me.id) lastCheer.delete(id);
    const gone = (p: Fighter) => p.id !== 'bot' && p.id !== me.id && !peers.has(p.id);
    const size = replicas.size;
    for (const [id, r] of replicas) if (r.match.players.some(gone)) retire(id);
    if (
      incoming?.players.some(gone) ||
      outgoing?.players.some(gone) ||
      (active && active.phase !== 'finished' && active.players.some(gone))
    ) {
      reset('Se perdió la conexión con un jugador.');
    } else if (size !== replicas.size) publish();
  }
  function tick() {
    const now = Date.now();
    for (const [id, r] of replicas) {
      if (now - r.seen < 3 * heartbeat) continue;
      if (id === active?.id) {
        leave('Se perdió la conexión con el duelo.');
        return;
      }
      retire(id);
      publish();
    }
    if ((incoming && incoming.until <= now) || (outgoing && outgoing.until <= now)) {
      leave('La invitación venció.');
      return;
    }
    const m = active;
    if (!m || m.phase === 'finished' || m.players[0].id !== me.id) return;
    const bot = m.players[1].id === 'bot';
    if (m.phase === 'playing') {
      if (now >= m.until + (bot || m.picks[1] !== null ? 0 : 750)) {
        settle(m);
        return;
      }
      if (bot && m.picks[1] === null && now >= botAt) {
        const pick =
          (m.question.correct + (Math.random() < 0.65 ? 0 : 1 + Math.floor(Math.random() * 3))) % 4;
        lock(m, 1, pick, Math.min(ROUND_MS, now - m.until + ROUND_MS));
        return;
      }
    } else if (now >= m.until) {
      const result = outcome(m.options, m.scores, m.times, m.round);
      if (m.phase === 'reveal' && result.over) {
        host({ ...m, phase: 'finished', winner: result.winner, until: now });
        return;
      }
      const round = m.phase === 'countdown' ? 1 : m.round + 1;
      const question = round === 1 ? m.question : makeQuestion(m.options, m.id, round);
      botAt = now + 2100 + Math.floor(Math.random() * 2200);
      elapsed = [0, 0];
      host({ ...m, phase: 'playing', round, question, picks: [null, null], until: now + ROUND_MS });
      return;
    }
    if (!bot && now - lastFrame >= heartbeat) broadcast(m);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (timer) clearInterval(timer);
    replicas.clear();
    peers.clear();
  }
  return {
    invite,
    practice,
    accept,
    decline,
    leave: () => leave(),
    answer,
    cheer,
    watch,
    receive,
    peers: presence,
    dispose,
  };
}
export type DuelEngine = ReturnType<typeof createDuelEngine>;
