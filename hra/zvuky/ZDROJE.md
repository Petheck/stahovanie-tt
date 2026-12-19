# Zvuky hry

Pôvodné nahrávky dodal používateľ (december 2026) a ručí za licenciu na ich použitie v hre.
Spracovanie (ffmpeg + numpy): mono 44,1 kHz, vyrezaný jeden výstrel, odstránené ticho na začiatku, 2 ms nábeh,
plynulé stíšenie konca, zjednotená špičková hlasitosť −1 dBFS; slučky motorov s prelínaním 0,35 s ako WAV (bez oneskorenia kódovača MP3).

| súbor | pôvodný úsek | použitie v hre |
|---|---|---|
| puska.mp3 | 0,19–0,70 s (prvý výstrel) | puška hráča, vojaci, iní hráči |
| pistol.mp3 | 7,47–8,95 s (samostatný výstrel) | pištoľ |
| gulomet.mp3 | 0,86–1,80 s | guľomet džípu a tanku; kanón stíhačky a vrtuľníka (0,78× hlbší) |
| kanon.mp3 | 0,24–4,20 s | kanón tanku |
| raketa.mp3 | 0,15–4,00 s | odpálenie rakiet a riadených striel |
| vybuch.mp3 | 0,91–7,30 s | výbuchy (oneskorenie podľa vzdialenosti, väčší výbuch hlbší) |
| naraz.mp3 | 1,47–4,10 s | náraz vozidla (hlasitosť podľa sily nárazu) |
| motor_auto.wav | slučka 11,8–14,1 s | motor áut, rýchlosť prehrávania 0,6–1,6× podľa otáčok |
| motor_tank.wav | slučka 0,5–3,3 s | motor tanku, 0,75–1,35× podľa otáčok, navrch syntetické rinčanie pásov |

Zvuky, ktoré tu chýbajú (prúdový motor, rotor, klaksón, vietor, dážď, rozhranie), hra stále syntetizuje v `dev/src/01_core.js`.
Kód: `dev/src/098zz_sounds.js`, test `dev/test/sounds.js` (potrebuje HTTP server).
