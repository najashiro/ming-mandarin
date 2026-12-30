// Relative pitch is measured in semitones. The comparison ignores absolute
// register and speaking rate, which vary substantially between speakers.
export type PitchCurve = number[];
const frequency = 8000;
const hop = 80;
const windowSize = 360;
const minPeriod = 16;
const maxPeriod = 110;
const bins = 18;
function median(values: number[]) {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}
function mono(samples: Float32Array, rate: number) {
  const step = rate / frequency;
  const result = new Float32Array(Math.floor(Math.min(samples.length, rate * 3) / step));
  for (let i = 0; i < result.length; i++) {
    const start = Math.floor(i * step),
      end = Math.min(Math.floor((i + 1) * step), samples.length);
    let sum = 0;
    for (let j = start; j < end; j++) sum += samples[j];
    result[i] = sum / Math.max(1, end - start);
  }
  return result;
}
function framePitch(frame: Float32Array, corr: Float32Array) {
  // Normalized autocorrelation on equal-length windows, with sub-sample
  // peak interpolation. Prefer the first good peak to avoid octave errors.
  const n = windowSize - maxPeriod - 1;
  let energy = 0,
    peak = 0;
  for (let i = 0; i < n; i++) energy += frame[i] * frame[i];
  if (!energy) return 0;
  for (let lag = minPeriod - 1; lag <= maxPeriod + 1; lag++) {
    let cross = 0,
      shifted = 0;
    for (let i = 0; i < n; i++) {
      const value = frame[i + lag];
      cross += value * frame[i];
      shifted += value * value;
    }
    corr[lag] = cross / Math.sqrt(energy * shifted + 1e-12);
    if (lag >= minPeriod && lag <= maxPeriod) peak = Math.max(peak, corr[lag]);
  }
  if (peak < 0.71) return 0;
  for (let lag = minPeriod; lag <= maxPeriod; lag++) {
    const prev = corr[lag - 1],
      curr = corr[lag],
      next = corr[lag + 1];
    if (curr >= prev && curr > next && curr >= Math.max(0.71, peak * 0.91)) {
      const offset = (0.5 * (prev - next)) / (prev - 2 * curr + next);
      return frequency / (lag + offset);
    }
  }
  return 0;
}

export function contour(samples: Float32Array, rate: number): PitchCurve | null {
  if (!Number.isFinite(rate) || rate < frequency || rate > 192000) return null;
  const wave = mono(samples, rate);
  const peaks: number[] = [];
  for (let base = 0; base + windowSize <= wave.length; base += hop) {
    let energy = 0;
    for (let j = base; j < base + windowSize; j++) energy += wave[j] * wave[j];
    peaks.push(Math.sqrt(energy / windowSize));
  }
  if (!peaks.length) return null;
  const maximum = Math.max(...peaks);
  if (!(maximum > 0.006)) return null;
  const gate = Math.max(0.003, 0.115 * maximum);
  const frame = new Float32Array(windowSize),
    corr = new Float32Array(maxPeriod + 2);
  const groups: { t: number; f: number }[][] = [];
  for (let i = 0; i < peaks.length; i++) {
    if (peaks[i] < gate) continue;
    const offset = i * hop;
    let mean = 0;
    for (let j = 0; j < windowSize; j++) mean += wave[offset + j] / windowSize;
    for (let j = 0; j < windowSize; j++) frame[j] = wave[offset + j] - mean;
    const hz = framePitch(frame, corr);
    if (!hz) continue;
    let group = groups.at(-1);
    if (!group || i - group.at(-1)!.t > 8) {
      group = [];
      groups.push(group);
    }
    group.push({ t: i, f: 12 * Math.log2(hz) });
  }
  const group = groups.sort((a, b) => b.length - a.length)[0];
  if (!group || group.length < 12) return null;
  const base = median(group.map((p) => p.f));
  const voiced = group.filter(({ f }) => Math.abs(f - base) < 9);
  if (voiced.length < 12 || voiced.length < group.length * 0.67) return null;
  const span = voiced.at(-1)!.t - voiced[0].t;
  if (span > 135 || voiced.length < span * 0.56) return null;
  const pitches = voiced.map((p, i) => median(voiced.slice(Math.max(0, i - 2), i + 3).map((x) => x.f)));
  const jump = pitches.filter((f, i) => i > 0 && Math.abs(pitches[i - 1] - f) > 2.7).length;
  if (jump > 2) return null;
  const curve = Array.from({ length: bins }, (_, i) => {
    const t = voiced[0].t + (span * i) / (bins - 1);
    const next = voiced.findIndex((v) => v.t >= t);
    if (next < 0) return pitches.at(-1)!;
    if (!next) return pitches[0];
    const a = voiced[next - 1].t,
      b = voiced[next].t;
    return pitches[next - 1] + ((pitches[next] - pitches[next - 1]) * (t - a)) / (b - a);
  });
  const center = curve.reduce((sum, v) => sum + v, 0) / curve.length;
  return curve.map((x) => x - center);
}
export function compareContour(model: PitchCurve, attempt: PitchCurve) {
  const error = Math.sqrt(model.reduce((sum, v, i) => sum + (attempt[i] - v) ** 2, 0) / model.length);
  const delta = (p: PitchCurve) => median(p.slice(-3)) - median(p.slice(0, 3));
  const change = delta(attempt);
  const goal = delta(model);
  const range = (p: PitchCurve) => Math.max(...p) - Math.min(...p);
  const steep = Math.abs(goal) > 1.65;
  const sameDirection =
    !steep || (Math.sign(change) === Math.sign(goal) && Math.abs(change) > Math.abs(goal) * 0.35);
  const nearlyLevel = range(model) < 2;
  const strong = range(model) > 3;
  return {
    close:
      error < 1.85 &&
      sameDirection &&
      (!nearlyLevel || range(attempt) < 3.1) &&
      (!strong || range(attempt) > range(model) * 0.39),
    change,
    goal,
    error,
  };
}
