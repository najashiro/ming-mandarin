import type { Answer } from './checkout-lines';
import type { LineId } from './lines';

type SpokenLine = LineId | Answer;

// Room presence uses zero-based portrait indices. Outfits, camera and
// the role assigned by a cooperative mission never change a speaker.
export function playerVoice(avatar: number) {
  return avatar === 0 || avatar === 2 ? 'marin' : 'cedar';
}

// Keep the original Cedar files and their browser cache entries. Only
// the new speaking roles (partner, greeting and checkout) need extra takes.
const extraCedar = new Set<SpokenLine>([
  'glad',
  'l7t9',
  'askName',
  'l7t13',
  'l7t1',
  'okay',
  'askCountry',
  'fits',
  'expensive',
  'tea',
  'coffee',
]);

export function avatarLineSource(key: SpokenLine, avatar: number): string {
  const id = key === 'introHello' ? 'hi' : key;
  const voice = playerVoice(avatar);
  const folder = voice === 'cedar' && !extraCedar.has(id) ? 'player' : voice;
  return `/audio/world/${folder}/${id}.mp3`;
}
