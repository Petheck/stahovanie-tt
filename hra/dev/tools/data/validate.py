# Kontrola geografickej presnosti: zdrojové GPS (Overture/OSM) → herné súradnice → späť na GPS
import json, math, base64, gzip, struct, random, re
import pyarrow.parquet as pq
from shapely import wkb
import proj
src = open('../dev/src/098_pdata.js').read()
P = json.loads(src[src.index('{'):src.rindex('}') + 1])
def i16(b): raw = gzip.decompress(base64.b64decode(b)); return struct.unpack('<%dh' % (len(raw) // 2), raw)
G = P['geo']
def game_to_gps(x, z):  # rovnaký vzorec ako v hre (098g)
    n = -(z - G['shift'] - G['zoff']); c, s = math.cos(G['phi']), math.sin(G['phi'])
    E = x * c + n * s; N = -x * s + n * c
    return G['lat0'] + N / G['ky'], G['lon0'] + E / G['kx']
def hav(a, b):
    R = 6371008.8; la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))
rep = []
# 1) budovy: stred zdrojového pôdorysu vs. stred v hre
b = i16(P['b']); centers = []; o = 0
for i in range(P['nb']):
    centers.append((b[o] / 2, b[o + 1] / 2)); nr = b[o + 10]; o += 11
    for _ in range(nr): m = b[o]; o += 1 + m * 2
random.seed(3); rows = pq.read_table('buildings2.parquet').to_pylist(); random.shuffle(rows)
errs = []
from shapely.geometry import box as sbox
for r in rows[:4000]:
    g = wkb.loads(r['geometry']); c = g.centroid
    if g.area * 1e10 < 30: continue
    gx, gz = proj.to_game(c.x, c.y); gz += G['shift']
    best = min(centers, key=lambda p: (p[0] - gx) ** 2 + (p[1] - gz) ** 2) if len(errs) < 300 else None
    if best is None: break
    d = math.hypot(best[0] - gx, best[1] - gz)
    if d > 15: continue  # budova mimo mapy / základne
    la, lo = game_to_gps(*best)
    errs.append(hav((c.y, c.x), (la, lo)))
errs.sort(); rep.append(f'Budovy ({len(errs)} vzoriek): odchýlka stredu GPS – medián {errs[len(errs)//2]:.2f} m, 95 % {errs[int(len(errs)*0.95)]:.2f} m, max {errs[-1]:.2f} m')
# 2) mierka: vzdialenosť v hre vs. geodetická vzdialenosť
pairs = [((48.5917, 17.8296), (48.6252, 17.8284)), ((48.5935, 17.8396), (48.5905, 17.8455)), ((48.555, 17.77), (48.66, 17.885))]
for a, c in pairs:
    ax, az = proj.to_game(a[1], a[0]); cx, cz = proj.to_game(c[1], c[0])
    dg = math.hypot(cx - ax, cz - az); dt = hav(a, c)
    rep.append(f'Mierka {a}→{c}: hra {dg:.1f} m, skutočnosť {dt:.1f} m, chyba {100 * (dg - dt) / dt:+.3f} %')
# 3) uhly križovatiek: smer úsekov v hre vs. azimut zo zdroja
rows = pq.read_table('segments.parquet').to_pylist(); random.shuffle(rows); aerr = []
for r in rows[:2000]:
    g = wkb.loads(r['geometry']); cs = list(g.coords)
    if len(cs) < 2 or hav((cs[0][1], cs[0][0]), (cs[1][1], cs[1][0])) < 20: continue
    a1 = math.atan2((cs[1][0] - cs[0][0]) * proj.KX, (cs[1][1] - cs[0][1]) * proj.KY)
    x1, z1 = proj.to_game(*cs[0]); x2, z2 = proj.to_game(*cs[1])
    # v hre: sever = +x, východ = +z
    a2 = math.atan2(z2 - z1, x2 - x1) + proj.PHI + math.pi / 2  # odpočítať zámerné otočenie mapy (dráha letiska = os x)
    d = abs((a1 - a2 + math.pi) % (2 * math.pi) - math.pi); aerr.append(math.degrees(d))
aerr.sort(); rep.append(f'Mapa je otočená o {math.degrees(proj.PHI + math.pi / 2):.2f}° (dráha letiska = herná os x); po odpočítaní:')
rep.append(f'Smer ulíc ({len(aerr)} úsekov): odchýlka uhla medián {aerr[len(aerr)//2]:.4f}°, max {aerr[-1]:.4f}°')
# 4) spätná kontrola vzorca hry (GPS → hra → GPS)
la, lo = 48.5917, 17.8296; x, z = proj.to_game(lo, la); z += G['shift']; la2, lo2 = game_to_gps(x, z)
rep.append(f'Spätný prevod GPS: chyba {hav((la, lo), (la2, lo2)) * 1000:.3f} mm')
rep.append('Poznámka: základňa je zámerne posunutá o 140 m (na mieste letiska); budovy v areáli základne nie sú z mapových dát.')
print('\n'.join(rep)); open('accuracy_report.txt', 'w').write('\n'.join(rep) + '\n')
