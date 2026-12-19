# Priechodnosť ciest a dohľad vo V01

Porovnanie s verziou `fbe1024` na vetve `claude/gifted-mccarthy-4ck7q9`. Obe zostavenia obsahujú rovnakú svetelnú mriežku a rovnaké nastavenia pre autá, stromy a trávu. Zábery pochádzajú priamo z hry v Chromiu pri 1920 × 1080 cez SwiftShader. Na porovnanie sú vypnuté HUD, model vlastného auta a jeho svetlomety.

## Kláštorská

Cesta aj súbežný chodník mali príznak mosta. Hra vygenerovala dve dvojice zábradlí. Vpravo teraz pokračuje jeden zvýšený chodník. Zábradlie nad traťou alebo tokom musí mať voľný priestor mimo jazdných pruhov a napojení.

| Pred úpravou | Po úprave |
|---|---|
| ![Zábradlie v pravom pruhu](cesty-klastorska-pred.jpg) | ![Priechodný pruh a jednostranný chodník](cesty-klastorska-po.jpg) |

**Jazda s fyzikou.** Mercedes-AMG S 63 4MATIC+ začínal v pravom pruhu 2,15 m od osi rýchlosťou 43,2 km/h. Počas 180 krokov po 1/60 s bol stlačený plyn bez riadenia. Auto dostalo štartovaciu polohu a rýchlosť len raz. Pred zmenou narazilo po približne troch metroch do statického objektu. Za tri sekundy bol posun v smere jazdy **3,23 m pred úpravou a 69,96 m po nej**. Po zmene test nezaznamenal žiadny kontakt s kontrolovanými prekážkami.

## Žilinská cesta a Pažitský most

Na odbočke už nezostáva priečne zábradlie. Zachované úseky na mostoch majú uzavreté oceľové profily a stĺpiky na koncoch. Kamera stojí v oboch verziách na rovnakom mieste.

| Pred úpravou | Po úprave |
|---|---|
| ![Prekážka pred odbočením](cesty-most-pred.jpg) | ![Otvorená odbočka](cesty-most-po.jpg) |

## Príjazd z poľnej cesty

Pri odbočke na Žilinskej blízko letiska sa stretáva chodník s nespevnenou cestou. Pôvodný chodník mal naprieč výjazdom aj kolízne telesá. Tvorba obrubníkov a značenia teraz zohľadňuje aj takéto napojenia. Na nespevnenom povrchu sa zdieľané textúry používajú na štrk a mokré stopy kolies.

| Pred úpravou | Po úprave |
|---|---|
| ![Pôvodný výjazd](cesty-vyjazd-pred.jpg) | ![Výjazd po úprave](cesty-vyjazd-po.jpg) |

## Kontrola prejazdov

Test číta údaje hotovej scény. Zahrnul 686 asfaltových línií a 9 poľných ciest s aspoň jedným bodom v hrateľnej oblasti. Úprava desiatich úsekov obslužných ciest pridala medziľahlé body v zákrutách a posunula niektoré slepé konce pred steny. Zdrojové geodáta, pôdorysy domov a hranica V01 ostali zachované.

| Kontrolované diely zasahujúce do prejazdu | Pred | Po |
|---|---:|---:|
| Zábradlie | 245 | 0 |
| Ploty, múry, brány a živé ploty | 153 | 0 |
| Kontajnery na triedený odpad | 1 | 0 |
| Kolízne kvádre budov | 11 | 0 |
| Kolízne kvádre obrubníkov | 11 | 0 |

Jeden dlhý plot alebo jediný roh chodníka môže pozostávať z viacerých dielov. Pri plotoch, stĺpoch a mobiliári sa overuje celá šírka vozovky vrátane koncov, s konzervatívnou rezervou na hrúbku objektu. Pri budovách a obrubníkoch test overuje priechod široký 2,4 m pozdĺž osi podľa otočených kvádrov fyziky. Na úzkych dvoroch môže asfalt siahať až k stene. Kontrola nepokrýva polomer otáčania každého vozidla, všetky možné manévre ani pohyblivé prekážky.

## Budovy a ostatné objekty

Hra pri štarte načíta statickú geometriu. Dosah najvyššieho statického detailu budov, značenia, chodníkov, plotov, lámp, kríkov a mobiliáru je teraz aspoň 365 m. Pri pohybe sa do výberu pridá úsek na ďalších 0,75 s jazdy. Budovy sa prepínajú podľa najbližšieho bodu sektora a pri vzďaľovaní sa detail podrží o 15 % dlhšie. Doplnkové 3D diely fasád do 45 m, jednotlivé steblá trávy a detailné modely stromov a vozidiel majú samostatné dosahy.

| Pri stanici pred úpravou | Pri stanici po úprave |
|---|---|
| ![Pôvodné bytovky](cesty-stanica-pred.jpg) | ![Bytovky s vyšším detailom okolia](cesty-stanica-po.jpg) |

Pri štyroch pozíciách kamery na Kláštorskej, pri Pažitskom moste, pri stanici a pri letisku test overil výber sektorov do 350 m aj z bodu o 20 m ďalej pri rýchlosti 40 m/s. Zo 48 kontrol sektorov budov spĺňalo najvyšší statický detail pôvodne 13, po úprave všetkých 48. Počítajú sa aj opakované kontroly toho istého sektora. Sektory mimo záberu alebo zakryté inými objektmi môže vykresľovač ďalej vynechať.

### Zaťaženie pri záberoch

| Miesto | Volania pred | Volania po | Trojuholníky pred | Trojuholníky po |
|---|---:|---:|---:|---:|
| Kláštorská | 118 | 144 | 283 118 | 321 339 |
| Pažitský most | 169 | 216 | 505 576 | 561 143 |
| Bytovky pri stanici | 219 | 251 | 828 849 | 887 786 |
| Výjazd na Žilinskú | 164 | 158 | 473 118 | 469 302 |

Kamery majú zvislý uhol záberu 52°. Súradnice sú v absolútnych herných metroch.

| Miesto | Poloha (x, y, z) | Cieľ (x, y, z) |
|---|---|---|
| Kláštorská | (−2139,6 · 3,8 · −59) | (−2149 · 0 · −83) |
| Pažitský most | (−3108 · 8 · 439,6) | (−3080 · 0 · 444) |
| Bytovky pri stanici | (−3360 · 12 · −98) | (−3260 · 1 · −90) |
| Výjazd na Žilinskú | (−1613 · 9 · 699) | (−1602 · 0 · 707) |

Hodnoty sú z počítadiel Three.js pre jeden záber z každého miesta. Väčší dohľad znamená viac geometrie. SwiftShader vykresľuje softvérovo a z týchto údajov sa nedá určiť FPS na RTX 3060.

## Zopakovanie kontrol

Po zostavení cez `bash hra/dev/build.sh` spusti z koreňa repozitára `python3 -m http.server 8398 --directory hra --bind 127.0.0.1`. V druhom termináli použi prostredie podľa [návodu V01](../../../VERZIA01.md).

```sh
cd hra/dev
export CHROMIUM=/usr/bin/chromium GAME_URL=http://127.0.0.1:8398/ FIXED_PARKING=1
node test/road-space.js
node test/erosion.js
git show fbe1024:hra/index.html > /tmp/cesty-pred.html
REPORT_ONLY=1 HTML=/tmp/cesty-pred.html node test/road-clearance.js
node test/road-clearance.js
node test/road-contact.js
node test/district.js
DISTRICT=1 LEGS=2 node test/city-route.js
```

V izolovanom teste `road-contact.js` prešlo všetkých deväť áut cez obrubníky s výškou 12,5 aj 15 cm. Žiadne neprešlo cez pevnú stenu.

Test `district.js` kontroluje mapu, hranicu, obe vetvy Letiskovej a ciele v areáli. Pri teste `city-route.js` skript vedie vozidlo po GPS trase dlhej 3 275 m tam aj späť a kontroluje kontakty so stromami a obrubníkmi. Samostatnú jazdu bez nastavovania polohy počas pohybu overuje `road-clearance.js` na Kláštorskej.
