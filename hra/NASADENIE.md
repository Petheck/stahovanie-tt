# Nasadenie hry na Cloudflare (bezplatný plán)

Hra beží ako Cloudflare Worker s jedným Durable Objectom „Mesto“: stránka hry a spoločná miestnosť
pre všetkých hráčov naraz. Bez účtov a hesiel – hráč zadá len jednorazovú prezývku a vyberie postavu
(ak prezývku práve používa iný hráč, server k nej pridá číslo). Server nič neukladá. Miestnosť má
kapacitu 100 spojení (každý vidí najviac 60 najbližších hráčov do 900 m).

| súbor | čo robí |
|---|---|
| `wrangler.jsonc` (koreň repozitára) | nastavenie Workera „piescany“, väzby a migrácia Durable Objectu |
| `hra/worker/index.js` | Worker a Durable Object (rovnaký protokol a kontroly ako `hra/server/server.js`) |
| `hra/worker/test.js` | test cez `wrangler dev`: stránka, súbory, žiadne účty, prezývky, dvaja hráči |
| `hra/dev/test/cloudflare-play.js` | celá hra v prehliadači cez Worker: prezývka a postava počas načítania, štart, druhý hráč |
| `hra/dev/test/voice.js` | hlasový chat: traja hráči v prehliadači, skutočný WebRTC zvuk, pozvánky, stlmenie, odchod |
| `hra/server/voice.js` | hlasové hovory: pozvánky, členstvo, signalizácia (Worker aj Node), test `voice.test.js` |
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

Prezývku a vzhľad postavy si pamätá prehliadač hráča (localStorage), server nič neukladá.

## Limity bezplatného plánu a čo stoja viac hráči

- 100 000 požiadaviek Workerov a Durable Objectov denne. Správy hráčov cez WebSocket sa účtujú
  v pomere 20 : 1; hra posiela polohu najviac 15× za sekundu (pri státí raz za sekundu), takže jedna
  hodina hrania jedného hráča je zhruba 2 700 požiadaviek – denne asi 35 hráčohodín.
- Po vyčerpaní limitu prestane do polnoci (UTC) fungovať spoločná miestnosť, hra pre jedného hráča ostane.
- Plán **Workers Paid** za 5 USD mesačne zahŕňa viac a ďalšie použitie je lacné (rádovo centy za
  stovky hráčohodín). Kód sa pri prechode nemení.

## Hlasový chat (súkromné hovory cez WebRTC)

V mobile (P) je aplikácia **Voice chat**: pozvánky, skupinový hovor do 8 hráčov, mikrofón (aj kláves **Z**),
stlmenie a hlasitosť jednotlivých hráčov. Hlas ide **priamo medzi prehliadačmi** členov hovoru (WebRTC, Opus mono
s DTX, najviac 24 kb/s na spojenie). Cloudflare ho nevidí, neprenáša ani neukladá – Worker/Durable Object len
pozýva a preposiela krátke signalizačné správy (SDP, ICE) **iba medzi členmi toho istého hovoru**
(`hra/server/voice.js`, rovnaký kód pre Worker aj Node server).

**Nasadenie:** nič navyše. Stačí nasadiť novú verziu (push do `release`); nič sa nezapína ani neplatí.

**Prevádzkové náklady:**
- Zvuk nejde cez Cloudflare, takže sa nepočíta do limitov Workerov. Signalizácia je pár desiatok správ
  na začiatku hovoru a pri pripojení ďalšieho člena – zanedbateľné voči limitu 100 000 požiadaviek denne.
- STUN servery (`stun.cloudflare.com`, `stun.l.google.com`) sú bezplatné a verejné; len pomôžu prehliadačom
  zistiť verejnú adresu.
- Dáta platí každý hráč svojím pripojením: pri hovore s N hráčmi posiela aj prijíma (N−1) prúdov
  po najviac 24 kb/s, pri tichu oveľa menej (DTX). Pri 8 hráčoch je to rádovo do 170 kb/s tam aj späť.

**Voliteľný TURN server (vypnutý):** asi 10–20 % hráčov za prísnymi sieťami (niektoré firemné siete, mobilní
operátori s CGNAT) sa bez TURN servera nespojí priamo – v mobile uvidia pri člene stav „nespojený“. TURN
prenáša zvuk cez server, a preto **stojí peniaze** (platí sa za prenesené dáta) – nezapína sa bez tvojho súhlasu.
Ak ho budeš chcieť, vo Workeri `piescany` → **Settings → Variables and Secrets** pridaj:
- `TURN_URLS` – napr. `turn:turn.example.com:3478?transport=udp,turns:turn.example.com:5349` (čiarkou oddelené),
- `TURN_USERNAME`, `TURN_CREDENTIAL` – prihlasovacie údaje TURN služby (ako Secret).
Bez týchto premenných hra používa len bezplatné STUN servery. Rovnaké premenné číta aj Node server.

## Kniha návštev (kto a kedy hral)

Adresa hry + `/hraci` (napr. `https://…/hraci`) ukáže prezývky, čas príchodu, odchodu a dĺžku hry za posledných 30 dní.
Stránka je zamknutá heslom. Nastavenie raz: vo Workeri `piescany` → **Settings → Variables and Secrets** → **Add** →
typ **Secret**, názov `ADMIN_KEY`, hodnota = tvoje heslo → uložiť (Deploy). Pri otvorení stránky prehliadač vypýta
meno a heslo: meno ľubovoľné, heslo = `ADMIN_KEY`. Bez tohto sekretu sa stránka neotvorí nikomu.
IP adresy sa neukladajú; prezývku si volí každý sám.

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
