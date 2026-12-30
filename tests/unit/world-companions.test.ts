import { existsSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createCompanions,
  blockedId,
  type CompanionController,
} from '@/components/world/companion-controller';
import { newPair } from '@/components/world/companion-channel';
import { proximity } from '@/components/world/companion-voice';
import { choices, cleanChat, missions } from '@/components/world/companion-missions';
import { avatarLineSource } from '@/components/world/avatar-voice';
import { lineSource } from '@/components/world/media';
import type { Room } from '@/components/world/room';
import type { Peer } from '@/components/world/social';
import type { GameScene } from '@/components/world/scene';

const active: CompanionController[] = [];
const played: string[] = [];
beforeEach(() => {
  played.length = 0;
  vi.stubGlobal(
    'window',
    Object.assign(new EventTarget(), { setInterval, clearInterval, setTimeout, clearTimeout }),
  );
  vi.stubGlobal('document', new EventTarget());
  vi.stubGlobal(
    'Audio',
    class {
      src = '';
      pause() {}
      async play() {
        played.push(this.src);
      }
    },
  );
});
afterEach(() => {
  active.splice(0).forEach((c) => c.dispose());
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const person = (name: string, x: number, avatar: number): Peer => ({
  id: crypto.randomUUID(),
  name,
  avatar,
  busy: false,
  x,
  z: 0,
  heading: 0,
  phrase: null,
});
function pair(callerAvatar = 0, guestAvatar = 1) {
  const a = person('Ana', 0, callerAvatar),
    b = person('Bao', 2, guestAvatar);
  const players: CompanionController[] = [];
  const packets: unknown[] = [];
  const earn = vi.fn((_id: string, amount: number) => amount);
  [a, b].forEach((me, index) => {
    const partner = index ? a : b;
    const room = {
      players: () => [partner],
      signal: (data: unknown) => {
        packets.push(data);
        queueMicrotask(() => players[1 - index].receive(me, data));
      },
    } as Room;
    const c = createCompanions(room, { position: () => me } as unknown as GameScene, me, earn, () => {});
    players.push(c);
    active.push(c);
  });
  const [caller, guest] = players;
  caller.open(b);
  return { caller, guest, earn, a, b, packets };
}

describe('Compañeros de Pekín', () => {
  it('proporciona tres opciones distintas y una grabación existente para cada turno', () => {
    for (const mission of Object.values(missions)) {
      mission.turns.forEach((prompt, turn) => {
        const options = choices(prompt, 'abcd', turn);
        expect(options).toContain(prompt[1]);
        expect(new Set(options).size).toBe(3);
        if (turn % 2 === 0) expect(existsSync('public' + lineSource(prompt[1], 'npc'))).toBe(true);
        const sources = [0, 1, 2, 3].map((avatar) => avatarLineSource(prompt[1], avatar));
        expect(sources, prompt[1]).toEqual([sources[0], sources[1], sources[0], sources[1]]);
        expect(sources[0], prompt[1]).not.toBe(sources[1]);
        for (const src of new Set(sources)) expect(existsSync('public' + src), src).toBe(true);
      });
    }
  });
  it.each(['market', 'intro'] as const)(
    'completa %s por turnos sin pasar por alto errores ni repetir premios',
    async (activity) => {
      const { caller, guest, earn, a, b } = pair();
      await caller.start(activity);
      expect(guest.get().phase).toBe('incoming');
      await guest.accept();
      await vi.waitFor(() => expect(guest.get().phase).toBe('active'));
      const script = missions[activity];
      caller.answer(script.turns[0][1]);
      expect(caller.get().turn).toBe(0);
      guest.answer(script.turns[0][2]);
      expect(guest.get().turn).toBe(0);
      for (const [turn, prompt] of script.turns.entries()) {
        const [actor, recipient] = turn % 2 ? [caller, guest] : [guest, caller];
        actor.answer(prompt[1]);
        await vi.waitFor(() => expect(recipient.get().turn).toBe(turn + 1), { interval: 3 });
        recipient.receive(turn % 2 ? a : b, {
          kind: 'companion',
          key: recipient.get().key,
          to: recipient.me.id,
          op: 'step',
          turn,
          line: prompt[1],
        });
      }
      expect(earn).toHaveBeenCalledTimes(2);
      expect(earn).toHaveBeenCalledWith('coop-' + activity, script.prize);
      expect([caller, guest].every((c) => c.get().phase === 'complete')).toBe(true);
    },
  );
  it.each([
    [0, 1],
    [3, 2],
  ])('reproduce la voz de quien habló en ambos dispositivos y en el historial (%i, %i)', async (a, b) => {
    const { caller, guest } = pair(a, b);
    await caller.start('intro');
    await guest.accept();
    await vi.waitFor(() => expect(guest.get().phase).toBe('active'));
    guest.answer('introHello');
    await vi.waitFor(() => expect(caller.get().turn).toBe(1));
    caller.answer('hi');
    await vi.waitFor(() => expect(guest.get().turn).toBe(2));
    const greeting = avatarLineSource('introHello', b);
    const reply = avatarLineSource('hi', a);
    expect(played).toEqual([greeting, greeting, reply, reply]);

    caller.me.avatar = b;
    guest.me.avatar = a;
    for (const client of [caller, guest]) {
      played.length = 0;
      for (const entry of client.get().log) client.replay(entry);
      expect(played).toEqual([greeting, reply]);
    }
  });
  it('hace posible la misión aunque no haya nadie conectado', async () => {
    vi.useFakeTimers();
    Object.assign(window, { setInterval, clearInterval, setTimeout, clearTimeout });
    const { caller, earn } = pair();
    caller.open();
    await caller.start('intro');
    for (const [turn, prompt] of missions.intro.turns.entries()) {
      if (turn % 2) caller.answer(prompt[1]);
      else vi.advanceTimersByTime(2100);
      const src = turn % 2 ? avatarLineSource(prompt[1], caller.me.avatar) : lineSource(prompt[1], 'npc');
      expect(played.at(-1)).toBe(src);
      caller.replay(caller.get().log[turn]);
      expect(played.at(-1)).toBe(src);
    }
    expect(caller.get().phase).toBe('complete');
    expect(earn).toHaveBeenCalledTimes(1);
  });
  it('requiere consentimiento y mantiene el texto fuera de las señales en claro', async () => {
    const { caller, guest, packets } = pair();
    await caller.start('chat');
    await vi.waitFor(() => expect(guest.get().phase).toBe('incoming'));
    expect(caller.write('mensaje de prueba')).toBe(false);
    await guest.accept();
    await vi.waitFor(() => expect(guest.get().phase).toBe('active'));
    expect(caller.write('mensaje de prueba')).toBe(true);
    await vi.waitFor(() => expect(guest.get().log.at(-1)?.text).toBe('mensaje de prueba'));
    expect(JSON.stringify(packets)).not.toContain('mensaje de prueba');
    guest.close();
    expect(guest.get().log).toEqual([]);
    await vi.waitFor(() => expect(caller.get().phase).toBe('ended'));
  });
  it('bloquea las invitaciones, permite revertir el bloqueo y silenciar un solo alias', async () => {
    const { caller, guest, a } = pair();
    guest.open(a);
    guest.mute();
    expect(blockedId(a.id)).toBe(true);
    guest.mute();
    expect(blockedId(a.id)).toBe(false);
    guest.block();
    expect(guest.blocked(a)).toBe(true);
    await caller.start('intro');
    expect(guest.get().phase).toBe('hub');
    guest.block();
    expect(guest.blocked(a)).toBe(false);
  });
  it('frena mensajes vacíos, excesivos y llamadas fuera de radio', async () => {
    expect(cleanChat('  你好！ ')).toBe('你好！');
    expect(cleanChat('ab'.repeat(100))).toBe('');
    expect(cleanChat('\u200e\u202e')).toBe('');
    expect([0, 2, 6, 10, 20].map(proximity)).toEqual([1, 1, 0.5, 0, 0]);
    const { caller, guest, b } = pair();
    b.x = 12;
    await caller.start('voice');
    expect(guest.get().phase).toBe('closed');
    expect(caller.get().notice).toContain('Acércate');
  });
  it('vincula los mensajes al canal aceptado y rechaza los de una sesión anterior', async () => {
    const a = await newPair(),
      b = await newPair();
    const first = await a.connect(b.publicKey, 'first');
    const other = await b.connect(a.publicKey, 'first');
    const later = await b.connect(a.publicKey, 'later');
    const packet = await first.seal({ text: 'Hola' });
    expect(await other.read(packet)).toEqual({ text: 'Hola' });
    await expect(later.read(packet)).rejects.toThrow();
  });
});
