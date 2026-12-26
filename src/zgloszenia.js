// Zgłoszenia błędów w arkuszach. Leżą w bazie Durable Object, widzi je tylko osoba z hasłem HASLO_ZGLOSZENIA
// (osobny sekret w panelu Cloudflare). Bez ustawionego sekretu czytanie jest zamknięte.
import { DurableObject } from 'cloudflare:workers';

const HOUR = 3600e3;
export const LIMITS = { perPerson: 10, perDay: 200, total: 2000 };

export class Zgloszenia extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS zgloszenia (id INTEGER PRIMARY KEY AUTOINCREMENT, czas INTEGER NOT NULL, arkusz TEXT NOT NULL, zadanie TEXT NOT NULL, opis TEXT NOT NULL, gotowe INTEGER NOT NULL DEFAULT 0, klucz TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS proby (kto TEXT NOT NULL, czas INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sol (id INTEGER PRIMARY KEY CHECK (id = 1), v TEXT NOT NULL);
      INSERT OR IGNORE INTO sol VALUES (1, lower(hex(randomblob(32))));`);
  }

  // Adresu IP nie zapisujemy, tylko jego skrót z solą, i to najwyżej na dobę.
  async who(ip) {
    const salt = this.sql.exec('SELECT v FROM sol').one().v;
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ip));
    return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  async add(ip, { arkusz, zadanie, opis }) {
    const who = await this.who(ip), now = Date.now(), n = (q, ...a) => this.sql.exec(q, ...a).one().n;
    this.sql.exec('DELETE FROM proby WHERE czas < ?', now - 24 * HOUR);
    if (n('SELECT count(*) n FROM proby WHERE kto = ? AND czas > ?', who, now - HOUR) >= LIMITS.perPerson ||
        n('SELECT count(*) n FROM proby') >= LIMITS.perDay ||
        n('SELECT count(*) n FROM zgloszenia') >= LIMITS.total) return { error: 'limit' };
    const klucz = crypto.randomUUID();
    this.sql.exec('INSERT INTO proby VALUES (?, ?)', who, now);
    const { id } = this.sql.exec('INSERT INTO zgloszenia (czas, arkusz, zadanie, opis, klucz) VALUES (?, ?, ?, ?, ?) RETURNING id', now, arkusz, zadanie, opis, klucz).one();
    return { id, klucz };
  }

  // Cofnąć może tylko autor zgłoszenia (ma jego klucz), przez godzinę.
  undo(id, klucz) {
    return this.sql.exec('DELETE FROM zgloszenia WHERE id = ? AND klucz = ? AND czas > ? RETURNING id', id, klucz, Date.now() - HOUR).toArray().length > 0;
  }

  list() {
    return this.sql.exec('SELECT id, czas, arkusz, zadanie, opis, gotowe FROM zgloszenia ORDER BY id DESC').toArray();
  }

  done(id, on) {
    return this.sql.exec('UPDATE zgloszenia SET gotowe = ? WHERE id = ? RETURNING id', on ? 1 : 0, id).toArray().length > 0;
  }
}

const text = (v, max) => typeof v === 'string' && v.length <= max ? v.trim() : null;

export async function reports(req, env, json) {
  const locked = () => !env.HASLO_ZGLOSZENIA ? json({ error: 'not_configured' }, 503) :
    req.headers.get('x-haslo') !== encodeURIComponent(env.HASLO_ZGLOSZENIA) ? json({ error: 'code' }, 401) : null;
  const db = env.ZGLOSZENIA.get(env.ZGLOSZENIA.idFromName('wszystkie'), { locationHint: 'weur' });
  if (req.method === 'GET') return locked() ?? json({ lista: await db.list() });
  if (!['POST', 'PATCH', 'DELETE'].includes(req.method)) return json({ error: 'method' }, 405);
  if (!/^application\/json/i.test(req.headers.get('content-type') ?? '') || Number(req.headers.get('content-length') ?? 1e9) > 6000) return json({ error: 'bad_request' }, 400);
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== 'object') return json({ error: 'bad_request' }, 400);

  if (req.method === 'PATCH') {
    const no = locked();
    if (no) return no;
    return Number.isInteger(b.id) && await db.done(b.id, b.gotowe === true) ? json({ ok: true }) : json({ error: 'not_found' }, 404);
  }
  if (req.method === 'DELETE') {
    return Number.isInteger(b.id) && typeof b.klucz === 'string' && await db.undo(b.id, b.klucz) ? json({ ok: true }) : json({ error: 'not_found' }, 404);
  }
  const arkusz = text(b.arkusz, 200), zadanie = text(b.zadanie ?? '', 10), opis = text(b.opis, 600);
  if (!/^\/arkusze\/(podstawa|rozszerzenie)\/(proste|srednie|ciezkie)\/[^/\\?#<>"]+\.pdf$/i.test(arkusz ?? '') || zadanie === null || !opis || opis.length < 5) return json({ error: 'bad_request' }, 400);
  // Pole-pułapka: człowiek go nie widzi, bot je wypełnia.
  if (b.strona) return json({ ok: true });
  const r = await db.add(req.headers.get('cf-connecting-ip') ?? '', { arkusz, zadanie, opis });
  return r.error ? json(r, 429) : json({ ok: true, ...r });
}
