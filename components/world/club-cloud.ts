import { clubKey, readWallet, type RecordRow, type Wallet } from './duel-wallet';
import { storageKey, loadProgress } from './mission';
import { aliasOf } from './social';
import type { Fighter } from './duel-types';

const tokenKey = 'ming-world:online:cloud';
const rankKey = 'ming-world:online:ranking';
const savedKeys = [
  clubKey,
  storageKey + ':online',
  'ming-world:online:alias',
  'ming-world:online:avatar',
  'ming-world:online:camera',
  'ming-world:online:study',
];
function bytes(value: string) {
  return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (x) => x.charCodeAt(0));
}
function base64(value: Uint8Array) {
  return btoa(String.fromCharCode(...value))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}
const random = () => base64(crypto.getRandomValues(new Uint8Array(24)));
async function keyOf(secret: string) {
  if (!/^[A-Za-z0-9_-]{32}$/.test(secret)) throw Error('Copia el código completo de 32 caracteres.');
  const raw = bytes(secret);
  // WebKit supports AES-192 but Chromium does not. Derive a portable AES-256
  // key separately from the opaque identifier sent to the save service.
  const material = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: new TextEncoder().encode('Ming World saves'),
      info: new TextEncoder().encode('save:v2'),
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  const code = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', raw)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
  return { key, code };
}
async function post(op: string, secret: string, value?: unknown, version?: string) {
  const { code } = await keyOf(secret);
  const response = await fetch('/api/world/', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ op, code, value, version }),
    signal: AbortSignal.timeout(14000),
  });
  if (!response.ok)
    throw Error(
      response.status === 404
        ? 'No hay una copia con ese código.'
        : response.status === 409
          ? 'Hay una versión más reciente. Recupera la partida antes de guardar.'
          : 'El servicio no está disponible. Tu partida local se conserva.',
    );
  return response.json();
}
export async function reportPlayer(report: unknown) {
  return post('report', random(), report);
}
export function backupCode() {
  try {
    return localStorage.getItem(tokenKey) || '';
  } catch {
    return '';
  }
}
export async function upload() {
  const secret = backupCode() || random();
  const { key } = await keyOf(secret);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = savedKeys.map((k) => localStorage.getItem(k));
  const wallet = readWallet();
  data[0] = JSON.stringify({ ...wallet, board: [] });
  const encoded = new TextEncoder().encode(JSON.stringify(data));
  if (encoded.length > 33000) throw Error('La copia es demasiado grande.');
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  const result = await post(
    'save',
    secret,
    'mw2_' + base64(iv) + base64(new Uint8Array(sealed)),
    localStorage.getItem(tokenKey + '-version') || '',
  );
  localStorage.setItem(tokenKey, secret);
  localStorage.setItem(tokenKey + '-version', result.version);
  return secret;
}
export async function restore(secret: string) {
  const { key } = await keyOf(secret);
  const { value, version } = await post('restore', secret);
  const legacy = !value.startsWith('mw2_');
  const payload = legacy ? value : value.slice(4);
  let decryptionKey = key;
  if (legacy) {
    try {
      decryptionKey = await crypto.subtle.importKey('raw', bytes(secret), 'AES-GCM', false, ['decrypt']);
    } catch {
      throw Error('Para esta copia inicial, vuelve a guardarla en Safari y usa el mismo código aquí.');
    }
  }
  const clear = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes(payload.slice(0, 16)) },
    decryptionKey,
    bytes(payload.slice(16)),
  );
  const values = JSON.parse(new TextDecoder().decode(clear));
  if (
    !Array.isArray(values) ||
    values.length !== savedKeys.length ||
    values.some((v) => v !== null && typeof v !== 'string')
  )
    throw Error('Copia incompatible.');
  const w = JSON.parse(values[0]);
  if (
    !w ||
    typeof w.key !== 'string' ||
    !Array.isArray(w.owned) ||
    !Array.isArray(w.arcade) ||
    !Number.isSafeInteger(w.coins)
  )
    throw Error('Copia incompleta.');
  const name = aliasOf(values[2] || '');
  values[1] = JSON.stringify(loadProgress(values[1]));
  values[2] = name;
  values[3] = String([0, 1, 2, 3].includes(Number(values[3])) ? Number(values[3]) : 0);
  return {
    name,
    coins: w.coins,
    apply() {
      const keys = savedKeys.concat([tokenKey, tokenKey + '-version']);
      const before = keys.map((k) => localStorage.getItem(k));
      const put = (items: (string | null)[]) =>
        keys.forEach((k, i) =>
          items[i] === null ? localStorage.removeItem(k) : localStorage.setItem(k, items[i]!),
        );
      try {
        put([...values, secret, version]);
      } catch (e) {
        put(before);
        throw e;
      }
      location.reload();
    },
  };
}
export async function removeSave() {
  const secret = backupCode();
  if (secret) await post('remove', secret);
  localStorage.removeItem(tokenKey);
  localStorage.removeItem(tokenKey + '-version');
}
function rankingSecret() {
  let id = localStorage.getItem(rankKey);
  if (!id) {
    id = random();
    localStorage.setItem(rankKey, id);
  }
  return id;
}
export function ranked() {
  try {
    return localStorage.getItem(rankKey + '-enabled') === 'yes';
  } catch {
    return false;
  }
}
export async function ranking(
  op: 'join' | 'leave' | 'board',
  me: Fighter,
  w: Wallet,
): Promise<{ rows: RecordRow[]; key: string }> {
  const { week, points, xp, wins } = w;
  const result = await post(op, rankingSecret(), {
    name: me.name,
    avatar: me.avatar,
    points,
    xp,
    week,
    wins,
  });
  if (op !== 'board') localStorage.setItem(rankKey + '-enabled', op === 'join' ? 'yes' : 'no');
  return result;
}
