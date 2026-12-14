import { afterEach, expect, it, vi } from 'vitest';
import { createDragonSound, DRAGON_GROWL, DRAGON_THANKS } from '@/components/dragon-colors/sound';

class TestSource {
  buffer?: { url: string };
  onended: (() => void) | null = null;
  connect() {}
  disconnect() {}
  start() {}
  stop = vi.fn();
}

function player() {
  const sources: TestSource[] = [];
  const gain = { value: 0, setTargetAtTime: vi.fn() };
  const document = Object.assign(new EventTarget(), { hidden: false });
  const fetch = vi.fn(async (url: string) => new Response(url));
  vi.stubGlobal('document', document);
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('fetch', fetch);
  vi.stubGlobal('Audio', class {
    paused = true;
    async play() { this.paused = false; }
    pause() { this.paused = true; }
    removeAttribute() {}
    load() {}
  });
  vi.stubGlobal('AudioContext', class {
    state = 'running';
    currentTime = 0;
    createGain() { return { gain, connect: vi.fn() }; }
    createMediaElementSource() { return { connect: (target: GainNode) => target }; }
    async decodeAudioData(bytes: ArrayBuffer) {
      return { url: new TextDecoder().decode(bytes), duration: 0.5 };
    }
    createBufferSource() {
      const source = new TestSource();
      sources.push(source);
      return source;
    }
    async close() {}
  });
  const sound = createDragonSound();
  sound.unlock();
  async function started(url: string) {
    await vi.waitFor(() => expect(sources.some(source => source.buffer?.url === url)).toBe(true));
    return sources.findLast(source => source.buffer?.url === url)!;
  }
  return { sound, sources, fetch, document, started, gain };
}
afterEach(() => vi.unstubAllGlobals());

it('baja la música un 20 % al comenzar y durante la voz, y recupera el volumen de la calle al terminar', async () => {
  const { sound, gain, started } = player();
  sound.setMusic(true);
  expect(gain.value).toBeCloseTo(0.48 * 0.8);
  const instruction = sound.speak('/maestro.mp3');
  const voice = await started('/maestro.mp3');
  expect(gain.setTargetAtTime.mock.lastCall?.[0]).toBeCloseTo(0.09 * 0.8);
  voice.onended?.();
  await instruction;
  expect(gain.setTargetAtTime.mock.lastCall?.[0]).toBeCloseTo(0.48 * 0.8);
  sound.dispose();
});

it('deja el canal de las mascotas a la voz humana incluso si ya está sonando el maullido', async () => {
  const { sound, started } = player();
  expect(sound.tryPetSound('cat')).toBe(true);
  const cat = await started('/audio/dragon-colors/effects/cat.mp3');
  expect(sound.tryNeighborVoice('/vecina.mp3')).toBe(true);
  expect(cat.stop).toHaveBeenCalledOnce();
  const neighbor = await started('/vecina.mp3');
  sound.stopPetSound();
  expect(neighbor.stop).not.toHaveBeenCalled();
  expect(sound.tryPetSound('dog')).toBe(false);
  neighbor.onended?.();
  expect(sound.tryPetSound('dog')).toBe(true);
  sound.dispose();
});

it('espera al maestro y reutiliza solo el gruñido de la etapa elegida y el agradecimiento', async () => {
  const { sound, started, sources, fetch } = player();
  sound.prepareFinale('young');
  expect(fetch.mock.calls.map(([url]) => url)).toEqual([DRAGON_GROWL.young, DRAGON_THANKS]);
  const order = sound.speak('/maestro.mp3');
  const teacher = await started('/maestro.mp3');
  const growl = sound.speakFinaleCue(DRAGON_GROWL.young);
  expect(sources).toHaveLength(1);
  teacher.onended?.();
  await order;
  (await started(DRAGON_GROWL.young)).onended?.();
  await expect(growl).resolves.toBe(true);
  const thanks = sound.speakFinaleCue(DRAGON_THANKS);
  (await started(DRAGON_THANKS)).onended?.();
  await expect(thanks).resolves.toBe(true);
  expect(fetch).toHaveBeenCalledTimes(3);
  sound.dispose();
});

it('cancela al ocultar la pestaña, también antes de decodificar o cuando el final espera al maestro', async () => {
  const { sound, sources, document, fetch } = player();
  const speech = sound.speak('/maestro.mp3');
  const waiting = sound.speakFinaleCue(DRAGON_THANKS);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  await expect(waiting).resolves.toBe(false);
  await speech;
  expect(sources).toHaveLength(0);
  document.hidden = false;
  const interrupted = sound.speakFinaleCue(DRAGON_THANKS);
  sound.stopVoice();
  await expect(interrupted).resolves.toBe(false);
  fetch.mockResolvedValueOnce(new Response(null, { status: 404 }));
  await expect(sound.speakFinaleCue('/ausente.mp3')).resolves.toBe(true);
  expect(sources).toHaveLength(0);
  sound.dispose();
});

it('reintenta un fallo transitorio antes de dar por perdido el sonido final', async () => {
  const { sound, fetch, started } = player();
  fetch.mockResolvedValueOnce(new Response(null, { status: 503 }));
  const thanks = sound.speakFinaleCue(DRAGON_THANKS);
  (await started(DRAGON_THANKS)).onended?.();
  await expect(thanks).resolves.toBe(true);
  expect(fetch).toHaveBeenCalledTimes(2);
  sound.dispose();
});
