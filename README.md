# Matura z matematyki

Strona główna i trzy podstrony: **Arkusze** (podstawa i rozszerzenie), **Liczenie** (proste zadania do liczenia w głowie) oraz **Pomoc w zadaniu**, w której AI pokazuje błędny krok i tłumaczy poprawkę.

- `public/index.html`: cała strona. Zadania przykładowe są w tablicy `TASKS`.
- `public/liczenie.js`, `public/liczenie.css`: zakładka Liczenie, działa bez AI.
- `src/index.js`: serwer, który pyta model AI.
- `wrangler.jsonc`: ustawienia, w tym nazwa modelu (`MODEL`).

## Dodawanie arkuszy

Wrzuć plik PDF do właściwego folderu, np. `public/arkusze/podstawa/proste/`. Poziomy: `podstawa`, `rozszerzenie`. Trudność: `proste`, `srednie`, `ciezkie`. Na GitHubie: wejdź w folder, **Add file**, **Upload files**, **Commit changes**. Po chwili arkusz jest na stronie, w kolejności nazw plików.

- `podstawa-prosty-01.pdf` pokaże się jako „Arkusz 1 – proste”.
- `podstawa-prosty-01-klucz.pdf` doda przy nim link „Klucz”.
- Jeden plik może mieć najwyżej 25 MB.

Odhaczone arkusze pamięta tylko przeglądarka danej osoby (`arkusze-zrobione` w localStorage).

## Timer do matury

Daty i godziny są w tablicy `EXAMS` w `public/index.html`. Po ostatnim egzaminie timer sam znika. Na kolejny rok wpisz nowe terminy z komunikatu CKE.

## Zgłoszenia błędów

Przycisk „Zgłoś błąd” zapisuje zgłoszenie w bazie na Cloudflare (`src/zgloszenia.js`). Czyta się je na https://tryknothe.com/zgloszenia, hasło to osobny sekret `HASLO_ZGLOSZENIA` (ustawia się go tak samo jak `KOD_DOSTEPU`). Bez niego strona jest zamknięta. Limity: 10 zgłoszeń na godzinę z jednej sieci, 200 na dobę, 2000 łącznie.

## Blokada po błędnych hasłach

Trzy różne błędne hasła blokują daną sieć na 24 godziny, osobno dla `KOD_DOSTEPU` i `HASLO_ZGLOSZENIA`. Blokady widać i zdejmuje się na https://tryknothe.com/zgloszenia, po numerze, który zablokowana osoba ma na ekranie. Adresu IP nie zapisujemy, tylko jego skrót. Jeśli zablokuje się sama strona zgłoszeń, wejdź z innej sieci (np. z internetu w telefonie) i odblokuj.

## Uruchomienie na Cloudflare

1. Załóż darmowe konto na https://dash.cloudflare.com. Zostań na planie Free.
2. Wejdź w **Workers & Pages**, **Create application**, **GitHub** i wybierz to repozytorium. Nazwa aplikacji musi brzmieć `tryknothe`.
3. Kliknij **Save and Deploy**.
4. W ustawieniach aplikacji dodaj sekret `KOD_DOSTEPU` z długim, wymyślonym kodem. Bez niego AI jest wyłączone.
5. W ustawieniach aplikacji, w części **Domains**, przypnij swoją domenę. Adres `workers.dev` jest wyłączony w `wrangler.jsonc`.
6. Otwórz https://tryknothe.com i podaj kod przy pierwszym sprawdzeniu.

Klucz API nie jest potrzebny. Sekretów nie zapisuj w repozytorium.

Arkusze i klucze punktowania z `TASKS` widzi każdy, kto zajrzy w kod strony.

## Podstrony

Strona główna jest pod `/`, zakładki pod `/arkusze`, `/pomoc` i `/liczenie`. Wszystko jest w `public/index.html`, a stare linki typu `/#arkusze` nadal działają.
