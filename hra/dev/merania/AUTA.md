# Autá na Žilinskej

Kontrolné zábery priamo z hry v rozlíšení 1920 × 1080. Chromium vykresľovalo scénu cez SwiftShader. Zábery slúžia na kontrolu vzhľadu. Výkon na fyzickej grafickej karte z nich nemožno vyčítať.

## Corvette C7 pred úpravou

Verzia `6f3aa1c`. Na čiernom aute sú viditeľné chyby odleskov na skle, neúplné disky a svetlá pred nárazníkom.

![Pôvodná Corvette](auto-c7-pred.jpg)

## Corvette C7 po úprave

Rovnaká poloha, farba a uhol kamery. Lak a sklo používajú prepočítané normály. Predné svetlá kopírujú tvar karosérie.

![Upravená Corvette](auto-c7-po.jpg)

![Zadné svetlá a štyri koncovky výfuku](auto-c7-zadna.jpg)

## Audi A7

![Zadné svetlá a osadenie značky](auto-a7-zadna.jpg)

Dva svetlomety osvetľujú povrch cesty. Na ľavej strane vozovky vidno aj svetlo pouličnej lampy.

![Výhľad na mokrú cestu](auto-a7-svetla.jpg)

## Range Rover Sport

![Odlesky na dverách, pneumatiky a maska](auto-range-rover.jpg)

Na kontrolu spodnej strany sme pri fotení otočili model na bok a vypli svetlá auta.

![Podvozok a uloženie kolies](auto-podvozok.jpg)

## Kontroly

- `node test/car-visuals.js` kontroluje 12 variantov vrátane Oriona GT, Oriona Tour a džípu Rys. Test zahŕňa smerovky, brzdové a cúvacie svetlá, polohu kolies pri pretočení a prepnutie detailu pri nastúpení.
- `node test/fleet.js` skúša jazdné vlastnosti deviatich civilných áut, parkovanie a simulovaný príchod a odchod ďalšieho hráča.
- `node test/fleet-decode.js` porovnáva dekódery s WebAssembly a bez neho pre 18 variantov modelov.

Pri deviatich civilných modeloch má detailné koleso 2 724 až 2 832 trojuholníkov. Menšia verzia rovnakého kolesa má 804 až 912. Ide o počet trojuholníkov jedného kolesa, celková zmena záťaže závisí od počtu blízkych áut v zábere.
