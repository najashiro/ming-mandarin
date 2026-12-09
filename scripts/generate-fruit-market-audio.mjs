// Network calls are explicit: --generate and --transcribe. --verify is offline.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const vendors = process.argv.includes('--vendors');
const manifest = JSON.parse(await readFile(path.join(root, vendors ? 'data/fruit-market-vendor-audio.json' : 'data/fruit-market-audio.json'), 'utf8'));
const directory = path.join(root, vendors ? 'public/audio/fruit-market-vendors' : 'public/audio/fruit-market');
const evidencePath = path.join(root, vendors ? 'docs/fruit-market-vendor-audio-verification.json' : 'docs/fruit-market-audio-verification.json');
const audioFile = clip => clip.directory ? path.join(root, 'public/audio', clip.directory, clip.file) : path.join(directory, clip.file);
const only = process.argv.find(value => value.startsWith('--only='))?.slice(7);
const selected = manifest.clips.filter(clip => !only || clip.id === only);
if (!selected.length) throw new Error('No matching fruit market audio clip.');
const generate = process.argv.includes('--generate');
const transcribe = process.argv.includes('--transcribe');
const verify = process.argv.includes('--verify') || transcribe;
const force = process.argv.includes('--force');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const normalize = text => text.normalize('NFC').replace(/[^\p{L}\p{N}]/gu, '');
let apiKey;
if (generate || transcribe) {
  const envFile = process.env.OPENAI_ENV_FILE || path.join(root, '.env.audio.local');
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) throw new Error('OPENAI_API_KEY missing; set a local environment file without committing credentials.');
}
await mkdir(directory, { recursive: true });
const previous = existsSync(evidencePath) ? JSON.parse(await readFile(evidencePath, 'utf8')) : { results: [] };
const evidence = new Map(previous.results.map(row => [row.id, row]));
const saveEvidence = async () => {
  const value = { version: 1, method: 'MP3 decode/signal check plus independent Chinese transcription where recorded. Not human listening or phonetic tone certification.', results: manifest.clips.flatMap(clip => evidence.has(clip.id) ? [evidence.get(clip.id)] : []) };
  await writeFile(evidencePath, `${JSON.stringify(value, null, 2)}\n`);
};
async function request(url, options, id) {
  for (let attempt = 0; attempt < 4; attempt++) {
    let response;
    try { response = await fetch(url, { ...options, signal: AbortSignal.timeout(90_000) }); }
    catch { if (attempt === 3) throw new Error(`Audio request failed for ${id}; request details omitted.`); }
    if (response?.ok) return response;
    if (response && ![429, 500, 502, 503, 504].includes(response.status)) throw new Error(`Audio HTTP ${response.status} for ${id}; response body omitted.`);
    if (attempt === 3) throw new Error(`Audio retry limit for ${id}.`);
    await new Promise(resolve => setTimeout(resolve, (attempt + 1) * 1500));
  }
}
let generated = 0;
if (generate) {
  let cursor = 0;
  async function worker() {
    while (cursor < selected.length) {
      const clip = selected[cursor++];
      if (clip.reused) continue;
      const file = audioFile(clip);
      if (!force && existsSync(file)) continue;
      const response = await request('https://api.openai.com/v1/audio/speech', {
        method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: manifest.model, voice: clip.voice ?? manifest.voice, input: clip.input, response_format: 'mp3', instructions: `Speak only standard Mainland Mandarin, as a friendly female fruit-market vendor teaching adult beginners. Read exactly the supplied Chinese text, with no introductions, translations, explanations or added words. Speak at a clear, natural, moderately slow pace. Expected pinyin (pronunciation guidance only, do not read as letters): ${clip.expectedPinyin}. Respect neutral syllables and contextual 一 yí before 块, 一 yì in 一斤, and 两 liǎng when specified. No music or sound effects.${clip.prosody ? ` Character delivery: ${clip.prosody}` : ''}` }),
      }, clip.id);
      const temp = `${file}.tmp-${process.pid}`;
      await writeFile(temp, Buffer.from(await response.arrayBuffer()));
      await rename(temp, file);
      evidence.delete(clip.id);
      generated++;
      if (generated % 20 === 0) console.log(JSON.stringify({ generated }));
    }
  }
  await Promise.all(Array.from({ length: 3 }, worker));
  console.log(JSON.stringify({ generated, existing: selected.length - generated }));
}
if (verify) {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    for (const clip of selected) {
      const bytes = await readFile(audioFile(clip));
      const sha256 = hash(bytes);
      const prior = evidence.get(clip.id);
      if (prior?.sha256 === sha256 && prior.input === clip.input && prior.expectedPinyin === clip.expectedPinyin && prior.audible && !force) continue;
      const signal = await page.evaluate(async encoded => {
        const context = new AudioContext();
        try {
          const buffer = await context.decodeAudioData(Uint8Array.from(atob(encoded), character => character.charCodeAt(0)).buffer);
          let power = 0, peak = 0, active = 0;
          for (let channel = 0; channel < buffer.numberOfChannels; channel++) for (const sample of buffer.getChannelData(channel)) { power += sample * sample; peak = Math.max(peak, Math.abs(sample)); if (Math.abs(sample) > 0.01) active++; }
          const count = buffer.length * buffer.numberOfChannels;
          const rms = Math.sqrt(power / count), activeRatio = active / count;
          return { duration: buffer.duration, rms, peak, activeRatio, audible: buffer.duration >= 0.2 && rms >= 0.002 && peak >= 0.005 && activeRatio >= 0.01 };
        } catch { return { audible: false }; }
        finally { await context.close(); }
      }, bytes.toString('base64'));
      evidence.set(clip.id, { ...clip, sha256, bytes: bytes.length, ...signal });
    }
  } finally { await browser.close(); }
  await saveEvidence();
}
if (transcribe) {
  // Sequential saves preserve evidence if interrupted; no expected answer is supplied.
  let checked = 0;
  for (const clip of selected) {
    const row = evidence.get(clip.id);
    if (!row?.audible) throw new Error(`Cannot transcribe unverified audio ${clip.id}.`);
    if (row.transcript && !force) continue;
    const bytes = await readFile(audioFile(clip));
    if (hash(bytes) !== row.sha256) throw new Error(`Audio changed after verification: ${clip.id}.`);
    const body = new FormData();
    body.append('model', 'gpt-4o-transcribe'); body.append('language', 'zh');
    body.append('prompt', '请准确转写录音中的普通话，使用简体字和汉字数字，不添加解释。保留实际听到的儿化。');
    body.append('file', new Blob([bytes], { type: 'audio/mpeg' }), clip.file);
    const response = await request('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${apiKey}` }, body }, clip.id);
    const value = await response.json();
    if (typeof value.text !== 'string' || !value.text.trim()) throw new Error(`Empty transcription for ${clip.id}.`);
    evidence.set(clip.id, { ...row, transcriptionModel: 'gpt-4o-transcribe', transcript: value.text.trim(), exactTranscript: normalize(value.text) === normalize(clip.input) });
    await saveEvidence();
    checked++;
    if (checked % 20 === 0) console.log(JSON.stringify({ transcribed: checked }));
  }
}
if (!generate && !verify) console.log(JSON.stringify({ planned: selected.length, missing: selected.filter(clip => !existsSync(audioFile(clip))).length, note: 'Use --generate to call speech API; --verify is offline; --transcribe independently checks content. Add --vendors for the separate four-vendor batch.' }));
if (verify) {
  const rows = selected.map(clip => evidence.get(clip.id));
  const failed = rows.filter(row => !row?.audible).map(row => row?.id);
  console.log(JSON.stringify({ checked: rows.length, signalFailures: failed, transcribed: rows.filter(row => row?.transcript).length, review: rows.filter(row => row?.transcript && !row.exactTranscript).map(row => ({ id: row.id, expected: row.input, transcript: row.transcript })) }));
  if (failed.length) process.exitCode = 1;
}
