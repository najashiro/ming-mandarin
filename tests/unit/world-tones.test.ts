import { expect, it, describe } from 'vitest';
import { contour, compareContour } from '../../components/world/tone-contour';
import { wordRows } from '../../components/world/duel-vocab';

function voice(f: number, pitch: (x: number) => number, rate = 24000, length = 0.52) {
  const out = new Float32Array(Math.floor(rate * (length + 0.18)));
  let phase = 0;
  for (let i = 0; i < length * rate; i++) {
    const t = i / (length * rate);
    const hz = f * 2 ** (pitch(t) / 12);
    phase += (2 * Math.PI * hz) / rate;
    out[Math.floor(0.11 * rate) + i] =
      (0.45 * Math.sin(phase) + 0.21 * Math.sin(phase * 2) + 0.16 * Math.sin(phase * 3)) *
      Math.min(1, t * 12, (1 - t) * 15);
  }
  return out;
}
const tones = [() => 0, (x: number) => x * 6, (x: number) => Math.abs(x - 0.5) * 12, (x: number) => -8 * x];

describe('Práctica local de tonos', () => {
  it('solo usa sílabas y audios del archivo de Míng', () => {
    for (const zh of '书三七八茶龙十忙狗渴五水坐兔四困')
      expect(wordRows.find((w) => w[2] === zh)?.[6]).toMatch(/^\/audio\/mandarin\//);
  });
  it('permite comparar una voz más grave o aguda a otro ritmo', () => {
    for (const tone of tones) {
      const ref = contour(voice(124, tone), 24000)!;
      const other = contour(voice(282, tone, 44100, 0.34), 44100)!;
      expect(compareContour(ref, other).close).toBe(true);
    }
  });
  it('distingue curvas opuestas y planas', () => {
    const [level, up, dip, down] = tones.map((tone) => contour(voice(170, tone), 24000)!);
    expect(compareContour(up, down).close).toBe(false);
    expect(compareContour(level, dip).close).toBe(false);
    expect(compareContour(dip, level).close).toBe(false);
    expect(compareContour(down, level).close).toBe(false);
  });
  it('ignora silencio, pulsos cortos y ruido', () => {
    const noise = new Float32Array(48000);
    let n = 125;
    for (let i = 0; i < noise.length; i++) {
      n = (n * 16807) % 2147483647;
      noise[i] = n / 2147483647 - 0.5;
    }
    expect(contour(noise, 48000)).toBeNull();
    expect(contour(new Float32Array(44100), 44100)).toBeNull();
    expect(contour(voice(100, tones[0], 48000, 0.07), 48000)).toBeNull();
    expect(contour(noise, 0)).toBeNull();
  });
});
