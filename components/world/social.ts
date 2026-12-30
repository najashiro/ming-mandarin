import type { Gesture } from './gestures';
import type { LineId } from './lines';
import type { PlayerPosition } from './location';
import { walkable, type Point } from './path';

export type OnlineConfig = { url: string; key: string; channel: string };
export const phrases = [
  'hi',
  'glad',
  'gladToo',
  'practiceTogether',
  'greatIdea',
  'thanks',
  'youreWelcome',
  'goodbye',
] as const satisfies readonly LineId[];
export type Phrase = (typeof phrases)[number];
export type Identity = { name: string; avatar: number };
export type Peer = PlayerPosition &
  Identity & {
    id: string;
    busy: boolean;
    phrase: Phrase | null;
    badge?: string;
    friend?: boolean;
    outfit?: string;
    gesture?: Gesture;
    riding?: boolean;
    dueling?: boolean;
  };
export type Member = Identity & { joined: number; id: string };
export type Packet = PlayerPosition & { id: string; busy: boolean; seq: number; phrase: Phrase | null };
export const earshot = 9;
export const capacity = 8;

export function aliasOf(raw: string) {
  return Array.from(
    raw
      .normalize('NFC')
      .replace(/[^\p{L}\p{N} _-]/gu, '')
      .replace(/ +/g, ' ')
      .trim(),
  )
    .slice(0, 12)
    .join('');
}

function record(data: unknown): data is Record<string, unknown> {
  return !!data && typeof data === 'object' && !Array.isArray(data);
}

export function readMember(id: string, raw: unknown): Member | null {
  if (!/^[a-f0-9-]{36}$/.test(id) || !record(raw)) return null;
  const { name, avatar, joined } = raw;
  if (typeof name !== 'string' || !name || name.length > 24 || name !== aliasOf(name)) return null;
  if (typeof avatar !== 'number' || !Number.isInteger(avatar) || avatar < 0 || avatar > 3) return null;
  if (typeof joined !== 'number' || !Number.isSafeInteger(joined) || joined < 1) return null;
  return { name, avatar, id, joined };
}

export function readPacket(data: unknown): Packet | null {
  if (!record(data)) return null;
  const { id, x, z, heading, busy, seq, phrase } = data;
  if (typeof id !== 'string' || id.length !== 36 || typeof busy !== 'boolean') return null;
  if (typeof seq !== 'number' || !Number.isSafeInteger(seq) || seq < 0) return null;
  if (typeof x !== 'number' || typeof z !== 'number' || !Number.isFinite(x) || !Number.isFinite(z))
    return null;
  if (typeof heading !== 'number' || !(heading >= 0 && heading < 360) || !walkable(x, z)) return null;
  if (phrase !== null && !phrases.some((key) => key === phrase)) return null;
  return { id, x, z, heading, busy, seq, phrase: phrase as Phrase | null };
}

export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

// The two first visitors see each other straight away. Later arrivals face the same meeting point.
export const entrances: PlayerPosition[] = [
  { x: -0.85, z: 8, heading: 8 },
  { x: -0.37, z: 4.6, heading: 188 },
  { x: 1.45, z: 6.4, heading: 270 },
  { x: -2.55, z: 6.4, heading: 90 },
  { x: 1.3, z: 8.25, heading: 315 },
  { x: -2.55, z: 4.75, heading: 135 },
  { x: -2.6, z: 8.4, heading: 45 },
  { x: 1.2, z: 4.6, heading: 225 },
];

// Search in front of the companion first. Check the path too, so a wall or
// an inaccessible corner cannot separate the pair at their rendezvous.
export function beside(peer: PlayerPosition, others: readonly Point[]) {
  // Leave space for the last movement packet in flight when the companion stops.
  for (const reach of [2.15, 1.8, 1.25]) {
    for (const offset of [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180]) {
      const angle = ((peer.heading + offset) * Math.PI) / 180;
      const dx = reach * Math.sin(angle),
        dz = -reach * Math.cos(angle);
      const point = { x: peer.x + dx, z: peer.z + dz };
      if (others.some((p) => distance(p, point) < 0.9)) continue;
      if ([0.25, 0.5, 0.75, 1].every((f) => walkable(peer.x + f * dx, peer.z + f * dz))) {
        return { ...point, heading: (peer.heading + offset + 540) % 360 };
      }
    }
  }
  return null;
}
