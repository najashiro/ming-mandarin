import { RealtimeClient } from '@supabase/realtime-js';
import { fixedPeople } from './crowd';
import type { GameScene } from './scene';
import {
  beside,
  capacity,
  distance,
  earshot,
  entrances,
  readMember,
  readPacket,
  type Identity,
  type Member,
  type OnlineConfig,
  type Packet,
  type Peer,
  type Phrase,
} from './social';

type Remote = {
  peer: Peer;
  seq: number;
  lastSpoke: number;
  precedesMe: boolean;
};
export type Connection = 'joining' | 'connected' | 'reconnecting' | 'full' | 'unavailable';
type Events = {
  status: (state: Connection) => void;
  people: (players: Peer[]) => void;
  hear: (from: Peer, phrase: Phrase) => void;
  signal: (from: Peer, data: unknown) => void;
};

// Presence maintains a roster. Movement and preset messages are transient
// broadcasts. No auth session, microphone data, or mission state is shared.
export function joinRoom(config: OnlineConfig, me: Identity, game: GameScene, events: Events) {
  const id = crypto.randomUUID();
  const joined = Date.now();
  let entrance = 0;
  const remotes = new Map<string, Remote>();
  let connected = false,
    seated = false,
    busy = false,
    stopped = false;
  let seq = 0,
    lastSend = 0,
    lastSpeech = -Infinity,
    retry = 0;
  let last: Packet | undefined;
  let client: RealtimeClient | null = null;
  let channel: ReturnType<RealtimeClient['channel']> | null = null;
  let reconnectTimer = 0,
    timeout = 0,
    sleepTimer = 0;
  const controller = new AbortController();
  const { signal } = controller;
  const players = () => Array.from(remotes.values(), (v) => v.peer);
  function publish() {
    const people = players();
    game.peers(people);
    events.people(people);
  }
  function send(force: boolean, phrase: Phrase | null = null) {
    if (!connected || !channel || !client?.isConnected() || !remotes.size) return;
    const now = performance.now();
    // Budget for fan-out in a full room. No traffic while exploring alone.
    const interval = Math.max(125, remotes.size * (remotes.size + 1) * 13);
    if (!force && now - lastSend < interval) return;
    const pose = game.position();
    if (
      !force &&
      last &&
      now - lastSend < 5000 &&
      last.busy === busy &&
      last.x === pose.x &&
      last.z === pose.z &&
      last.heading === pose.heading
    )
      return;
    lastSend = now;
    last = { id, ...pose, busy, seq: ++seq, phrase };
    void channel.send({ type: 'broadcast', event: 'player', payload: last }).catch(() => {});
  }

  function receive(raw: unknown) {
    const msg = readPacket(raw);
    if (!msg) return;
    const remote = remotes.get(msg.id);
    if (!remote || msg.seq <= remote.seq) return;
    const now = performance.now();
    const firstContact = remote.seq < 0;
    remote.seq = msg.seq;
    const peer = remote.peer;
    peer.x = msg.x;
    peer.z = msg.z;
    peer.heading = msg.heading;
    const availabilityChanged = peer.busy !== msg.busy;
    peer.busy = msg.busy;
    if (firstContact) {
      // A presence diff can arrive after both clients have already spawned.
      // Resolve the overlap only for the newcomer, before they start moving.
      const here = game.position();
      if (remote.precedesMe && distance(here, entrances[entrance]) < 0.01 && distance(here, peer) < 0.8) {
        const free = entrances.findIndex((spot) => players().every((p) => distance(p, spot) > 0.9));
        if (free !== -1) {
          entrance = free;
          game.meet(entrances[free]);
        }
      }
      // The peer might have missed our first broadcast while waiting for its roster.
      send(true);
    }
    if (
      msg.phrase &&
      !busy &&
      !document.hidden &&
      now - remote.lastSpoke > 1100 &&
      distance(peer, game.position()) <= earshot
    ) {
      remote.lastSpoke = now;
      peer.phrase = msg.phrase;
      events.hear(peer, msg.phrase);
    }
    // Movement only updates the 3D layer. A change of availability must
    // also refresh open invitations and opponent selectors in the club.
    if (availabilityChanged) publish();
    else game.peers(players());
  }
  function sync(state: Record<string, unknown[]>) {
    const members: Member[] = [];
    for (const [key, entries] of Object.entries(state)) {
      const member = readMember(key, entries[0]);
      if (member) members.push(member);
    }
    members.sort((a, b) => a.joined - b.joined || a.id.localeCompare(b.id));
    const seat = members.findIndex((p) => p.id === id);
    if (seat < 0) return;
    if (seat >= capacity) {
      close();
      events.status('full');
      return;
    }
    const here = members.slice(0, capacity).filter((p) => p.id !== id);
    for (const key of remotes.keys()) if (!here.some((p) => p.id === key)) remotes.delete(key);
    for (const m of here) {
      if (remotes.has(m.id)) continue;
      const pose = entrances[members.indexOf(m)];
      remotes.set(m.id, {
        peer: { ...m, ...pose, phrase: null, busy: false },
        seq: -1,
        precedesMe: members.indexOf(m) < seat,
        lastSpoke: -Infinity,
      });
    }
    if (!seated || (seat > entrance && distance(game.position(), entrances[entrance]) < 0.01)) {
      entrance = seat;
      game.meet(entrances[seat]);
      seated = true;
    }
    window.clearTimeout(timeout);
    retry = 0;
    if (!connected) events.status('connected');
    connected = true;
    publish();
    send(true);
  }
  function disconnect() {
    window.clearTimeout(timeout);
    window.clearTimeout(reconnectTimer);
    const old = client;
    client = null;
    channel = null;
    connected = false;
    if (remotes.size) {
      remotes.clear();
      publish();
    }
    if (old) void old.disconnect().catch(() => {});
  }
  function reconnect() {
    disconnect();
    if (stopped) return;
    if (!seated && ++retry >= 3) {
      close();
      events.status('unavailable');
      return;
    }
    events.status(seated ? 'reconnecting' : 'joining');
    if (!document.hidden) reconnectTimer = window.setTimeout(connect, seated ? 2400 : 1200);
  }
  function connect() {
    if (client || stopped) return;
    window.clearTimeout(reconnectTimer);
    const socket = new RealtimeClient(config.url.replace(/^https:/, 'wss:') + '/realtime/v1', {
      params: { apikey: config.key },
    });
    const room = socket.channel('ming-world-' + config.channel, {
      config: { presence: { key: id }, broadcast: { self: false } },
    });
    client = socket;
    channel = room;
    timeout = window.setTimeout(reconnect, 10000);
    room
      .on('presence', { event: 'sync' }, () => {
        if (channel === room) sync(room.presenceState());
      })
      .on('broadcast', { event: 'player' }, ({ payload }) => {
        if (channel === room && connected) receive(payload);
      })
      .on('broadcast', { event: 'club-v1' }, ({ payload }) => {
        if (channel !== room || !connected || !payload || typeof payload.id !== 'string') return;
        const peer = remotes.get(payload.id)?.peer;
        if (peer && payload.data && typeof payload.data === 'object') events.signal(peer, payload.data);
      })
      .subscribe(async (status) => {
        if (channel !== room) return;
        if (status === 'SUBSCRIBED') {
          const ok = await room.track({ name: me.name, avatar: me.avatar, joined }).catch(() => 'error');
          if (ok !== 'ok' && channel === room) reconnect();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') reconnect();
      });
  }
  function sleep() {
    if (stopped) return;
    disconnect();
    events.status(seated ? 'reconnecting' : 'joining');
  }
  function wake() {
    clearTimeout(sleepTimer);
    if (document.hidden) sleepTimer = window.setTimeout(sleep, 12000);
    else if (!client) connect();
    else send(true);
  }
  function close() {
    stopped = true;
    controller.abort();
    clearInterval(ticker);
    clearTimeout(sleepTimer);
    disconnect();
  }
  const ticker = window.setInterval(() => {
    if (!connected || document.hidden) return;
    send(false);
    for (const entry of remotes.values()) {
      if (entry.peer.phrase && performance.now() - entry.lastSpoke > 3600) {
        entry.peer.phrase = null;
        game.peers(players());
      }
    }
  }, 65);
  document.addEventListener('visibilitychange', wake, { signal });
  window.addEventListener('pagehide', sleep, { signal });
  window.addEventListener('pageshow', wake, { signal });
  window.addEventListener('online', wake, { signal });
  window.addEventListener('offline', sleep, { signal });
  connect();

  return {
    close,
    players,
    id,
    signal(data: unknown) {
      if (!connected || !client?.isConnected() || !channel || !remotes.size) return;
      void channel.send({ type: 'broadcast', event: 'club-v1', payload: { id, data } }).catch(() => {});
    },
    setBusy(value: boolean) {
      if (value === busy) return;
      busy = value;
      send(true);
    },
    meet(key: string) {
      const peer = remotes.get(key)?.peer;
      if (!peer || peer.busy) return false;
      const point = beside(peer, [...players(), ...fixedPeople]);
      if (!point) return false;
      game.meet(point);
      send(true);
      return true;
    },
    speak(phrase: Phrase) {
      const now = performance.now();
      if (
        !connected ||
        now - lastSpeech < 1200 ||
        !players().some((p) => !p.busy && distance(p, game.position()) <= earshot)
      )
        return false;
      lastSpeech = now;
      send(true, phrase);
      return true;
    },
  };
}
export type Room = ReturnType<typeof joinRoom>;
