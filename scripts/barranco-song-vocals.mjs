// Explicitly requested rhythmic spoken-rap vocals for the Barranco practice song.
// Generates each sentence once; repeated song passes reuse the same verified take.
// Outputs only local tmp candidates. Original teaching audio is never changed.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(await readFile(path.join(root, 'data/rehearsals/barranco-oral.json'), 'utf8'));
const directory = path.join(root, 'tmp/barranco-song');
const evidencePath = path.join(directory, 'vocals-verification.json');
const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
const generate = process.argv.includes('--generate');
const transcribe = process.argv.includes('--transcribe');
const only = process.argv.find(value => value.startsWith('--only='))?.slice(7);
const model = 'gpt-4o-mini-tts';
const voice = 'marin';
const hash = value => createHash('sha256').update(value).digest('hex');
const normalize = value => value.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
assert.equal(data.turns.length, 6);
const baseInstructions = [
  'Perform exactly the supplied sentence as a gentle, catchy, rhythmic SPOKEN RAP vocal for an adult beginner Mandarin memory song.',
  'Use a steady cadence around 90 BPM, light percussive syllable attacks and musical rhythmic phrasing, with a warm female voice. This is a dry solo vocal: no instruments, beatboxing, sound effects, music or background sounds.',
  'The phrase must fit comfortably within 4.5 seconds, with no long leading silence, a tiny breath at the end, and crisp diction. Never rush the consonants.',
  'Read ONLY the supplied sentence once. Do not add greetings, counting, ad-libs, translations, repetition, syllables or words.',
  'Pronounce Chinese in standard Mainland Mandarin with natural lexical tones. Pronounce Barranco and Miraflores in native Peruvian Spanish, with correct Spanish stress; never in English or spelled letter by letter.',
  'Articulate the name 叹息桥 very clearly as tàn xī qiáo: 叹 begins with aspirated Mandarin t, never k or h, and falls strongly with the fourth tone; xī has high first tone; qiáo rises with second tone.',
  'Keep a tiny boundary after the complete place name. 旁边 is pángbiān, 南边 is nánbiān, 下边 is xiàbian, 一个 is yí ge, 一条 is yì tiáo, 饭馆 is fànguǎn.',
  'The pinyin is pronunciation guidance only: never read Latin pinyin letters or tone numbers aloud.'
].join(' ');
const plans = data.turns.map((turn, index) => {
  const repair = ['barranco-04', 'barranco-05'].includes(turn.id);
  const speechInput = repair ? turn.hanzi.replace('叹息桥', '叹息桥，') : turn.hanzi;
  const instructions = baseInstructions + ' Expected pronunciation: ' + turn.pinyin + (repair ? ' For this take, start with a deliberately clear spoken tàn xī qiáo, with an audible aspirated t and a strong falling fourth tone on tàn. Pause very briefly at the comma after the full name, then continue the gentle rap cadence. Preserve exactly the same words; the comma is only a short pronunciation boundary.' : '');
  return { id: turn.id, number: index + 1, hanzi: turn.hanzi, speechInput, pinyin: turn.pinyin, instructions, filename: 'vocal-' + String(index + 1).padStart(2, '0') + '.mp3', requestFingerprint: hash(JSON.stringify({ model, voice, input: speechInput, instructions })) };
});
const selected = only ? plans.filter(clip => clip.id === only) : plans;
assert(selected.length, 'Unknown selected clip.');
const previous = existsSync(evidencePath) ? JSON.parse(await readFile(evidencePath, 'utf8')) : { clips: {} };
const evidence = { ...previous.clips };
let apiKey;
if (generate || transcribe) {
  const envFile = process.env.OPENAI_ENV_FILE || path.join(root, '.env.audio.local');
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  apiKey = process.env.OPENAI_API_KEY?.trim();
  assert(apiKey, 'Missing API credential; never print its value.');
}
await mkdir(directory, { recursive: true });
async function request(url, options, id) {
  for (let attempt = 0; attempt < 3; attempt++) {
    let response;
    try { response = await fetch(url, { ...options, signal: AbortSignal.timeout(90000) }); }
    catch { if (attempt === 2) throw new Error('Request failed for ' + id + '; details omitted.'); }
    if (response?.ok) return response;
    if (response && ![429, 500, 502, 503, 504].includes(response.status)) throw new Error('Audio HTTP ' + response.status + ' for ' + id + '; body omitted.');
    if (attempt === 2) throw new Error('Request retry limit: ' + id);
    await new Promise(resolve => setTimeout(resolve, (attempt + 1) * 1500));
  }
}
if (generate) {
  let cursor = 0;
  async function worker() {
    while (cursor < selected.length) {
      const clip = selected[cursor++];
      const file = path.join(directory, clip.filename);
      if (existsSync(file) && evidence[clip.id]?.requestFingerprint === clip.requestFingerprint) continue;
      const response = await request('https://api.openai.com/v1/audio/speech', {
        method: 'POST', headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, voice, input: clip.speechInput, instructions: clip.instructions, response_format: 'mp3' })
      }, clip.id);
      await writeFile(file, Buffer.from(await response.arrayBuffer()));
      delete evidence[clip.id];
      console.log('Generated ' + clip.filename + ' (' + clip.id + ')');
    }
  }
  await Promise.all(Array.from({ length: 3 }, worker));
}
for (const clip of selected) {
  const file = path.join(directory, clip.filename);
  const bytes = await readFile(file);
  const sha256 = hash(bytes);
  const pcm = execFileSync(ffmpeg, ['-v', 'error', '-i', file, '-f', 's16le', '-ar', '24000', '-ac', '1', 'pipe:1'], { maxBuffer: 8 * 1024 * 1024 });
  const durationSeconds = pcm.length / 2 / 24000;
  let power = 0, peak = 0;
  for (let index = 0; index < pcm.length; index += 2) { const sample = pcm.readInt16LE(index) / 32768; power += sample * sample; peak = Math.max(peak, Math.abs(sample)); }
  const rms = Math.sqrt(power / (pcm.length / 2));
  assert(durationSeconds > 0.4 && durationSeconds < 12 && rms > 0.002 && peak > 0.005, 'Audio failed signal validation: ' + clip.id);
  const prior = evidence[clip.id];
  evidence[clip.id] = { number: clip.number, filename: clip.filename, hanzi: clip.hanzi, pinyin: clip.pinyin, requestFingerprint: clip.requestFingerprint, sha256, durationSeconds, rms, peak, fitsTwoBarsAt90Bpm: durationSeconds <= 4.5, ...(prior?.sha256 === sha256 && prior.transcript ? { transcript: prior.transcript, exactTranscript: prior.exactTranscript, transcriptionModel: prior.transcriptionModel, initialTranscript: prior.initialTranscript, initialExactTranscript: prior.initialExactTranscript, transcriptionContext: prior.transcriptionContext } : {}) };
}
if (transcribe) {
  let cursor = 0;
  async function worker() {
    while (cursor < selected.length) {
      const clip = selected[cursor++];
      if (evidence[clip.id].transcript) continue;
      const body = new FormData();
      body.append('model', 'gpt-4o-transcribe');
      body.append('prompt', 'Transcribe exactly what is actually spoken, using simplified Chinese and written Chinese numbers for Mandarin, and Latin script for Spanish proper names. Do not translate, infer omitted words, or add explanations.');
      body.append('file', new Blob([await readFile(path.join(directory, clip.filename))], { type: 'audio/mpeg' }), clip.filename);
      const response = await request('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + apiKey }, body }, clip.id);
      const value = await response.json();
      assert(typeof value.text === 'string' && value.text.trim());
      evidence[clip.id] = { ...evidence[clip.id], transcript: value.text.trim(), exactTranscript: normalize(value.text) === normalize(clip.hanzi), transcriptionModel: 'gpt-4o-transcribe' };
      console.log(JSON.stringify({ id: clip.id, durationSeconds: evidence[clip.id].durationSeconds, transcript: value.text.trim(), exactTranscript: evidence[clip.id].exactTranscript }));
    }
  }
  await Promise.all(Array.from({ length: 3 }, worker));
}
const report = { schemaVersion: 1, kind: 'rhythmic-spoken-rap-vocals', model, voice, targetBpm: 90, orderedSourceIds: plans.map(clip => clip.id), intendedRepeatCount: 3, method: 'New rhythmic spoken-rap delivery, offline MP3 decoding/signal validation and independent ASR. Not a claim of melodic singing or human phonetic review.', clips: evidence };
await writeFile(evidencePath, JSON.stringify(report, null, 2) + '\n');
await writeFile(path.join(directory, 'vocals.json'), JSON.stringify({ sampleRate: 24000, targetBpm: 90, clips: plans.map(clip => ({ index: clip.number, sourceId: clip.id, file: path.join(directory, clip.filename), durationSeconds: evidence[clip.id]?.durationSeconds, sha256: evidence[clip.id]?.sha256, transcript: evidence[clip.id]?.transcript, exactTranscript: evidence[clip.id]?.exactTranscript })) }, null, 2) + '\n');
await writeFile(path.join(directory, 'vocal-input.txt'), plans.map(clip => clip.hanzi).join('\n') + '\n');
console.log(JSON.stringify({ ordered: plans.map(clip => ({ id: clip.id, filename: clip.filename, durationSeconds: evidence[clip.id]?.durationSeconds, exactTranscript: evidence[clip.id]?.exactTranscript })), needsReview: selected.filter(clip => !evidence[clip.id].exactTranscript).map(clip => clip.id), needsTiming: selected.filter(clip => !evidence[clip.id].fitsTwoBarsAt90Bpm).map(clip => clip.id) }));
