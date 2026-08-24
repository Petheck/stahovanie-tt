# Sťahovanie Trnava — nový web

Spustenie: `python -m http.server 8080` v tomto priečinku → http://localhost:8080

```
index.html
assets/css/style.css
assets/js/main.js
assets/img/          fotky (vlastné + voľne dostupné z Unsplash)
```

## Prevzaté zo starého webu (overené)
- Názov: Sťahovanie TRNAVA
- Telefóny: 0902 706 193, 0911 368 432
- E-mail: stahovanie.sluzby.preprava@gmail.com
- Adresa: Spartakovská 46, Trnava 917 01
- Otváracie hodiny: Po – Ne 6:00 – 22:00
- Pôsobia od roku 2014
- Služby: sťahovanie domov, bytov, garáží, kancelárií, firiem, skladov, škôl,
  archívov, výrobných hál, trezorov, klavírov; vypratávanie a likvidácia
  nábytku; odvoz na zberný dvor; preprava do zahraničia
- Fotky `work-1.jpg`, `work-2.jpg`, `van-2.jpg` pochádzajú z ich pôvodnej galérie

## VYMYSLENÉ — pred spustením dať potvrdiť majiteľovi

| Kde | Čo treba potvrdiť |
|---|---|
| Cenník + kalkulačka | všetky sadzby: 39/55/69 €/hod, 0,70 €/km, +8 €/poschodie, doplnkové služby, min. cena 90 €, príplatok 15 % |
| Štatistiky pod hero | „1200+ zákaziek“, „50 km dojazd“, „20 m³“ |
| Vozový park | rozmery, objem a nosnosť oboch dodávok |
| Referencie | 3 ukážkové recenzie – nahradiť reálnymi (napr. z Google profilu) |
| FAQ | nástup do 24–48 h, storno zdarma 24 h vopred, fakturácia, baliaci materiál |
| Oblasť pôsobenia | zoznam obcí a miest |
| Hero odrážky | „obhliadka zdarma“, „nástup do 24 hodín“ |

## Kde sa čo mení
- **Ceny v kalkulačke**: `assets/js/main.js`, konštanty `SCOPES`, `RATE`, `KM`,
  `FLOOR`, `EXTRAS`, `MIN_PRICE` — musia sedieť s tabuľkou v `index.html` (sekcia `#cennik`).
- **Texty a čísla**: priamo v `index.html`, sekcie sú označené komentármi.
- **Farby a písma**: `assets/css/style.css`, premenné v `:root`.

## Poznámky k funkčnosti
- Kontaktný formulár nemá backend — po odoslaní otvorí e-mailový klient
  s predvyplnenou správou (`mailto:`). Pri ostrom nasadení odporúčam napojiť na
  formulárovú službu (Formspree, Web3Forms) alebo PHP skript na hostingu.
- Mapa sa načíta z OpenStreetMap až po kliknutí (rýchlejšie načítanie, žiadne
  volanie tretej strany bez súhlasu návštevníka).
- Obrázky z Unsplash sú voľne použiteľné, ale ideálne ich postupne nahradiť
  vlastnými fotkami z reálnych zákaziek.
- Web je jednostránkový, plne responzívny, s SEO metadátami a schema.org
  značkovaním typu `MovingCompany`.
