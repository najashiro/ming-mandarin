// The user explicitly requested these six practice audios on 2026-12-12.
// Generation and independent transcription are opt-in; default verification is offline.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(await readFile(path.join(root, 'data/rehearsals/barranco-oral.json'), 'utf8'));
const manifestPath = path.join(root, 'data/rehearsals/barranco-oral-audio.json');
const evidencePath = path.join(root, 'docs/barranco-oral-audio-verification.json');
const directory = path.join(root, 'public/audio/barranco-oral');
const generate = process.argv.includes('--generate');
const transcribe = process.argv.includes('--transcribe');
const model = 'gpt-4o-mini-tts';
const voice = 'marin';
const sha256 = value => createHash('sha256').update(value).digest('hex');
const normalize = value => value.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
assert.equal(data.id, 'barranco-oral-basico3-20261212');
assert.equal(data.turns.length, 6);
assert.equal(new Set(data.turns.map(turn => turn.id)).size, 6);
assert(data.turns.every(turn => turn.hanzi && turn.pinyin && turn.spanish));
assert(data.turns.reduce((sum, turn) => sum + turn.hanzi.length, 0) < 300);

const baseInstructions = [
  'Read exactly the supplied text, without any added introduction, translation, explanation, spelling or music.',
  'Speak all Chinese characters in standard Mainland Mandarin, with a clear warm teacher voice at a moderately slow and natural beginner pace.',
  'Pronounce the Latin-script place names Barranco and Miraflores naturally in Peruvian Spanish; do not translate them, pronounce them in English, or read letter names.',
  'Barranco has Spanish stress on RAN and a rolled double r. Miraflores has Spanish stress on FLO.',
  'Switch smoothly back to Mandarin after each Spanish name. Preserve all Mandarin contextual tones and neutral syllables.',
  '利马 is Lìmǎ, 叹息桥 is Tànxī Qiáo, 旁边 is pángbiān, 下边 is xiàbian, 一个 is yí ge, 一条 is yì tiáo, 饭馆 is fànguǎn.',
  'Do not read the pinyin guidance as letters.'
].join(' ');
const plans = data.turns.map(turn => {
  const placeNameRepair = ['barranco-04', 'barranco-05'].includes(turn.id)
    ? ' Pronunciation repair for this sentence only: articulate the initial place name 叹息桥 very clearly as tàn xī qiáo. 叹 starts with the aspirated Mandarin t sound, never k or h; give tàn a clear fourth-tone fall, xī a high first tone, and qiáo a rising second tone. Keep a short natural boundary after the complete name before continuing. Read only the supplied sentence, never this guidance.'
    : '';
  const instructions = baseInstructions + ' Expected pronunciation (guidance only): ' + turn.pinyin + placeNameRepair;
  const hash = sha256(JSON.stringify({ model, voice, input: turn.hanzi, instructions }));
  return { ...turn, instructions, hash, file: path.join(directory, hash + '.mp3'), src: '/audio/barranco-oral/' + hash + '.mp3' };
});
const textFingerprint = sha256(JSON.stringify(data.turns.map(({ id, hanzi, pinyin }) => ({ id, hanzi, pinyin }))));
let apiKey;
if (generate || transcribe) {
  const envFile = process.env.OPENAI_ENV_FILE || path.join(root, '.env.audio.local');
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  apiKey = process.env.OPENAI_API_KEY?.trim();
  assert(apiKey, 'OPENAI_API_KEY is missing; never expose it in logs or the browser.');
}

async function request(url, options, id) {
  for (let attempt = 0; attempt < 3; attempt++) {
    let response;
    try { response = await fetch(url, { ...options, signal: AbortSignal.timeout(90000) }); }
    catch { if (attempt === 2) throw new Error('Audio request failed for ' + id + '; details omitted.'); }
    if (response?.ok) return response;
    if (response && ![429, 500, 502, 503, 504].includes(response.status)) {
      throw new Error('Audio HTTP ' + response.status + ' for ' + id + '; response body omitted.');
    }
    if (attempt === 2) throw new Error('Audio retry limit for ' + id);
    await new Promise(resolve => setTimeout(resolve, (attempt + 1) * 1500));
  }
}

await mkdir(directory, { recursive: true });
if (generate) {
  let cursor = 0;
  async function worker() {
    while (cursor < plans.length) {
      const clip = plans[cursor++];
      if (existsSync(clip.file)) continue;
      const response = await request('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, voice, input: clip.hanzi, instructions: clip.instructions, response_format: 'mp3' }),
      }, clip.id);
      const temporary = clip.file + '.tmp-' + process.pid;
      await writeFile(temporary, Buffer.from(await response.arrayBuffer()));
      await rename(temporary, clip.file);
      console.log('Generated ' + clip.id);
    }
  }
  await Promise.all(Array.from({ length: 3 }, worker));
}

const previous = existsSync(evidencePath) ? JSON.parse(await readFile(evidencePath, 'utf8')) : { clips: {} };
const evidence = {};
const { chromium } = await import('@playwright/test');
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  for (const clip of plans) {
    const bytes = await readFile(clip.file);
    assert(bytes.length > 512, 'MP3 too small: ' + clip.id);
    const signal = await page.evaluate(async encoded => {
      const context = new AudioContext();
      try {
        const buffer = await context.decodeAudioData(Uint8Array.from(atob(encoded), value => value.charCodeAt(0)).buffer);
        let power = 0, peak = 0, active = 0;
        for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
          for (const sample of buffer.getChannelData(channel)) {
            power += sample * sample;
            peak = Math.max(peak, Math.abs(sample));
            if (Math.abs(sample) > 0.01) active++;
          }
        }
        const count = buffer.length * buffer.numberOfChannels;
        const rms = Math.sqrt(power / count), activeRatio = active / count;
        return { durationSeconds: buffer.duration, rms, peak, activeRatio, audible: buffer.duration >= 0.4 && buffer.duration < 30 && rms >= 0.002 && peak >= 0.005 && activeRatio >= 0.01 };
      } finally { await context.close(); }
    }, bytes.toString('base64'));
    assert(signal.audible, 'Audio signal failed: ' + clip.id);
    const hash = sha256(bytes);
    const prior = previous.clips[clip.id];
    evidence[clip.id] = { sha256: hash, bytes: bytes.length, ...signal, ...(prior?.sha256 === hash && prior.transcript ? { transcript: prior.transcript, transcriptionModel: prior.transcriptionModel, exactTranscript: prior.exactTranscript } : {}) };
  }
} finally { await browser.close(); }

if (transcribe) {
  let cursor = 0;
  async function worker() {
    while (cursor < plans.length) {
      const clip = plans[cursor++];
      if (evidence[clip.id].transcript) continue;
      const body = new FormData();
      body.append('model', 'gpt-4o-transcribe');
      body.append('prompt', 'Transcribe exactly what is spoken. Mandarin speech uses simplified Chinese characters and Chinese written numbers. Preserve Spanish proper names in Latin script. Do not translate or add explanations.');
      body.append('file', new Blob([await readFile(clip.file)], { type: 'audio/mpeg' }), path.basename(clip.file));
      const response = await request('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + apiKey }, body }, clip.id);
      const value = await response.json();
      assert(typeof value.text === 'string' && value.text.trim(), 'Empty transcription: ' + clip.id);
      evidence[clip.id] = { ...evidence[clip.id], transcript: value.text.trim(), transcriptionModel: 'gpt-4o-transcribe', exactTranscript: normalize(value.text) === normalize(clip.hanzi) };
      console.log(JSON.stringify({ id: clip.id, transcript: value.text.trim(), exactTranscript: evidence[clip.id].exactTranscript }));
    }
  }
  await Promise.all(Array.from({ length: 3 }, worker));
}

for (const clip of plans) {
  const row = evidence[clip.id];
  if (!row.transcript) continue;
  row.speechContentMatch = row.exactTranscript;
  if (clip.id === 'barranco-03' && normalize(row.transcript) === normalize('他在 Barranco。')) {
    row.speechContentMatch = true;
    row.reviewNote = 'ASR selected 他 instead of written 它. Both are pronounced tā; the recorded spoken sentence matches. The learner text correctly retains 它 for the bridge.';
  }
}
const clips = Object.fromEntries(plans.map(clip => [clip.id, { src: clip.src, hanzi: clip.hanzi, pinyin: clip.pinyin, sha256: evidence[clip.id].sha256, durationSeconds: evidence[clip.id].durationSeconds }]));
await writeFile(manifestPath, JSON.stringify({ schemaVersion: 1, model, voice, textFingerprint, clips }, null, 2) + '\n');
await mkdir(path.dirname(evidencePath), { recursive: true });
await writeFile(evidencePath, JSON.stringify({ schemaVersion: 1, method: 'MP3 browser decoding and signal validation; independent transcription where present. Not independent human listening or tone certification.', textFingerprint, clips: evidence }, null, 2) + '\n');
console.log(JSON.stringify({ verified: plans.length, totalSeconds: plans.reduce((sum, clip) => sum + evidence[clip.id].durationSeconds, 0), transcribed: plans.filter(clip => evidence[clip.id].transcript).length, needsSpeechReview: plans.filter(clip => evidence[clip.id].transcript && !evidence[clip.id].speechContentMatch).map(clip => clip.id) }));
