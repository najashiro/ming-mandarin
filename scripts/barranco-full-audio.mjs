// Offline assembly of the six validated clips. No TTS or other network requests.
// Usage: FFMPEG_PATH=/path/to/ffmpeg node scripts/barranco-full-audio.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
const data = JSON.parse(await readFile(path.join(root, 'data/rehearsals/barranco-oral.json'), 'utf8'));
const audio = JSON.parse(await readFile(path.join(root, 'data/rehearsals/barranco-oral-audio.json'), 'utf8'));
const sourceEvidence = JSON.parse(await readFile(path.join(root, 'docs/barranco-oral-audio-verification.json'), 'utf8'));
const mediaPath = path.join(root, 'data/rehearsals/barranco-practice-media.json');
const evidencePath = path.join(root, 'docs/barranco-full-audio-verification.json');
const directory = path.join(root, 'public/audio/barranco-oral');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const sampleRate = 24000;
const pauseSeconds = 0.45;
const silence = Buffer.alloc(Math.round(sampleRate * pauseSeconds) * 2);
const decode = file => execFileSync(ffmpeg, ['-v', 'error', '-i', file, '-f', 's16le', '-ar', String(sampleRate), '-ac', '1', 'pipe:1'], { maxBuffer: 32 * 1024 * 1024 });
assert.equal(data.turns.length, 6);
const plan = [];
const parts = [];
let sampleCursor = 0;
for (const [index, turn] of data.turns.entries()) {
  const clip = audio.clips[turn.id];
  assert(clip && clip.hanzi === turn.hanzi && clip.pinyin === turn.pinyin, 'Text/audio mismatch: ' + turn.id);
  const bytes = await readFile(path.join(root, 'public', clip.src));
  assert.equal(hash(bytes), clip.sha256, 'Source audio hash mismatch: ' + turn.id);
  assert.equal(sourceEvidence.clips[turn.id].sha256, clip.sha256);
  assert(sourceEvidence.clips[turn.id].audible && sourceEvidence.clips[turn.id].speechContentMatch, 'Unverified source clip: ' + turn.id);
  const pcm = decode(path.join(root, 'public', clip.src));
  assert(pcm.length > 0 && pcm.length % 2 === 0);
  plan.push({ id: turn.id, hanzi: turn.hanzi, src: clip.src, sourceSha256: clip.sha256, startSeconds: sampleCursor / sampleRate, durationSeconds: pcm.length / 2 / sampleRate, pauseAfterSeconds: index < data.turns.length - 1 ? pauseSeconds : 0 });
  parts.push(pcm);
  sampleCursor += pcm.length / 2;
  if (index < data.turns.length - 1) {
    parts.push(silence);
    sampleCursor += silence.length / 2;
  }
}

const expectedPcm = Buffer.concat(parts);
const expectedDurationSeconds = expectedPcm.length / 2 / sampleRate;
const temporaryDirectory = await mkdtemp(path.join(tmpdir(), 'barranco-full-audio-'));
let fullAudio;
let checks;
try {
  const temporaryFile = path.join(temporaryDirectory, 'full.mp3');
  execFileSync(ffmpeg, ['-v', 'error', '-f', 's16le', '-ar', String(sampleRate), '-ac', '1', '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', '128k', '-map_metadata', '-1', '-y', temporaryFile], { input: expectedPcm, maxBuffer: 32 * 1024 * 1024 });
  const combinedPcm = decode(temporaryFile);
  assert.equal(combinedPcm.length, expectedPcm.length, 'Combined audio sample count changed.');
  const comparisons = plan.map(segment => {
    const start = Math.round(segment.startSeconds * sampleRate);
    const count = Math.round(segment.durationSeconds * sampleRate);
    let cross = 0, originalPower = 0, outputPower = 0;
    for (let index = start; index < start + count; index++) {
      const original = expectedPcm.readInt16LE(index * 2);
      const output = combinedPcm.readInt16LE(index * 2);
      cross += original * output;
      originalPower += original * original;
      outputPower += output * output;
    }
    const correlation = cross / Math.sqrt(originalPower * outputPower);
    assert(correlation > 0.97, 'Combined segment differs from its validated source: ' + segment.id);
    return { id: segment.id, sourceCorrelation: correlation };
  });
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ headless: true });
  let browserSignal;
  try {
    const page = await browser.newPage();
    browserSignal = await page.evaluate(async encoded => {
      const context = new AudioContext();
      try {
        const buffer = await context.decodeAudioData(Uint8Array.from(atob(encoded), value => value.charCodeAt(0)).buffer);
        let power = 0, peak = 0;
        for (const sample of buffer.getChannelData(0)) { power += sample * sample; peak = Math.max(peak, Math.abs(sample)); }
        return { durationSeconds: buffer.duration, rms: Math.sqrt(power / buffer.length), peak };
      } finally { await context.close(); }
    }, (await readFile(temporaryFile)).toString('base64'));
  } finally { await browser.close(); }
  assert(Math.abs(browserSignal.durationSeconds - expectedDurationSeconds) < 0.1, 'Browser duration differs from the ordered plan.');
  assert(browserSignal.rms > 0.002 && browserSignal.peak > 0.005, 'Combined audio is not audible.');
  const bytes = await readFile(temporaryFile);
  const sha256 = hash(bytes);
  const filename = sha256 + '.mp3';
  await mkdir(directory, { recursive: true });
  if (!existsSync(path.join(directory, filename))) await rename(temporaryFile, path.join(directory, filename));
  fullAudio = { src: '/audio/barranco-oral/' + filename, durationSeconds: browserSignal.durationSeconds, sha256, textFingerprint: audio.textFingerprint, sourceSentenceIds: plan.map(segment => segment.id) };
  checks = { schemaVersion: 1, method: 'Existing validated clips decoded and concatenated in current JSON order, with 0.45 seconds of silence between clips. MP3 output decoded and each source segment correlated against its matching output position; browser decoding and signal checked. No new speech generated.', textFingerprint: audio.textFingerprint, sampleRate, pauseSeconds, expectedDurationSeconds, fullAudio, browserSignal, plan, comparisons };
} finally { await rm(temporaryDirectory, { recursive: true, force: true }); }

// Read immediately before writing to preserve an independently prepared song field.
const existing = existsSync(mediaPath) ? JSON.parse(await readFile(mediaPath, 'utf8')) : {};
await writeFile(mediaPath, JSON.stringify({ ...existing, fullAudio }, null, 2) + '\n');
await writeFile(evidencePath, JSON.stringify(checks, null, 2) + '\n');
console.log(JSON.stringify({ ...fullAudio, orderedIds: plan.map(segment => segment.id), pauseSeconds, minimumSourceCorrelation: Math.min(...checks.comparisons.map(check => check.sourceCorrelation)) }));
