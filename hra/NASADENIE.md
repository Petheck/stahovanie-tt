# Nasadenie hry na Cloudflare (bezplatný plán)

Hra beží ako Cloudflare Worker s jedným Durable Objectom „Mesto“: stránka hry, účty hráčov
(meno a heslo, uložené vo vlastnej SQLite databáze objektu) a spoločná miestnosť pre všetkých
hráčov naraz (až 100 spojení, každý vidí najviac 60 najbližších hráčov do 900 m).

| súbor | čo robí |
|---|---|
| `wrangler.jsonc` (koreň repozitára) | nastavenie Workera „piescany“, väzby a migrácia Durable Objectu |
| `hra/worker/index.js` | Worker a Durable Object (rovnaký protokol a kontroly ako `hra/server/server.js`) |
| `hra/worker/test.js` | test cez `wrangler dev`: stránka, súbory, účty, ukladanie, dvaja hráči |
| `hra/dev/test/cloudflare-play.js` | celá hra v prehliadači cez Worker: prihlásenie, štart, druhý hráč |
| `hra/.assetsignore` | čo sa z `hra/` nenahráva na web (zdrojáky, server, Worker, dokumentácia) |

## Jednorazové nastavenie (raz, v prehliadači)

1. **Účet:** zaregistruj sa zadarmo na <https://dash.cloudflare.com/sign-up>.
2. **Doména:** v Cloudflare otvor **Domain Registration → Register Domains**, vyhľadaj `piescany.com` a kúp ju
   (ak je voľná). Ak ju už máš u iného registrátora, pridaj ju cez **Add a domain** a u registrátora nastav
   menné servery, ktoré ti Cloudflare ukáže.
3. **Prepojenie s GitHubom:** **Workers & Pages → Create → Import a repository**, prihlás GitHub a vyber
   `Petheck/stahovanie-tt`.
   - Názov projektu: `piescany` (musí sa zhodovať s `name` vo `wrangler.jsonc`).
   - Vetva na nasadzovanie: `release` (odporúčané, pozri nižšie).
   - Build command: nechaj prázdne. Deploy command: `npx wrangler deploy`. Root directory: `/`.
   - Ak už Worker `piescany` existuje, rovnaké nastavenie nájdeš v jeho **Settings → Build**.
   - Vetva sa pri importe predvyplní na `main` (web sťahovacej firmy). Po vytvorení projektu ju zmeň v
     **Settings → Build → Branch control** na `release`. Repository URL: `https://github.com/Petheck/stahovanie-tt`.
4. **Doména pre hru:** vo Workeri `piescany` otvor **Settings → Domains & Routes → Add → Custom domain**
   a zadaj `piescany.com` (prípadne aj `www.piescany.com`). Certifikát HTTPS vybaví Cloudflare sám.

Po prvom nasadení je hra na `https://piescany.com` aj na adrese `piescany.<tvoj-účet>.workers.dev`.

## Aktualizácie

Každý push do vetvy, ktorú si vybral v kroku 3, Cloudflare automaticky nasadí (asi minúta).
Na vývojovú vetvu `claude/gifted-mccarthy-4ck7q9` posiela zmeny viac AI naraz, preto je bezpečnejšia
samostatná vetva `release`: keď vývojovú verziu otestuješ, zlúči sa do `release` a až tá ide hráčom.
`hra/index.html` je v repozitári už zostavený, nasadenie preto nič nezostavuje.

Účty a uložený postup sú v Durable Objecte a nasadením novej verzie sa nestratia.

## Limity bezplatného plánu a čo stoja viac hráči

- 100 000 požiadaviek Workerov a Durable Objectov denne. Správy hráčov cez WebSocket sa účtujú
  v pomere 20 : 1; hra posiela polohu najviac 15× za sekundu (pri státí raz za sekundu), takže jedna
  hodina hrania jedného hráča je zhruba 2 700 požiadaviek – denne asi 35 hráčohodín.
- Po vyčerpaní limitu prestane do polnoci (UTC) fungovať miestnosť a prihlasovanie, statická hra ostane.
- Plán **Workers Paid** za 5 USD mesačne zahŕňa viac a ďalšie použitie je lacné (rádovo centy za
  stovky hráčohodín). Kód sa pri prechode nemení.
- Heslá sa hašujú PBKDF2-SHA256 s 25 000 iteráciami, aby sa prihlásenie zmestilo do limitu 10 ms CPU
  bezplatného plánu. Na platenom pláne sa dá počet iterácií zvýšiť (`PBKDF2_ITER` v `hra/worker/index.js`;
  staré heslá treba potom prehašovať pri prihlásení).

## Lokálne skúšanie

```bash
cd hra/worker && npm install && npm test
```

```bash
cd hra/worker && npx wrangler dev --config ../../wrangler.jsonc --port 8787
```

Hra je potom na <http://127.0.0.1:8787/>. Test celej hry v prehliadači (pri bežiacom `wrangler dev`):

```bash
cd hra/dev && GAME_URL=http://127.0.0.1:8787/ node test/cloudflare-play.js
```

Pôvodný Node server (`hra/server`) ostáva ako alternatíva pre vlastný server.
