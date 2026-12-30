import { copyFile, readFile, mkdir, rename, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectDirectory = path.resolve(scriptDirectory, '..');
const manifestDefinitions = [
  { path: path.join(projectDirectory, 'docs', 'world-audio.json'), directory: path.join(projectDirectory, 'public', 'audio', 'world'), scope: 'world', optIn: true },
  { path: path.join(projectDirectory, 'docs', 'world-avatar-audio.json'), directory: path.join(projectDirectory, 'public', 'audio', 'world'), scope: 'world-avatars', optIn: true },
  { path: path.join(projectDirectory, 'data', 'lesson6-dialogue-audio.json'), directory: path.join(projectDirectory, 'public', 'audio', 'mandarin'), scope: 'lesson6-dialogues' },
  { path: path.join(projectDirectory, 'docs', 'lesson7-audio-carrier-plan.json'), directory: path.join(projectDirectory, 'output', 'audio', 'lesson7-carriers'), scope: 'lesson7-carriers', optIn: true },
  { path: path.join(projectDirectory, 'data', 'lesson7-audio.json'), directory: path.join(projectDirectory, 'public', 'audio', 'mandarin'), scope: 'lesson7' },
  { path: path.join(projectDirectory, 'data', 'vocabulary-example-audio.json'), directory: path.join(projectDirectory, 'public', 'audio', 'mandarin'), scope: 'vocabulary-examples' },
  { path: path.join(projectDirectory, 'data', 'vocabulary-audio.json'), directory: path.join(projectDirectory, 'public', 'audio', 'mandarin'), scope: 'vocabulary' },
  { path: path.join(projectDirectory, 'data', 'hanzi-audio.json'), directory: path.join(projectDirectory, 'public', 'audio', 'mandarin'), scope: 'hanzi' },
  { path: path.join(projectDirectory, 'data', 'directions-audio.json'), directory: path.join(projectDirectory, 'public', 'audio', 'directions'), scope: 'directions' },
  { path: path.join(projectDirectory, 'data', 'hide-and-seek-audio.json'), directory: path.join(projectDirectory, 'public', 'audio', 'hide-and-seek'), scope: 'hide-and-seek' },
  { path: path.join(projectDirectory, 'data', 'game-audio.json'), directory: path.join(projectDirectory, 'public', 'audio', 'mandarin'), scope: 'games' },
  { path: path.join(projectDirectory, 'data', 'lesson5-audio.json'), directory: path.join(projectDirectory, 'public', 'audio', 'mandarin'), scope: 'lesson5' },
  { path: path.join(projectDirectory, 'data', 'lesson4-audio.json'), directory: path.join(projectDirectory, 'public', 'audio', 'mandarin'), scope: 'lesson4' },
  { path: path.join(projectDirectory, 'data', 'pronunciation.json'), directory: path.join(projectDirectory, 'public', 'audio', 'pinyin') },
  { path: path.join(projectDirectory, 'data', 'mandarin-audio.json'), directory: path.join(projectDirectory, 'public', 'audio', 'mandarin') },
  { path: path.join(projectDirectory, 'data', 'time-audio.json'), directory: path.join(projectDirectory, 'public', 'audio', 'mandarin'), scope: 'time' },
];
const localEnvironment = process.env.OPENAI_ENV_FILE || path.join(projectDirectory, '.env.audio.local');

if (existsSync(localEnvironment)) process.loadEnvFile(localEnvironment);

const apiKey = process.env.OPENAI_API_KEY?.trim();
const force = process.argv.includes('--force');
const dryRun = process.argv.includes('--dry-run');
const scope = process.argv.find((argument) => argument.startsWith('--scope='))?.slice('--scope='.length);
const only = process.argv.find((argument) => argument.startsWith('--only='))?.split('=', 2)[1];
const idsFile = process.argv.find((argument) => argument.startsWith('--ids-file='))?.split('=', 2)[1];
const checkpointDirectory = process.argv.find((argument) => argument.startsWith('--checkpoint-dir='))?.split('=', 2)[1];
const voice = process.env.OPENAI_TTS_VOICE || 'marin';

if (!apiKey && !dryRun) {
  console.error('Falta OPENAI_API_KEY. Configúrala en la terminal o en .env.audio.local; nunca la copies al repositorio ni al navegador.');
  process.exit(1);
}

const manifests = await Promise.all(manifestDefinitions
  .filter(definition => scope ? definition.scope === scope : !definition.optIn)
  .map(async (definition) => {
    const manifest = JSON.parse(await readFile(definition.path, 'utf8'));
    const clips = ['world', 'world-avatars'].includes(definition.scope)
      ? manifest.clips.map(clip => ({
          ...clip,
          model: manifest.model,
          standaloneInstructions: manifest.instructionsByRole[clip.role],
        }))
      : manifest.clips;
    return { ...definition, clips };
  }));
const clips = manifests.flatMap((manifest) => manifest.clips.map((clip) => ({ ...clip, directory: manifest.directory })));
const allowedIds = idsFile ? JSON.parse(await readFile(path.resolve(idsFile), 'utf8')) : null;
if (allowedIds && (!Array.isArray(allowedIds) || allowedIds.some(id => typeof id !== 'string') || new Set(allowedIds).size !== allowedIds.length)) {
  console.error('El archivo de IDs debe ser un array JSON de IDs únicos.'); process.exit(1);
}
const clipById = new Map(clips.map((clip) => [clip.id, clip]));
const selectedClips = allowedIds ? allowedIds.map((id) => clipById.get(id)).filter(Boolean) : only ? clips.filter((clip) => clip.id === only) : clips;

if (only && !selectedClips.length) {
  console.error(`No existe el clip solicitado: ${only}`);
  process.exit(1);
}
if (allowedIds && (selectedClips.length !== allowedIds.length || selectedClips.some((clip, index) => clip.id !== allowedIds[index]))) {
  console.error('La selección efectiva no coincide exactamente y en orden con los IDs autorizados.'); process.exit(1);
}

if (dryRun) {
  const existing = selectedClips.filter(clip => existsSync(path.join(clip.directory, clip.file))).length;
  if (scope === 'world' || scope === 'world-avatars') {
    const player = selectedClips.filter(clip => clip.role === 'player').length;
    console.log(`Dry-run: ${selectedClips.length} clips; ${existing} existentes; ${selectedClips.length - existing} faltantes; ${player} del jugador; ${selectedClips.length - player} de otros personajes.`);
    process.exit(0);
  }
  const phrases = selectedClips.filter(clip => /(?:^time-s-|^l[123]-s-)/.test(clip.id)).length;
  console.log(`Dry-run: ${selectedClips.length} clips; ${existing} existentes; ${selectedClips.length-existing} faltantes; ${phrases} frases completas; ${selectedClips.length-phrases} tokens/pregunta.`);
  process.exit(0);
}

const baseInstructions = [
  'Habla exclusivamente en mandarín estándar de China continental.',
  'Voz clara de docente de fonética para principiantes.',
  'Pronuncia exactamente el texto chino de entrada, sin traducir, deletrear, explicar ni añadir palabras.',
  'Ritmo lento y natural, con dicción limpia y sin música.'
].join(' ');

let cursor = 0;
let generated = 0;
async function generateNext() {
while (cursor < selectedClips.length) {
  const clip = selectedClips[cursor++];
  const destination = path.join(clip.directory, clip.file);
  await mkdir(path.dirname(destination), { recursive: true });
  if (!force && existsSync(destination)) {
    continue;
  }

  let response;
  for (let attempt = 0; attempt < 5; attempt++) {
    response = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: clip.standaloneInstructions ? clip.model : process.env.OPENAI_TTS_MODEL || 'gpt-4o-mini-tts',
      voice: clip.voice || voice,
      input: clip.speechInput || clip.input,
      instructions: clip.standaloneInstructions || `${baseInstructions} ${clip.instructions}`,
      response_format: 'mp3'
    })
    });
    if (response.ok || ![429,500,502,503,504].includes(response.status)) break;
    await new Promise(resolve => setTimeout(resolve, 2000 * (attempt + 1)));
  }

  if (!response.ok) {
    throw new Error(`OpenAI devolvió ${response.status} al generar ${clip.file}. Se detuvo sin registrar el cuerpo de la respuesta.`);
  }

  const temporary = `${destination}.tmp-${process.pid}`;
  await writeFile(temporary, Buffer.from(await response.arrayBuffer()));
  await rename(temporary, destination);
  if (checkpointDirectory) {
    const checkpoint = path.join(checkpointDirectory, clip.file);
    await mkdir(path.dirname(checkpoint), { recursive: true });
    await copyFile(destination, checkpoint);
  }
  generated++;
  if (generated % 25 === 0) console.log(`Generados: ${generated}/${selectedClips.length}`);
}
}
await Promise.all(Array.from({ length: scope === 'world-avatars' || scope === 'lesson7-carriers' || scope === 'lesson7' || scope === 'vocabulary-examples' || scope === 'vocabulary' || scope === 'hanzi' || scope === 'hide-and-seek' || scope === 'directions' || scope === 'games' || scope === 'time' || scope === 'lesson4' || scope === 'lesson5' ? 3 : 1 }, () => generateNext()));

console.log(`Listo: ${generated} clips nuevos; ${selectedClips.length - generated} ya existentes.`);
