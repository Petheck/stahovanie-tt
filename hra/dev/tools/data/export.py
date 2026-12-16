import pyarrow.parquet as pq, math, json, base64, struct, random
from shapely import wkb
from shapely.geometry import Polygon, LineString, Point, box as sbox
from shapely.ops import transform
import proj
SHIFT = 140
def G(lon, lat):
    x, z = proj.to_game(lon, lat); return x, z + SHIFT
import warnings; warnings.filterwarnings('ignore')
def tr(geom): return transform(lambda xs, ys, zs=None: (lambda pts: ([p[0] for p in pts], [p[1] for p in pts]))([G(a, b) for a, b in zip(xs, ys)]), geom)
BASEBOX = sbox(-835, -535, 835, 530)
# hranica mapy (skutočný bbox, okraj 150 m)
W, E, S, N = 17.765, 17.89, 48.55, 48.665
corners = [G(W, S), G(E, S), G(E, N), G(W, N)]
cx = sum(p[0] for p in corners) / 4; cz = sum(p[1] for p in corners) / 4
border = [(cx + (x - cx) * 0.97, cz + (z - cz) * 0.97) for x, z in corners]
BPOLY = Polygon(border)
import gzip
def i16(vals): return base64.b64encode(gzip.compress(struct.pack('<%dh' % len(vals), *[max(-32768, min(32767, int(round(v)))) for v in vals]), 9)).decode()
# ---------- budovy (skutočné pôdorysy vrátane dvorov, typ strechy, farby)
CLS = {'apartments': 1, 'commercial': 2, 'retail': 2, 'office': 2, 'hotel': 2, 'industrial': 3, 'garage': 4, 'garages': 4, 'church': 5, 'chapel': 5, 'school': 6, 'hospital': 6, 'public': 6, 'civic': 6, 'detached': 0, 'house': 0, 'semidetached_house': 0, 'terrace': 0}
ROOF = {'flat': 0, 'gabled': 1, 'half_hipped': 2, 'hipped': 2, 'pyramidal': 3, 'skillion': 1, 'round': 4, 'dome': 4, 'onion': 4}
def c565(hx):
    if not hx or len(hx) != 7: return 0
    r, g, b = int(hx[1:3], 16), int(hx[3:5], 16), int(hx[5:7], 16)
    v = ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3)
    return v - 65536 if v > 32767 else (v or 1)
random.seed(7)
RB = random.Random(7)
# landuse pre budovy bez typu (poľnohospodárske haly, priemysel, školy)
from shapely.strtree import STRtree as _STR
_lu = [r for r in pq.read_table('landuse.parquet').to_pylist() if r['subtype'] in ('agriculture', 'developed', 'education')]
_lug = [wkb.loads(r['geometry']) for r in _lu]; _lut = _STR(_lug)
def lu_at(lon, lat):
    p = Point(lon, lat)
    for k in _lut.query(p):
        if _lug[k].contains(p): return _lu[k]
    return None
# časti budov (Overture building_part – veže, krídla s vlastnou výškou a strechou)
_parts = {}
for p in pq.read_table('bparts.parquet').to_pylist():
    if p['min_height'] or p['min_floor']: continue  # previsy / prístrešky vo výške – vynechané
    _parts.setdefault(p['building_id'], []).append(p)
def part_h(p):
    if p['num_floors']: return p['num_floors'] * 3.0 + 1.0
    if p['height']: return p['height']
    return None
bl = []; nb = 0; bcent = []; gym = None; bpp = []; gid = 0
stats = {'lu': 0, 'parts': 0, 'drop': 0, 'q': 0}
def emit(g, cls, roof, h, fc, rc):
    global bl, nb
    obb = g.minimum_rotated_rectangle
    pts = list(obb.exterior.coords)[:4]
    e1 = (pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]); e2 = (pts[2][0] - pts[1][0], pts[2][1] - pts[1][1])
    w = math.hypot(*e1); d = math.hypot(*e2); ang = math.atan2(e1[1], e1[0]); c = obb.centroid
    pg = g.simplify(0.45)
    if len(pg.exterior.coords) > 30: pg = g.simplify(1.4)
    if pg.is_empty or pg.geom_type != 'Polygon' or len(pg.exterior.coords) > 44: pg = obb
    ringsL = [pg.exterior] + [i for i in pg.interiors if Polygon(i).area > 25][:4]
    rec = [c.x * 2, c.y * 2, w * 10, d * 10, ang * 1000, h * 10, cls, roof, fc, rc, len(ringsL)]
    for ring in ringsL:
        cs = list(ring.coords)[:-1]
        rec.append(len(cs))
        for x, z in cs: rec += [(x - c.x) * 4, (z - c.y) * 4]
    bl += rec; nb += 1
    return nb - 1
for r in pq.read_table('buildings2.parquet').to_pylist():
    g0 = wkb.loads(r['geometry'])
    g = tr(g0)
    if g.geom_type == 'MultiPolygon': g = max(g.geoms, key=lambda p: p.area)
    if g.area < 12 or not BPOLY.contains(g.centroid) or g.intersects(BASEBOX): continue
    g = g.buffer(0)
    if g.geom_type != 'Polygon': continue
    obb = g.minimum_rotated_rectangle
    pts = list(obb.exterior.coords)[:4]
    e1 = (pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]); e2 = (pts[2][0] - pts[1][0], pts[2][1] - pts[1][1])
    w = math.hypot(*e1); d = math.hypot(*e2)
    c = obb.centroid; a = g.area; rect = a / max(1, obb.area)
    cls = CLS.get(r['class'], -1)
    if cls == -1:
        cls = {'industrial': 3, 'commercial': 2, 'religious': 5, 'education': 6, 'civic': 6, 'medical': 6, 'outbuilding': 4, 'agricultural': 3}.get(r['subtype'], -1)
        if cls == -1 and a >= 400 and not r['num_floors']:
            # bez typu: podľa využitia územia (skutočné dáta land_use)
            cp = g0.representative_point(); lu = lu_at(cp.x, cp.y)
            if lu:
                cls = {'agriculture': 3, 'education': 6}.get(lu['subtype'], 2 if lu['class'] in ('commercial', 'retail') else 3)
                stats['lu'] += 1
        if cls == -1: cls = 0 if a < 400 else 1
        if a < 45: cls = 4
    nm = (r['names'] or {}).get('primary') or ''
    if 'Coubertin' in nm: gym = g
    roof = ROOF.get(r['roof_shape'], -1)
    if roof == -1:
        if cls == 0 and a < 380 and rect > 0.8: roof = 1 if RB.random() < 0.55 else 2
        elif cls == 5 and rect > 0.75: roof = 1
        elif cls == 4 and a > 25 and rect > 0.85 and RB.random() < 0.3: roof = 1
        else: roof = 0
    if roof in (1, 2, 3) and rect < 0.72: roof = 0
    rh = min(6.5, min(w, d) * (0.42 if roof == 1 else 0.36)) if roof in (1, 2, 3) else 0
    if r['num_floors']: h = r['num_floors'] * 3.0 + (0.6 if rh else 1.0)
    elif r['height']: h = max(2.5, r['height'] - rh * 0.8)
    else:
        # odhad: celé podlažia (3 m), aby okná sedeli s rímsou
        if cls == 0: fl = 1 if (a < 110 or RB.random() < 0.4) else 2
        elif cls == 1: fl = max(3, min(12, round((12 + a / 120) / 3)))
        elif cls == 2: fl = 2 + (a > 700) + (a > 1600)
        elif cls == 6: fl = 3 + (a > 1500)
        else: fl = 0
        if fl: h = fl * 3.0 + (0.5 if rh else 1.0); stats['q'] += 1
        else:
            h = {3: 9, 4: 2.8, 5: 14}[cls] if cls in (3, 4, 5) else 9
            if cls == 3 and a < 600: h = 6.5
            if rh: h -= rh * 0.55
            h *= RB.uniform(0.9, 1.1)
    h = max(2.4, h)
    bcent.append((c.x, c.y))
    parts = _parts.get(r['id'])
    fc, rc = c565(r['facade_color']), c565(r['roof_color'])
    if parts:
        pg_ = []
        for p in parts:
            q = tr(wkb.loads(p['geometry']))
            if q.geom_type == 'MultiPolygon': q = max(q.geoms, key=lambda t: t.area)
            q = q.buffer(0)
            if q.geom_type != 'Polygon' or q.area < 8: continue
            pg_.append((p, q))
        from shapely.ops import unary_union
        cov = unary_union([q for _, q in pg_]).intersection(g).area / a if pg_ else 0
        hs = [part_h(p) for p, _ in pg_ if part_h(p)]
        if cov < 0.95:
            if not (r['num_floors'] or r['height']) and hs: h = min(h, max(min(hs), 6.4))
            pi = emit(g, cls, roof, h, fc, rc)
        else:
            pi = -1; stats['drop'] += 1
        for p, q in pg_:
            ph = part_h(p) or h
            pr = ROOF.get(p['roof_shape'], 0)
            qa = q.area; qr = qa / max(1, q.minimum_rotated_rectangle.area)
            if pr in (1, 2, 3) and qr < 0.72: pr = 0
            if p['num_floors'] and pr in (1, 2, 3): ph -= 0.4
            if cov < 0.95: q = q.buffer(0.1, join_style=2)  # steny tesne pred stenou hlavnej budovy (bez z-fightingu)
            k = emit(q, cls, pr, ph, c565(p['facade_color']) or fc, c565(p['roof_color']) or rc)
            bpp += [k, pi, gid]; stats['parts'] += 1
        gid += 1
        continue
    emit(g, cls, roof, h, fc, rc)
print('buildings stats', stats)
import pickle; random.setstate(pickle.load(open('rstate_after_b.pkl', 'rb')))
# ---------- cesty
RC0 = None
RC = {'motorway': 1, 'trunk': 1, 'primary': 2, 'secondary': 3, 'tertiary': 4, 'residential': 5, 'unclassified': 5, 'living_street': 6, 'service': 7, 'pedestrian': 8, 'footway': 9, 'cycleway': 9, 'path': 10, 'track': 11, 'unknown': 7, 'standard_gauge': 20}
from shapely.strtree import STRtree
btree = STRtree([Point(x, z) for x, z in bcent])
names = []; nidx = {}; rd = []
drive = []
# 1. prechod: zdieľané vrcholy (križovatky uprostred segmentov) – úsečky sa v nich rozdelia,
#    aby každá križovatka bola koncovým bodom (graf pre navigáciu a premávku)
segs = []
from collections import Counter
cnt = Counter()
for r in pq.read_table('segments.parquet').to_pylist():
    c = RC.get(r['class'])
    if not c: continue
    g = tr(wkb.loads(r['geometry']))
    if g.geom_type != 'LineString': continue
    segs.append((r, c, g))
    for p in set((round(x * 2), round(z * 2)) for x, z in g.coords): cnt[p] += 1
def split_shared(g):
    cs = list(g.coords); out = []; cur = [cs[0]]
    for k in range(1, len(cs)):
        cur.append(cs[k])
        if k < len(cs) - 1 and cnt[(round(cs[k][0] * 2), round(cs[k][1] * 2))] > 1: out.append(LineString(cur)); cur = [cs[k]]
    if len(cur) > 1: out.append(LineString(cur))
    return out
for r, c, g0 in segs:
    if r['subclass'] == 'crosswalk': c = 12
    fl = str(r['road_flags'] or '')
    flags = (2 if 'is_bridge' in fl else 0) | (4 if 'is_tunnel' in fl else 0)
    nm = (r['names'] or {}).get('primary') or ''
    if nm not in nidx: nidx[nm] = len(names); names.append(nm)
    for piece in split_shared(g0):
        g = piece.intersection(BPOLY)
        if g.is_empty: continue
        g = g.difference(BASEBOX.buffer(-5)) if c != 20 else g
        for part in (g.geoms if hasattr(g, 'geoms') else [g]):
            if part.geom_type != 'LineString' or part.length < 1: continue
            part = part.simplify(0.8)
            pts = list(part.coords)
            if 2 <= c <= 6: drive.append(part)
            f2 = flags
            if 2 <= c <= 6 and not (flags & 2):
                mid = part.interpolate(0.5, normalized=True)
                if len(btree.query(mid.buffer(38))) >= 2: f2 |= 1
            rd += [c, nidx[nm], f2, len(pts)] + [v * 2 for p in pts for v in p]
# potoky ako úzke vodné čiary
for r in pq.read_table('water.parquet').to_pylist():
    gg = wkb.loads(r['geometry'])
    if gg.geom_type != 'LineString': continue
    g = tr(gg).intersection(BPOLY)
    for part in (g.geoms if hasattr(g, 'geoms') else [g]):
        if part.geom_type != 'LineString' or part.length < 5: continue
        pts = list(part.simplify(1.5).coords)
        rd += [30 if r['class'] in ('stream', 'drain', 'ditch') else 31, 0, 0, len(pts)] + [v * 2 for p in pts for v in p]
def rings(poly, tol):
    poly = poly.simplify(tol)
    if poly.is_empty or poly.geom_type != 'Polygon': return None
    return [[round(v) for p in poly.exterior.coords[:-1] for v in p]] + [[round(v) for p in h.coords[:-1] for v in p] for h in poly.interiors]
water = []
for r in pq.read_table('water.parquet').to_pylist():
    gg = wkb.loads(r['geometry'])
    if 'Polygon' not in gg.geom_type: continue
    g = tr(gg).intersection(BPOLY)
    for part in (g.geoms if hasattr(g, 'geoms') else [g]):
        if part.geom_type == 'Polygon' and part.area > 30:
            rr = rings(part, 2.0)
            if rr: water.append(rr)
green = []; treepts = []; gcls = []
# trieda zelene: 1 park, 2 záhrada, 3 cintorín, 4 trávnik, 5 lúka, 6 rekreačná plocha, 7 golf, 8 sad, 9 záhradkárska osada, 10 neudržiavaná plocha
GCLS = {'park': 1, 'garden': 2, 'cemetery': 3, 'grass': 4, 'meadow': 5, 'recreation_ground': 6, 'golf': 7, 'orchard': 8, 'allotments': 9, 'rough': 10}
def sample(poly, dens, cap):
    n = min(cap, int(poly.area / dens)); minx, minz, maxx, maxz = poly.bounds; out = 0; tries = 0
    while out < n and tries < n * 6:
        tries += 1; p = Point(random.uniform(minx, maxx), random.uniform(minz, maxz))
        if poly.contains(p): treepts.extend([p.x, p.y]); out += 1
GREEN = {'park': 120, 'cemetery': 150, 'garden': 200, 'orchard': 80, 'recreation_ground': 400, 'grass': 0, 'meadow': 0, 'golf': 0, 'rough': 300, 'allotments': 250}
for r in pq.read_table('landuse.parquet').to_pylist():
    cl = r['class']
    if cl not in GREEN and r['subtype'] not in ('park', 'golf'): continue
    g = tr(wkb.loads(r['geometry'])).intersection(BPOLY).difference(BASEBOX)
    for part in (g.geoms if hasattr(g, 'geoms') else [g]):
        if part.geom_type != 'Polygon' or part.area < 200: continue
        rr = rings(part, 3.0)
        if rr: green.append(rr); gcls.append(GCLS.get(cl, GCLS.get(r['subtype'], 0)))
        dens = GREEN.get(cl, 0)
        if dens: sample(part, dens, 1500)
for r in pq.read_table('landcover.parquet').to_pylist():
    if r['subtype'] != 'forest': continue
    g = tr(wkb.loads(r['geometry'])).intersection(BPOLY).difference(BASEBOX)
    for part in (g.geoms if hasattr(g, 'geoms') else [g]):
        if part.geom_type == 'Polygon' and part.area > 500: sample(part, 260, 2500)
if len(treepts) > 16000:
    pairs = [treepts[i:i + 2] for i in range(0, len(treepts), 2)]; random.shuffle(pairs); treepts = [v for p in pairs[:8000] for v in p]
# Žilinská cesta pri bráne (x = -600)
zil = None
for r in pq.read_table('segments.parquet').to_pylist():
    if (r['names'] or {}).get('primary') == 'Žilinská cesta':
        g = tr(wkb.loads(r['geometry'])); hit = g.intersection(LineString([(-680, 0), (-680, 2000)]))
        if not hit.is_empty: zil = hit.centroid.y
# ---------- skutočná infraštruktúra (body a línie) a podniky
INFRA_PT = {'street_lamp': 1, 'bench': 2, 'bus_stop': 3, 'give_way': 4, 'stop': 5, 'traffic_signals': 6, 'waste_basket': 7, 'recycling': 8, 'post_box': 9, 'fountain': 10, 'fire_hydrant': 11,
            'power_pole': 12, 'power_tower': 13, 'artwork': 14, 'information': 15, 'vending_machine': 16, 'atm': 17, 'bollard': 18, 'charging_station': 19, 'drinking_water': 20, 'bicycle_parking': 21, 'transformer': 22}
INFRA_LN = {'minor_line': 1, 'power_line': 2, 'fence': 3, 'wall': 4, 'guard_rail': 5, 'handrail': 6}
ipts = []; ilines = []; inames = []; ini = {}
def nid(n):
    if n not in ini: ini[n] = len(inames); inames.append(n)
    return ini[n]
for r in pq.read_table('infra.parquet').to_pylist():
    g = tr(wkb.loads(r['geometry']))
    if not BPOLY.contains(g.centroid): continue
    cl = r['class']
    if cl in INFRA_PT:
        p = g.centroid if g.geom_type != 'Point' else g
        if cl not in ('power_pole', 'power_tower') and BASEBOX.contains(p): continue
        nm = (r['names'] or {}).get('primary') or '' if cl == 'bus_stop' else ''
        ipts += [INFRA_PT[cl], p.x * 2, p.y * 2, nid(nm)]
    elif cl in INFRA_LN and g.geom_type in ('LineString', 'MultiLineString'):
        for part in (g.geoms if hasattr(g, 'geoms') else [g]):
            pts = list(part.simplify(0.5).coords)
            ilines += [INFRA_LN[cl], len(pts)] + [v * 2 for p in pts for v in p]
CAT = {'restaurant': 1, 'casual_eatery': 1, 'bar': 2, 'cafe': 3, 'coffee_shop': 3, 'hotel': 4, 'pharmacy_and_drug_store': 5, 'food_and_beverage_store': 6, 'grocery_store': 6, 'supermarket': 6, 'bakery': 6,
       'fashion_and_apparel_store': 7, 'shopping': 7, 'electronics_store': 7, 'sporting_goods_store': 7, 'hardware_home_and_garden_store': 7, 'financial_service': 8, 'bank': 8, 'gas_station': 9,
       'personal_or_beauty_service': 10, 'wellness_service': 10}
places = []
for r in pq.read_table('places.parquet').to_pylist():
    nm = (r['names'] or {}).get('primary')
    if not nm or len(nm) > 28 or (r['confidence'] or 0) < 0.5: continue
    p = tr(wkb.loads(r['geometry']))
    if not BPOLY.contains(p) or BASEBOX.contains(p): continue
    places += [p.x * 2, p.y * 2, CAT.get(r['basic_category'], 0), nid(nm)]
print('infra pts', len(ipts) // 4, 'infra lines ints', len(ilines), 'places', len(places) // 4)
geo = {'lat0': proj.LAT0, 'lon0': proj.LON0, 'kx': proj.KX, 'ky': proj.KY, 'phi': proj.PHI, 'shift': SHIFT, 'zoff': -250}
lbl = {}
spawn = None
if gym is not None:
    gc = gym.centroid; best = None
    for ln in drive:
        dd = ln.distance(gc)
        if best is None or dd < best[0]: best = (dd, ln)
    p = best[1].interpolate(best[1].project(gc))
    vx, vz = gc.x - p.x, gc.y - p.y; L = math.hypot(vx, vz) or 1
    e = gym.exterior.distance(p); off = max(-6.5, min(6.0, e - 24.0))
    sx, sz = p.x + vx / L * off, p.y + vz / L * off
    print('facade dist from road', e, 'offset', off)
    # pohľad smerom na budovu: yaw podľa kamery (vpred = (-sin, -cos))
    spawn = [round(sx, 1), round(sz, 1), round(math.atan2(-vx, -vz), 3)]
    print('gym', gc.x, gc.y, 'road dist', best[0], 'spawn', spawn)
for nm, lon, lat in [('Kolonádový most', 17.8396, 48.5935), ('Centrum', 17.8335, 48.5915), ('Kúpeľný ostrov', 17.8455, 48.5905)]:
    lbl[nm] = [round(v) for v in G(lon, lat)]
out = {'nb': nb, 'b': i16(bl), 'bpp': bpp, 'r': i16(rd), 'names': names, 'water': water, 'green': green, 'gcls': gcls, 'trees': i16(treepts), 'border': [[round(x), round(z)] for x, z in border], 'zil': round(zil or 640), 'poi': lbl, 'spawn': spawn, 'gym': [round(gym.centroid.x), round(gym.centroid.y)] if gym is not None else None, 'ip': i16(ipts), 'il': i16(ilines), 'pl': i16(places), 'inames': inames, 'geo': geo}
js = 'const PDATA = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
open('../dev/src/098_pdata.js', 'w').write(js)
print('buildings', nb, 'roadsInts', len(rd), 'names', len(names), 'water', len(water), 'green', len(green), 'trees', len(treepts) // 2, 'zil', zil, 'border', out['border'], 'size KB', len(js) // 1024, lbl)
