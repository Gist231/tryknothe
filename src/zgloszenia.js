// Zgłoszenia błędów w arkuszach. Leżą w bazie Durable Object, widzi je tylko osoba z hasłem HASLO_ZGLOSZENIA
// (osobny sekret w panelu Cloudflare). Bez ustawionego sekretu czytanie jest zamknięte.
import { DurableObject } from 'cloudflare:workers';

const HOUR = 3600e3;
// Po tylu różnych błędnych hasłach sieć jest blokowana na dobę, osobno dla każdego z dwóch haseł.
export const TRIES = 3, BLOCK = 24 * HOUR;
// W IPv6 jeden użytkownik ma całą pulę adresów, więc liczy się jej początek (/64).
export function net(ip) {
  if (!ip.includes(':')) return ip;
  const [a, b] = ip.toLowerCase().split('::'), l = a ? a.split(':') : [], r = b ? b.split(':') : [];
  const full = b === undefined ? l : [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill('0'), ...r];
  return full.slice(0, 4).map(x => x.replace(/^0+(?=.)/, '')).join(':');
}
export const LIMITS = { perPerson: 10, perDay: 200, total: 2000 };

export class Zgloszenia extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS zgloszenia (id INTEGER PRIMARY KEY AUTOINCREMENT, czas INTEGER NOT NULL, arkusz TEXT NOT NULL, zadanie TEXT NOT NULL, opis TEXT NOT NULL, gotowe INTEGER NOT NULL DEFAULT 0, klucz TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS proby (kto TEXT NOT NULL, czas INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS blokady (kto TEXT PRIMARY KEY, gdzie TEXT NOT NULL, proby INTEGER NOT NULL, ostatnia TEXT NOT NULL, czas INTEGER NOT NULL, koniec INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS sol (id INTEGER PRIMARY KEY CHECK (id = 1), v TEXT NOT NULL);
      INSERT OR IGNORE INTO sol VALUES (1, lower(hex(randomblob(32))));`);
  }

  // Adresu IP nie zapisujemy, tylko jego skrót z solą, i to najwyżej na dobę.
  async who(ip) { return this.hash(net(ip)); }

  async hash(v) {
    const salt = this.sql.exec('SELECT v FROM sol').one().v;
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + v));
    return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // Wpuszcza albo liczy błędną próbę. Zablokowanej sieci nie wpuszcza nawet z dobrym hasłem,
  // bo inaczej dałoby się zgadywać dalej. To samo błędne hasło podane drugi raz nie zużywa próby.
  async gate(ip, gdzie, ok, haslo) {
    const kto = (await this.hash(gdzie + net(ip))).slice(0, 32), tag = (await this.hash(haslo)).slice(0, 8), now = Date.now();
    this.sql.exec('DELETE FROM blokady WHERE max(koniec, czas + ?) < ?', BLOCK, now);
    const row = this.sql.exec('SELECT proby, ostatnia, koniec FROM blokady WHERE kto = ?', kto).toArray()[0];
    const blocked = koniec => ({ error: 'blocked', numer: kto.slice(0, 6).toUpperCase(), koniec });
    if (row?.koniec > now) return blocked(row.koniec);
    if (ok) { if (row) this.sql.exec('DELETE FROM blokady WHERE kto = ?', kto); return null; }
    const proby = (row?.proby ?? 0) + (row?.ostatnia === tag ? 0 : 1), koniec = proby >= TRIES ? now + BLOCK : 0;
    this.sql.exec('INSERT OR REPLACE INTO blokady VALUES (?, ?, ?, ?, ?, ?)', kto, gdzie, proby, tag, now, koniec);
    return koniec ? blocked(koniec) : { error: 'code', zostalo: TRIES - proby };
  }

  blocks() {
    return this.sql.exec('SELECT upper(substr(kto, 1, 6)) numer, gdzie, czas, koniec FROM blokady WHERE koniec > ? ORDER BY czas DESC LIMIT 200', Date.now()).toArray();
  }

  unblock(numer) {
    return this.sql.exec('DELETE FROM blokady WHERE upper(substr(kto, 1, 6)) = ? RETURNING kto', numer).toArray().length > 0;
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

const base = env => env.ZGLOSZENIA.get(env.ZGLOSZENIA.idFromName('wszystkie'), { locationHint: 'weur' });

// Sprawdza hasło z nagłówka. Zwraca null, gdy wolno wejść, albo gotową odmowę.
export async function guard(req, env, json, gdzie, header, secret) {
  if (!secret) return json({ error: 'not_configured' }, 503);
  const given = req.headers.get(header) ?? '';
  if (!given) return json({ error: 'code' }, 401);
  const no = await base(env).gate(req.headers.get('cf-connecting-ip') ?? '', gdzie, given === encodeURIComponent(secret), given);
  return no ? json(no, no.error === 'blocked' ? 423 : 401) : null;
}

export async function reports(req, env, json) {
  const locked = () => guard(req, env, json, 'zgloszenia', 'x-haslo', env.HASLO_ZGLOSZENIA), db = base(env);
  if (req.method === 'GET') return await locked() ?? json({ lista: await db.list(), blokady: await db.blocks() });
  if (!['POST', 'PATCH', 'DELETE'].includes(req.method)) return json({ error: 'method' }, 405);
  if (!/^application\/json/i.test(req.headers.get('content-type') ?? '') || Number(req.headers.get('content-length') ?? 1e9) > 6000) return json({ error: 'bad_request' }, 400);
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== 'object') return json({ error: 'bad_request' }, 400);

  if (req.method === 'PATCH') {
    const no = await locked();
    if (no) return no;
    if (typeof b.odblokuj === 'string') return await db.unblock(b.odblokuj) ? json({ ok: true }) : json({ error: 'not_found' }, 404);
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
