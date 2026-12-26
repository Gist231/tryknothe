# Matura z matematyki

Strona z dwiema zakładkami: **Arkusze** (podstawa i rozszerzenie) oraz **Pomoc w zadaniu**, w której AI pokazuje błędny krok i tłumaczy poprawkę.

- `public/index.html`: cała strona. Zadania przykładowe są w tablicy `TASKS`.
- `src/index.js`: serwer, który pyta model AI.
- `wrangler.jsonc`: ustawienia, w tym nazwa modelu (`MODEL`).

## Uruchomienie na Cloudflare

1. Załóż darmowe konto na https://dash.cloudflare.com. Zostań na planie Free.
2. Wejdź w **Workers & Pages**, **Create application**, **GitHub** i wybierz to repozytorium. Nazwa aplikacji musi brzmieć `tryknothe`.
3. Kliknij **Save and Deploy**.
4. W ustawieniach aplikacji dodaj sekret `KOD_DOSTEPU` z długim, wymyślonym kodem. Bez niego AI jest wyłączone.
5. Otwórz adres kończący się na `workers.dev` i podaj kod przy pierwszym sprawdzeniu.

Klucz API nie jest potrzebny. Sekretów nie zapisuj w repozytorium.

Arkusze i klucze punktowania z `TASKS` widzi każdy, kto zajrzy w kod strony.
