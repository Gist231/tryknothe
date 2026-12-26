// Tworzy public/arkusze/lista.json z plików w folderach. Uruchamia się samo przy wdrożeniu (wrangler.jsonc).
import { existsSync, readdirSync, writeFileSync } from 'node:fs';

const lista = {};
for (const poziom of ['podstawa', 'rozszerzenie']) {
  lista[poziom] = {};
  for (const trudnosc of ['proste', 'srednie', 'ciezkie']) {
    const folder = `arkusze/${poziom}/${trudnosc}`;
    const pliki = existsSync(`public/${folder}`) ? readdirSync(`public/${folder}`).filter(p => /\.pdf$/i.test(p)) : [];
    const adres = p => `${folder}/${encodeURIComponent(p)}`;
    const rdzen = p => p.replace(/\.pdf$/i, '');
    const klucz = p => rdzen(p).replace(/[-_ ]+odpowiedzi$/i, '');
    lista[poziom][trudnosc] = pliki
      .filter(p => klucz(p) === rdzen(p))
      .sort((a, b) => a.localeCompare(b, 'pl', { numeric: true }))
      .map(p => {
        const odp = pliki.find(o => o !== p && klucz(o) === rdzen(p));
        return { nazwa: rdzen(p).replace(/[-_]+/g, ' ').trim(), plik: adres(p), ...(odp && { odpowiedzi: adres(odp) }) };
      });
  }
}
writeFileSync('public/arkusze/lista.json', JSON.stringify(lista));
