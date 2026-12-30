import { get, put, del } from '@vercel/blob';
import { createHash } from 'node:crypto';

// Private objects only. Saves, voluntary ranking entries and explicit safety reports.
// No browser receives Blob credentials or a list of stored save IDs.
const limits = new Map();
const digest = (value) => createHash('sha256').update(value).digest('hex');
const options = { access: 'private', useCache: false };
async function read(path) {
  const file = await get(path, options);
  if (!file) return null;
  if (file.statusCode !== 200) throw Error('Read failed');
  return { etag: file.blob.etag, data: await new Response(file.stream).json() };
}
function monday() {
  const date = new Date(Date.now() - 18000000);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  const fail = (code) => res.status(code).json({ error: true });
  if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) return fail(405);
  if (req.headers.origin !== 'https://' + req.headers.host) return fail(403);
  if (!req.body || Number(req.headers['content-length']) > 50000 || JSON.stringify(req.body).length > 50000)
    return fail(413);
  const { op, code, value } = req.body;
  if (!/^[a-f0-9]{64}$/.test(code) || typeof code !== 'string') return fail(400);
  const ip = req.headers['x-vercel-forwarded-for'] || req.headers['x-forwarded-for'] || '';
  const minute = Math.floor(Date.now() / 60000);
  if (limits.size > 4000) limits.clear();
  const count = limits.get(ip);
  const next = count?.minute === minute ? count.n + 1 : 1;
  limits.set(ip, { minute, n: next });
  if (next > 45) return fail(429);
  const id = digest('world-save:' + code);
  const path = 'world/save/' + id + '.json';
  try {
    if (op === 'report') {
      if (
        next > 12 ||
        !value ||
        !['Acoso', 'Contenido inapropiado', 'Mensajes repetitivos', 'Otro'].includes(value.reason) ||
        typeof value.detail !== 'string' ||
        value.detail.length > 300 ||
        typeof value.player !== 'string' ||
        value.player.length > 24 ||
        typeof value.session !== 'string' ||
        !/^[0-9a-f-]{36}$/.test(value.session) ||
        !Array.isArray(value.messages) ||
        value.messages.length > 12 ||
        value.messages.some(
          (m) =>
            !m ||
            typeof m.text !== 'string' ||
            m.text.length > 600 ||
            typeof m.from !== 'string' ||
            m.from.length > 24,
        )
      )
        return fail(400);
      const { reason, detail, player, session, messages } = value;
      const report = {
        received: new Date().toISOString(),
        reason,
        detail,
        player,
        session,
        messages: messages.map((m) => ({ from: m.from, text: m.text, at: String(m.at).slice(0, 30) })),
      };
      await put('world/reports/' + monday() + '/' + id + '.json', JSON.stringify(report), {
        access: 'private',
        addRandomSuffix: false,
      });
      return res.json({ received: true });
    }
    if (op === 'restore') {
      const file = await read(path);
      if (!file) return fail(404);
      return res.json({ value: file.data, version: file.etag });
    }
    if (op === 'remove') {
      await del(path);
      return res.json({ ok: true });
    }
    if (op === 'save') {
      if (typeof value !== 'string' || !/^[-_A-Za-z0-9]{45,46000}$/.test(value)) return fail(400);
      const previous = typeof req.body.version === 'string' ? req.body.version : '';
      const file = await put(path, JSON.stringify(value), {
        access: 'private',
        addRandomSuffix: false,
        ...(previous ? { allowOverwrite: true, ifMatch: previous } : {}),
      });
      return res.json({ version: file.etag });
    }
    if (!['board', 'join', 'leave'].includes(op)) return fail(400);
    const week = monday(),
      table = 'world/week/' + week + '.json',
      key = digest('rank:' + week + code).slice(0, 32);
    if (
      op === 'join' &&
      (!value ||
        value.week !== week ||
        typeof value.name !== 'string' ||
        !/^[\p{L}\p{N} _-]{1,24}$/u.test(value.name) ||
        ![0, 1, 2, 3].includes(value.avatar) ||
        ![value.wins, value.points, value.xp].every(
          (n) => Number.isSafeInteger(n) && n >= 0 && n <= 10000000,
        ) ||
        value.wins * 10 > value.points ||
        value.points > value.xp)
    )
      return fail(400);
    for (let attempt = 0; attempt < 4; attempt++) {
      const file = await read(table);
      let rows = file?.data || [];
      if (op !== 'board') {
        rows = rows.filter((row) => row.key !== key);
        if (op === 'join') {
          const { name, avatar, xp, wins, points } = value;
          rows.push({ key, name, avatar, xp, wins, points });
          rows.sort((a, b) => b.points - a.points || b.wins - a.wins);
          rows = rows.slice(0, 200);
        }
        try {
          await put(table, JSON.stringify(rows), {
            access: 'private',
            addRandomSuffix: false,
            ...(file ? { allowOverwrite: true, ifMatch: file.etag } : {}),
          });
        } catch (e) {
          if (attempt === 3) throw e;
          continue;
        }
      }
      return res.json({ rows, key, week });
    }
  } catch (e) {
    return fail(e.name === 'BlobPreconditionFailedError' || e.name === 'BlobAlreadyExistsError' ? 409 : 503);
  }
}
