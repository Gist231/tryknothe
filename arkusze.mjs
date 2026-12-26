// Tworzy public/arkusze/lista.json z plików w folderach. Uruchamia się samo przy wdrożeniu (wrangler.jsonc).
import { existsSync, readdirSync, writeFileSync } from 'node:fs';

// podstawa-prosty-01 pokazuje się jako „Arkusz 1 – proste”, inne nazwy bez zmian.
const OPIS = { proste: 'proste', srednie: 'średnie', ciezkie: 'ciężkie' };
const nazwa = (n, t) => /^(podstawa|rozszerzenie)-[a-z]+-\d+$/.test(n) ? `Arkusz ${Number(n.match(/\d+$/)[0])} – ${OPIS[t]}` : n.replace(/[-_]+/g, ' ').trim();

const lista = {};
for (const poziom of ['podstawa', 'rozszerzenie']) {
  lista[poziom] = {};
  for (const trudnosc of ['proste', 'srednie', 'ciezkie']) {
    const folder = `arkusze/${poziom}/${trudnosc}`;
    const pliki = existsSync(`public/${folder}`) ? readdirSync(`public/${folder}`).filter(p => /\.pdf$/i.test(p)) : [];
    const adres = p => `/${folder}/${encodeURIComponent(p)}`;
    const rdzen = p => p.replace(/\.pdf$/i, '');
    const klucz = p => rdzen(p).replace(/[-_ ]+(klucz|odpowiedzi)$/i, '');
    lista[poziom][trudnosc] = pliki
      .filter(p => klucz(p) === rdzen(p))
      .sort((a, b) => a.localeCompare(b, 'pl', { numeric: true }))
      .map(p => {
        const odp = pliki.find(o => o !== p && klucz(o) === rdzen(p));
        return { nazwa: nazwa(rdzen(p), trudnosc), plik: adres(p), ...(odp && { odpowiedzi: adres(odp) }) };
      });
  }
}
writeFileSync('public/arkusze/lista.json', JSON.stringify(lista));
