import 'server-only';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { supabaseSecretKey } from '@/lib/supabase/config';

export const DEVICE_COOKIE = 'ming_analytics_internal';
export const DEVICE_MAX_AGE = 90 * 24 * 60 * 60;

export function isAnalyticsOwner(userId?: string | null) {
  return Boolean(userId && userId === process.env.ANALYTICS_OWNER_ID?.trim());
}

// Exclusivamente una marca de tráfico. No otorga autenticación ni privilegios.
function sign(expires: number) {
  return createHmac('sha256', supabaseSecretKey()).update('ming:internal-browser:v1:' + expires).digest('base64url');
}

export function deviceMarker(now = Date.now()) {
  const expires = now + DEVICE_MAX_AGE * 1000;
  return expires + '.' + sign(expires);
}

export function verifyDeviceMarker(value: string | undefined, now = Date.now()) {
  if (!value || !/^\d{13}\.[A-Za-z0-9_-]{43}$/.test(value)) return false;
  const [expires, tag] = value.split('.');
  return Number(expires) > now && timingSafeEqual(Buffer.from(tag), Buffer.from(sign(Number(expires))));
}

export async function isDeviceMarked() {
  return verifyDeviceMarker((await cookies()).get(DEVICE_COOKIE)?.value);
}

// Una misma pestaña nunca fusiona actividad de dos cuentas o de dos segmentos.
export function analyticsSessionId(id: string, key: string, traffic: string) {
  const raw = createHash('sha256').update(JSON.stringify([id, key, traffic])).digest();
  raw[6] = (raw[6] & 15) | 0x80;
  raw[8] = (raw[8] & 63) | 0x80;
  const hex = raw.subarray(0,16).toString('hex');
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}
