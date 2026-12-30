import type { Fighter } from './duel-types';
import type { GameScene } from './scene';
import type { Room } from './room';
import { distance, type Peer } from './social';
import { lines, type LineId } from './lines';
import { lineSource } from './media';
import { avatarLineSource } from './avatar-voice';
import { learningEvent } from './learning';
import { newPair, type Pair, type PrivateChannel } from './companion-channel';
import { isActivity, isQuest, cleanChat, missions, type Activity } from './companion-missions';
import { createVoice, initialCall, type CallState } from './companion-voice';

type Message = { text: string; own: boolean; at: number; line?: LineId; avatar?: number };
type Phase = 'closed' | 'hub' | 'incoming' | 'waiting' | 'active' | 'complete' | 'ended';
type State = CallState & {
  phase: Phase;
  peer?: Peer;
  activity: Activity;
  key: string;
  seat: number;
  turn: number;
  log: Message[];
  notice: string;
  reward?: number;
  muted: boolean;
  blocked: boolean;
  quiet: boolean;
  mini: boolean;
  metres: number;
  people: Peer[];
};
type Packet = Record<string, unknown>;
const blockKey = 'ming-world:online:blocked';
const quietKey = 'ming-world:online:quiet';
// Used by the street's prerecorded greetings too.
const silent = new Set<string>();
export const blockedId = (id: string) => silent.has(id);
function readBlocks(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(blockKey) || '[]');
    return Array.isArray(value) ? value.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
}
function readQuiet() {
  try {
    return localStorage.getItem(quietKey) === 'yes';
  } catch {
    return false;
  }
}

export function createCompanions(
  room: Room,
  game: GameScene,
  me: Fighter,
  earn: (id: string, amount: number) => number | void,
  show: (visible: boolean) => void,
  profile: (peer: Peer) => string | undefined = () => undefined,
  busy: () => boolean = () => false,
) {
  const listeners = new Set<() => void>();
  const blocks = new Set(readBlocks());
  const ignored = new Set<string>();
  const mutes = new Set<string>();
  const invited = new Map<string, number>();
  let state: State = {
    phase: 'closed',
    key: '',
    activity: 'intro',
    seat: 1,
    turn: 0,
    log: [],
    notice: '',
    muted: false,
    blocked: false,
    quiet: readQuiet(),
    mini: false,
    people: [],
    metres: 0,
    ...initialCall,
  };
  let gone = false,
    timeout = 0,
    timer = 0,
    retry = 0;
  let sequence = 0,
    lastRead = 0,
    inputAt = 0;
  let keys: Pair | undefined, channel: PrivateChannel | undefined;
  let remoteKey = '';
  let audio: HTMLAudioElement | undefined;
  let voice: ReturnType<typeof createVoice> | undefined;
  let queue = Promise.resolve(),
    inbound = Promise.resolve();

  function update(next: Partial<State>) {
    if (gone) return;
    state = { ...state, ...next };
    for (const fn of listeners) fn();
  }
  function blocked(peer: Peer) {
    const key = profile(peer);
    const yes = ignored.has(peer.id) || (!!key && blocks.has(key));
    if (yes || mutes.has(peer.id)) silent.add(peer.id);
    else silent.delete(peer.id);
    return yes;
  }
  const metres = () => (state.peer ? distance(state.peer, game.position()) : 0);
  const active = () => state.phase !== 'closed';
  function signal(to: string, key: string, op: string, extra: Packet = {}) {
    room.signal({ kind: 'companion', to, key, op, ...extra });
  }
  function send(op: string, extra?: Packet) {
    if (state.peer && state.key) signal(state.peer.id, state.key, op, extra);
  }
  function clear() {
    clearTimeout(timeout);
    clearTimeout(timer);
    clearTimeout(retry);
    audio?.pause();
    voice?.close();
    voice = undefined;
    keys = channel = undefined;
    remoteKey = '';
    sequence = lastRead = inputAt = 0;
    queue = inbound = Promise.resolve();
  }
  function finish(notice: string, notify = true) {
    if (notify) send('leave');
    clear();
    update({ key: '', phase: 'ended', notice, ...initialCall });
  }
  function close() {
    if (!active()) return;
    send('leave');
    clear();
    update({ phase: 'closed', key: '', log: [], peer: undefined, mini: false, ...initialCall });
    show(false);
  }
  function open(peer?: Peer) {
    if (state.mini) {
      update({ mini: false });
      show(true);
      return;
    }
    if (state.key) return;
    clear();
    update({
      phase: 'hub',
      peer,
      key: '',
      turn: 0,
      notice: '',
      seat: 1,
      log: [],
      reward: undefined,
      mini: false,
      people: room.players(),
      blocked: !!peer && blocked(peer),
      muted: !!peer && mutes.has(peer.id),
      metres: peer ? Math.floor(distance(peer, game.position())) : 0,
      ...initialCall,
    });
    show(true);
  }
  function expire(key: string) {
    timeout = window.setTimeout(() => {
      if (key === state.key) finish('La invitación ha caducado.');
    }, 30000);
  }
  function transmit(message: object) {
    const cryptoChannel = channel,
      token = state.key;
    const seq = ++sequence;
    if (!cryptoChannel) return;
    queue = queue
      .then(async () => {
        if (token !== state.key || gone) return;
        const sealed = await cryptoChannel.seal({ ...message, seq });
        if (state.key === token && !gone) send('packet', { sealed });
      })
      .catch(() => {
        if (state.key === token && !gone) finish('Se perdió la conexión.');
      });
  }
  function replay({ line, avatar }: Message) {
    if (!line) return;
    audio ??= new Audio();
    audio.pause();
    audio.src = avatar === undefined ? lineSource(line, 'npc') : avatarLineSource(line, avatar);
    void audio.play().catch(() => {});
  }
  function npc() {
    if (state.peer || !isQuest(state.activity) || state.phase !== 'active') return;
    if (state.turn % 2 === state.seat) return;
    const script = missions[state.activity];
    const turn = state.turn;
    timer = window.setTimeout(
      () => {
        if (!state.peer && state.phase === 'active' && state.turn === turn)
          advance(script.turns[turn][1], false);
      },
      turn === 0 ? 50 : 1900,
    );
  }
  function advance(line: LineId, own: boolean, help = false) {
    if (state.phase !== 'active' || !isQuest(state.activity)) return;
    const script = missions[state.activity];
    const turn = state.turn;
    if ((turn % 2 === state.seat) !== own || !script.turns[turn]) return;
    if (own) {
      const expected = script.turns[turn][1];
      learningEvent('talk', lines[expected].zh, line === expected, help);
    }
    if (line !== script.turns[turn][1]) {
      if (own) update({ notice: 'Escucha de nuevo y prueba otra respuesta.' });
      return;
    }
    const avatar = own ? me.avatar : state.peer?.avatar;
    const entry = { line, avatar, text: lines[line].zh, at: Date.now(), own };
    if (own || !state.muted) replay(entry);
    const complete = turn + 1 === script.turns.length;
    update({
      turn: turn + 1,
      phase: complete ? 'complete' : 'active',
      notice: '',
      log: [...state.log, entry],
    });
    if (own && state.peer) {
      send('step', { turn, line });
      scheduleRetry(turn, line);
    }
    if (complete) {
      const reward = earn('coop-' + state.activity, script.prize);
      update({ reward: typeof reward === 'number' ? reward : script.prize });
    } else npc();
  }
  function scheduleRetry(turn: number, line: LineId, remaining = 3) {
    clearTimeout(retry);
    const key = state.key;
    retry = window.setTimeout(() => {
      if (key !== state.key || state.turn !== turn + 1) return;
      send('step', { turn, line });
      if (remaining > 1) scheduleRetry(turn, line, remaining - 1);
    }, 1900);
  }
  function activate() {
    clearTimeout(timeout);
    if (state.activity === 'voice') {
      voice = createVoice(state.seat === 1, transmit, update, metres, () => state.muted);
    }
    update({ phase: 'active', notice: '' });
    npc();
  }
  async function start(activity: Activity) {
    if (state.phase !== 'hub' || state.blocked) return;
    const peer = state.peer;
    if (!peer && !isQuest(activity)) return;
    if (peer && (peer.busy || !room.players().some((p) => p.id === peer.id))) {
      update({ notice: 'Tu compañero no está disponible.' });
      return;
    }
    if (activity === 'voice' && metres() >= 10) {
      update({ notice: 'Acércate a menos de diez metros para iniciar la llamada.' });
      return;
    }
    const key = crypto.randomUUID();
    update({ phase: 'waiting', key, activity, seat: 1, turn: 0, log: [], notice: '' });
    if (!peer) {
      activate();
      return;
    }
    expire(key);
    try {
      if (!isQuest(activity)) {
        const identity = await newPair();
        if (gone || state.key !== key) return;
        keys = identity;
      }
      send('invite', { activity, publicKey: keys?.publicKey });
    } catch {
      if (state.key === key) finish('Esta conexión requiere un navegador actualizado con HTTPS.');
    }
  }
  async function accept() {
    if (state.phase !== 'incoming' || !state.peer) return;
    const token = state.key;
    update({ phase: 'waiting' });
    try {
      if (!isQuest(state.activity)) {
        const identity = await newPair();
        const secret = await identity.connect(remoteKey, token);
        if (gone || state.key !== token) return;
        keys = identity;
        channel = secret;
      }
      send('accept', { publicKey: keys?.publicKey });
      // Wait for the initiator to install the channel before sending data.
    } catch {
      if (token === state.key) finish('No se pudo aceptar la invitación.');
    }
  }
  function hearMessage(data: Packet) {
    const text = cleanChat(data.text);
    if (!text || state.muted || Date.now() - inputAt < 300) return;
    inputAt = Date.now();
    update({ log: [...state.log.slice(-39), { text, own: false, at: inputAt }] });
  }
  async function process(data: Packet, key: string) {
    if (gone || state.key !== key) return;
    if (data.op === 'accept' && state.phase === 'waiting' && state.seat === 1) {
      if (!isQuest(state.activity)) {
        if (!keys || typeof data.publicKey !== 'string') return;
        const secret = await keys.connect(data.publicKey, key);
        if (gone || state.key !== key) return;
        channel = secret;
      }
      send('begin');
      activate();
      return;
    }
    if (data.op === 'begin' && state.phase === 'waiting' && state.seat === 0) {
      if (isQuest(state.activity) || channel) activate();
      return;
    }
    if (state.phase !== 'active' && state.phase !== 'complete') return;
    if (isQuest(state.activity)) {
      if (data.op === 'ack' && data.turn === state.turn - 1) clearTimeout(retry);
      if (data.op !== 'step' || typeof data.turn !== 'number' || !Number.isInteger(data.turn)) return;
      const instruction = missions[state.activity].turns[data.turn];
      if (
        !instruction ||
        instruction[1] !== data.line ||
        data.turn % 2 === state.seat ||
        data.turn > state.turn
      )
        return;
      send('ack', { turn: data.turn });
      if (state.turn === data.turn) advance(instruction[1], false);
    } else if (channel && data.op === 'packet' && typeof data.sealed === 'string') {
      const message = (await channel.read(data.sealed)) as Packet;
      if (
        gone ||
        state.key !== key ||
        !message ||
        typeof message.seq !== 'number' ||
        !Number.isSafeInteger(message.seq) ||
        message.seq <= lastRead
      )
        return;
      lastRead = message.seq;
      if (state.activity === 'chat' && message.type === 'text') hearMessage(message);
      if (state.activity === 'voice') await voice?.receive(message);
    }
  }
  function receive(peer: Peer, raw: unknown) {
    if (gone || !raw || typeof raw !== 'object' || blocked(peer)) return;
    const data = raw as Packet;
    const key = data.key;
    if (
      data.kind !== 'companion' ||
      data.to !== me.id ||
      typeof key !== 'string' ||
      !/^[a-f0-9-]{36}$/.test(key)
    )
      return;
    if (data.op === 'invite') {
      if (!isActivity(data.activity) || key === state.key) return;
      const now = Date.now();
      const allow = now - (invited.get(peer.id) || 0) >= 3500;
      if (
        !allow ||
        (active() && state.phase !== 'hub') ||
        state.key ||
        state.quiet ||
        busy() ||
        document.hidden ||
        (data.activity === 'voice' && distance(peer, game.position()) >= 10)
      ) {
        signal(peer.id, key, 'unavailable');
        return;
      }
      if (!isQuest(data.activity) && (typeof data.publicKey !== 'string' || data.publicKey.length !== 88))
        return;
      invited.set(peer.id, now);
      open(peer);
      remoteKey = typeof data.publicKey === 'string' ? data.publicKey : '';
      update({ phase: 'incoming', seat: 0, key, activity: data.activity });
      expire(key);
      return;
    }
    if (!state.peer || peer.id !== state.peer.id || state.key !== key) return;
    if (data.op === 'leave' || data.op === 'unavailable') {
      if (state.phase !== 'complete')
        finish(data.op === 'leave' ? 'Tu compañero salió.' : 'Tu compañero no está disponible.', false);
      return;
    }
    inbound = inbound.then(() => process(data, key)).catch(() => {});
  }
  function mute() {
    const p = state.peer;
    if (!p) return;
    if (state.muted) mutes.delete(p.id);
    else mutes.add(p.id);
    blocked(p);
    update({ muted: mutes.has(p.id) });
    voice?.refresh();
  }
  function block() {
    const p = state.peer;
    if (!p) return;
    const key = profile(p);
    if (state.blocked) {
      ignored.delete(p.id);
      if (key) blocks.delete(key);
    } else {
      if (state.key) finish('Jugador bloqueado.');
      ignored.add(p.id);
      if (key) blocks.add(key);
    }
    try {
      localStorage.setItem(blockKey, JSON.stringify([...blocks]));
    } catch {}
    update({ blocked: blocked(p), phase: 'hub', notice: '' });
  }
  function tick() {
    if (!active() || gone) return;
    const list = room.players();
    const peer = state.peer;
    if (state.phase === 'hub' && list.map((p) => p.id).join() !== state.people.map((p) => p.id).join()) {
      update({ people: list });
    }
    if (!peer || state.phase === 'ended' || state.phase === 'complete') return;
    if (state.key && !list.some((p) => p.id === peer.id)) {
      finish('Tu compañero se desconectó.', false);
      return;
    }
    const separation = Math.floor(metres());
    if (separation !== state.metres) update({ metres: separation });
    voice?.refresh();
  }
  const ticker = window.setInterval(tick, 350);
  const blur = () => voice?.hold(false);
  const hidden = () => {
    if (document.hidden && voice) finish('La llamada terminó al salir del juego.');
  };
  window.addEventListener('blur', blur);
  document.addEventListener('visibilitychange', hidden);
  return {
    me,
    receive,
    active,
    blocked,
    close,
    open,
    start,
    accept,
    block,
    mute,
    replay,
    get: () => state,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    toggleQuiet() {
      update({ quiet: !state.quiet });
      try {
        localStorage.setItem(quietKey, state.quiet ? 'yes' : 'no');
      } catch {}
    },
    answer: (line: LineId, help = false) => advance(line, true, help),
    write(raw: string) {
      if (state.phase !== 'active' || state.activity !== 'chat' || !channel) return false;
      const text = cleanChat(raw);
      if (!text) return false;
      const at = Date.now();
      const last = state.log
        .slice()
        .reverse()
        .find((entry) => entry.own);
      if (last && at - last.at < 450) {
        update({ notice: 'Espera un momento antes de volver a enviar.' });
        return false;
      }
      transmit({ type: 'text', text });
      update({ log: [...state.log.slice(-39), { text, own: true, at }], notice: '' });
      return true;
    },
    mic: () => voice?.enable(),
    hold: (value: boolean) => voice?.hold(value),
    listen: () => voice?.play(),
    minimize() {
      if (state.activity !== 'voice' || state.phase !== 'active') return;
      update({ mini: true });
      show(false);
    },
    dispose() {
      gone = true;
      send('leave');
      clear();
      window.clearInterval(ticker);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', hidden);
      for (const person of room.players()) silent.delete(person.id);
      listeners.clear();
    },
  };
}
export type CompanionController = ReturnType<typeof createCompanions>;
