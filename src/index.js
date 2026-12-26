import { guard, reports } from './zgloszenia.js';
export { Zgloszenia } from './zgloszenia.js';

// Pośrednik między stroną a modelem AI. Model wybiera się w wrangler.jsonc.
const json = (o, status = 200) => Response.json(o, { status, headers: { 'cache-control': 'no-store' } });

// Modele zwracają odpowiedź w różnych kształtach.
export function readAnswer(r) {
  const c = r?.choices?.[0];
  const text = c?.message?.content ?? r?.response ??
    r?.output?.filter(o => o.type === 'message').flatMap(o => o.content).map(p => p.text ?? '').join('') ?? '';
  return { text: typeof text === 'string' ? text.trim() : '', truncated: c?.finish_reason === 'length' };
}

function valid(b) {
  const m = b?.messages;
  return Array.isArray(m) && m.length > 0 && m.length <= 14 &&
    m.every(x => (x?.role === 'user' || x?.role === 'assistant') && typeof x.content === 'string') &&
    m.reduce((n, x) => n + x.content.length, 0) <= 30000 &&
    (b.image === undefined || (typeof b.image === 'string' && b.image.startsWith('data:image/jpeg;base64,') && b.image.length <= 3000000));
}

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path === '/api/blad') {
      try { return await reports(req, env, json); } catch (e) { console.error('BLAD', e?.message); return json({ error: 'server' }, 503); }
    }
    if (path !== '/api/pomoc') return json({ error: 'not_found' }, 404);
    if (req.method === 'GET') return json({ ok: Boolean(env.KOD_DOSTEPU), photo: Boolean(env.MODEL_ZDJECIA) });
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    let no;
    try { no = await guard(req, env, json, 'pomoc', 'x-kod', env.KOD_DOSTEPU); } catch (e) { console.error('HASLO', e?.message); return json({ error: 'server' }, 503); }
    if (no) return no;

    const body = await req.json().catch(() => null);
    if (!valid(body)) return json({ error: 'bad_request' }, 400);
    const messages = body.messages.map(({ role, content }) => ({ role, content }));
    if (body.image) {
      const last = messages.at(-1);
      last.content = [{ type: 'text', text: last.content }, { type: 'image_url', image_url: { url: body.image } }];
    }
    try {
      const opts = { messages, max_tokens: 6000, temperature: 0.2 };
      // Bez tego model od zdjęć „myśli” kilka minut i strona nie doczeka się odpowiedzi.
      if (body.image) opts.chat_template_kwargs = { enable_thinking: false };
      const out = readAnswer(await env.AI.run(body.image ? env.MODEL_ZDJECIA : env.MODEL, opts));
      return out.text ? json(out) : json({ error: 'empty' }, 502);
    } catch (e) {
      console.error('AI', e?.message);
      return /neurons|limit|429|4006/i.test(e?.message ?? '') ? json({ error: 'limit' }, 429) : json({ error: 'ai' }, 502);
    }
  },
};
