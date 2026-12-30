import { createDuelEngine } from './duel-engine';
import type { DuelPrize, DuelState, Fighter, DuelOptions } from './duel-types';
import {
  rankOf,
  readWallet,
  saveWallet,
  settle,
  recordArcade,
  type Wallet,
  type RecordRow,
} from './duel-wallet';
import type { Peer } from './social';
import type { Room } from './room';
import type { GameScene } from './scene';
import { outfits } from './outfits';

export type View = 'hall' | 'member' | 'challenge' | 'board' | 'film' | 'shop' | 'arcade';
type Movie = {
  id: string;
  peer: string;
  title: number;
  stage: 'request' | 'waiting' | 'screen';
  start: number;
};
type State = {
  wallet: Wallet;
  people: Peer[];
  duel: DuelState;
  prize: DuelPrize | null;
  message: string;
  view: View;
  selected: string;
  film: Movie | null;
  online: boolean;
};
export function createClub(
  room: Room,
  game: GameScene,
  me: Fighter,
  show: (open: boolean) => void,
  coins: (n: number) => void,
) {
  const listeners = new Set<() => void>();
  const profiles = new Map<string, RecordRow>();
  let gone = false,
    away = false,
    opened = false,
    lastPost = 0,
    notice = 0,
    filmTimer = 0;
  let state: State = {
    wallet: readWallet(),
    people: [],
    duel: { incoming: null, outgoing: null, live: [], active: null },
    prize: null,
    message: '',
    view: 'hall',
    selected: '',
    film: null,
    online: false,
  };
  coins(state.wallet.coins);
  saveWallet(state.wallet);
  const send = room.signal;
  function patch(update: Partial<State>) {
    if (gone) return;
    state = { ...state, ...update };
    for (const fn of listeners) fn();
  }
  function toast(message: string) {
    clearTimeout(notice);
    patch({ message });
    notice = window.setTimeout(() => patch({ message: '' }), 4200);
  }
  function setOpen(value: boolean) {
    if (opened !== value || value) show(value);
    opened = value;
  }
  function report() {
    const { key, xp, wins, points, week, outfit } = state.wallet;
    send({
      kind: 'profile',
      key,
      xp,
      wins,
      week,
      points,
      outfit,
      playing: !!state.duel.active && state.duel.active.phase !== 'finished',
    });
  }
  function refresh() {
    for (const p of room.players()) {
      const info = profiles.get(p.id);
      if (info) {
        p.friend = state.wallet.friends.includes(info.key);
        p.badge = rankOf(info.xp).name;
      }
    }
    game.peers(room.players());
    patch({ people: room.players() });
  }
  function store(w: Wallet, share = true) {
    patch({ wallet: w });
    if (!saveWallet(w)) toast('Este navegador solo conserva el avance durante la sesión.');
    coins(w.coins);
    if (share) report();
  }
  function wallet() {
    return readWallet(state.wallet);
  }
  function savePeer(p: Peer, data: Record<string, unknown>) {
    const { xp, points, wins, key, week, outfit } = data;
    if (
      typeof key !== 'string' ||
      !/^[\da-f-]{36}$/.test(key) ||
      ![xp, wins, points].every((v) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= 1e7)
    )
      return;
    const w = wallet();
    const row: RecordRow = {
      key,
      name: p.name,
      avatar: p.avatar,
      xp: Number(xp),
      wins: week === w.week ? Number(wins) : 0,
      points: week === w.week ? Number(points) : 0,
    };
    const unseen = !profiles.has(p.id);
    profiles.set(p.id, row);
    p.outfit = typeof outfit === 'string' && outfits.some((o) => o.id === outfit) ? outfit : '';
    p.dueling = data.playing === true;
    if (row.key !== w.key)
      store({ ...w, board: [...w.board.filter((entry) => entry.key !== key).slice(-62), row] }, false);
    refresh();
    if (unseen) report();
  }
  const engine = createDuelEngine({
    me,
    send,
    update(duel) {
      const before = state.duel;
      const change = duel.active?.id !== before.active?.id;
      const pop = duel.incoming && duel.incoming.id !== before.incoming?.id;
      patch({ duel, ...(change && duel.active?.phase !== 'finished' ? { prize: null } : {}) });
      if (pop || (duel.active && change)) setOpen(true);
      if (change || (duel.active?.phase === 'finished') !== (before.active?.phase === 'finished')) {
        report();
        room.setBusy(away || !!state.film || (!!duel.active && duel.active.phase !== 'finished'));
      }
    },
    notify: toast,
    finish(match, seat) {
      const result = settle(wallet(), match, seat);
      if (result.prize) {
        store(result.wallet);
        patch({ prize: result.prize });
      }
    },
  });
  const opponent = () => state.people.find((p) => p.id === state.selected);
  function navigate(view: View, selected = '') {
    patch({ view, selected, message: '', wallet: wallet() });
    setOpen(true);
  }
  function stopMovie(cancel = true) {
    const m = state.film;
    clearTimeout(filmTimer);
    if (cancel && m && m.peer && m.stage !== 'screen') send({ kind: 'film-cancel', id: m.id, to: m.peer });
    patch({ film: null });
    room.setBusy(away);
  }
  function startMovie(m: Movie, delay: number) {
    clearTimeout(filmTimer);
    patch({ film: { ...m, stage: 'screen', start: Date.now() + delay } });
    room.setBusy(true);
    setOpen(true);
  }
  function scheduleMovie(m: Movie) {
    patch({ film: m });
    room.setBusy(true);
    filmTimer = window.setTimeout(() => {
      stopMovie();
      toast('La invitación al cine caducó.');
    }, 25000);
    setOpen(true);
  }
  function book(title: number) {
    const p = opponent();
    if (state.selected && (!p || p.busy)) return toast('Tu compañero ya no está disponible.');
    const w = wallet();
    if (w.coins < (p ? 10 : 5)) return toast('Gana más yuanes en el salón de juegos.');
    const m: Movie = { id: crypto.randomUUID(), peer: p?.id || '', start: 0, title, stage: 'waiting' };
    if (!p) {
      store({ ...w, coins: w.coins - 5 });
      startMovie(m, 900);
    } else {
      scheduleMovie(m);
      send({ kind: 'film', id: m.id, title, to: p.id });
    }
  }
  function receive(from: Peer, input: unknown) {
    if (gone || !input || typeof input !== 'object') return;
    const data = input as Record<string, unknown>;
    if (data.kind === 'profile') return savePeer(from, data);
    if (typeof data.kind === 'string' && data.kind.startsWith('film')) {
      if (data.to !== me.id || typeof data.id !== 'string' || data.id.length !== 36) return;
      const m = state.film;
      if (data.kind === 'film') {
        if (
          away ||
          m ||
          state.duel.incoming ||
          state.duel.outgoing ||
          state.duel.active ||
          (state.view === 'arcade' && opened) ||
          !Number.isInteger(data.title) ||
          Number(data.title) < 0 ||
          Number(data.title) > 3
        ) {
          send({ kind: 'film-cancel', to: from.id, id: data.id });
          return;
        }
        scheduleMovie({ id: data.id, title: Number(data.title), peer: from.id, stage: 'request', start: 0 });
        return;
      }
      if (!m || m.id !== data.id || m.peer !== from.id || m.stage === 'screen') return;
      if (data.kind === 'film-cancel') {
        stopMovie(false);
        toast('Se canceló la invitación al cine.');
      }
      if (data.kind === 'film-ok' && m.stage === 'waiting' && m.start === 0) {
        const w = wallet();
        if (w.coins < 10) {
          stopMovie();
          return;
        }
        store({ ...w, coins: w.coins - 10 });
        send({ kind: 'film-start', to: from.id, id: m.id });
        startMovie(m, 1800);
      }
      if (data.kind === 'film-start' && m.stage === 'waiting' && m.start === -1) startMovie(m, 1700);
      return;
    }
    engine.receive(
      from,
      input,
      away || !!state.film || (opened && state.view === 'arcade' && !state.duel.active),
    );
  }
  function acceptMovie() {
    const m = state.film;
    if (!m || m.stage !== 'request') return;
    patch({ film: { ...m, stage: 'waiting', start: -1 } });
    send({ kind: 'film-ok', id: m.id, to: m.peer });
  }
  function done() {
    if (state.film) stopMovie();
    if (state.duel.incoming) engine.decline();
    if (state.duel.active || state.duel.outgoing) engine.leave();
    patch({ message: '', prize: null, view: 'hall', selected: '' });
    setOpen(false);
  }
  function challenge(opts: DuelOptions, target = state.selected) {
    const other = state.people.find((p) => p.id === target);
    if (!target) return engine.practice(opts);
    if (!other || other.busy || !state.online) return toast('Ese compañero ya no está disponible.');
    engine.invite({ id: other.id, avatar: other.avatar, name: other.name }, opts);
  }
  function updateProfile() {
    const w = wallet();
    if (
      w.week !== state.wallet.week ||
      w.day !== state.wallet.day ||
      w.coins !== state.wallet.coins ||
      w.outfit !== state.wallet.outfit
    ) {
      store(w);
      game.appearance(me.avatar, w.outfit);
    }
  }
  const clock = window.setInterval(updateProfile, 30000);
  window.addEventListener('storage', updateProfile);
  game.appearance(me.avatar, state.wallet.outfit);
  game.onProfile((id) =>
    id === 'club' ? navigate('hall') : id === 'shop' ? navigate('shop') : navigate('member', id),
  );
  return {
    me,
    engine,
    receive,
    book,
    stopMovie,
    acceptMovie,
    navigate,
    done,
    opponent,
    challenge,
    toast,
    get: () => state,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    connect(online: boolean) {
      patch({ online });
      if (online) report();
    },
    peers(peers: Peer[]) {
      const joined = peers.some((p) => !state.people.some((o) => o.id === p.id));
      for (const id of profiles.keys()) if (!peers.some((p) => p.id === id)) profiles.delete(id);
      patch({ people: peers });
      engine.peers(peers.map(({ id, name, avatar }) => ({ id, name, avatar })));
      if (state.film && state.film.stage !== 'screen' && !peers.some((p) => p.id === state.film?.peer)) {
        stopMovie(false);
        toast('Tu compañero salió de la sala.');
      }
      if (joined || Date.now() - lastPost > 5000) {
        lastPost = Date.now();
        report();
      }
    },
    screen(value: string) {
      away = value === 'away' || value === 'join';
      opened = value === 'club';
      room.setBusy(away || !!state.film || (!!state.duel.active && state.duel.active.phase !== 'finished'));
    },
    travel() {
      game.visitClub();
      done();
    },
    greet(id: string) {
      const p = room.players().find((p) => p.id === id);
      if (!p || p.busy) return false;
      const here = game.position();
      if (Math.hypot(p.x - here.x, p.z - here.z) > 8.9 && !room.meet(id)) {
        toast('No se pudo encontrar un sitio cerca.');
        return false;
      }
      return true;
    },
    toggleFriend() {
      const profile = profiles.get(state.selected);
      if (!profile) return toast('Esperando la conexión del jugador…');
      const w = wallet();
      const exists = w.friends.includes(profile.key);
      store(
        { ...w, friends: exists ? w.friends.filter((x) => x !== profile.key) : [...w.friends, profile.key] },
        false,
      );
      refresh();
      toast(exists ? 'Quitado de tus amigos.' : 'Añadido a tus amigos en este navegador.');
    },
    wear(id: string) {
      const w = wallet();
      const outfit = outfits.find((x) => x.id === id);
      if (!outfit) return;
      const owned = !id || w.owned.includes(id);
      if (!owned && w.coins < outfit.price) return toast('Gana más yuanes en el salón de juegos.');
      store({
        ...w,
        coins: w.coins - (owned ? 0 : outfit.price),
        outfit: id,
        owned: owned ? w.owned : [...w.owned, id],
      });
      game.appearance(me.avatar, id);
      toast(owned ? 'Conjunto puesto.' : 'Lo compraste y ya lo llevas puesto.');
    },
    arcade(mode: 0 | 1 | 2, score: number) {
      const w = wallet(),
        next = recordArcade(w, mode, score);
      store(next);
      return next.coins - w.coins;
    },
    dispose() {
      gone = true;
      clearTimeout(notice);
      clearTimeout(filmTimer);
      clearInterval(clock);
      window.removeEventListener('storage', updateProfile);
      game.onProfile(null);
      game.appearance(null, '');
      listeners.clear();
      engine.dispose();
    },
  };
}
export type Club = ReturnType<typeof createClub>;
