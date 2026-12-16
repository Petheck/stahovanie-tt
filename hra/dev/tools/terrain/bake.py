# Pozn.: cesty nižšie sú z pôvodného pracovného prostredia (scratchpad/dem, scratchpad/data); pri opätovnom použití ich uprav.
# Výšková mapa terénu pre hru (herné súradnice, metre relatívne k úrovni mesta 161 m n. m.)
import sys, re, math, json, gzip, base64, struct
sys.path.insert(0, '/tmp/claude-0/s/989124382380/scratchpad/terrain'); sys.path.insert(0, '/tmp/claude-0/s/989124382380/scratchpad/data')
import numpy as np, pyarrow.parquet as pq, proj
from scipy import ndimage as nd
from shapely import wkb
from matplotlib.path import Path
from PIL import Image, ImageDraw
from dem import mosaic, xs as TX, ys as TY, Z, SHIFT
BASE = 161.0
def G(lon, lat): x, z = proj.to_game(lon, lat); return x, z + SHIFT
def g2ll(x, z):
    zg = z - SHIFT; n = -zg - 250
    E = x * math.cos(proj.PHI) + n * math.sin(proj.PHI); N = -x * math.sin(proj.PHI) + n * math.cos(proj.PHI)
    return proj.LON0 + E / proj.KX, proj.LAT0 + N / proj.KY
def demgrid(x0, z0, nx, nz, s):
    X, Zz = np.meshgrid(x0 + (np.arange(nx) + 0.5) * s, z0 + (np.arange(nz) + 0.5) * s)
    zg = Zz - SHIFT; n = -zg - 250
    E = X * math.cos(proj.PHI) + n * math.sin(proj.PHI); N = -X * math.sin(proj.PHI) + n * math.cos(proj.PHI)
    lon = proj.LON0 + E / proj.KX; lat = proj.LAT0 + N / proj.KY
    nt = 2 ** Z
    px = ((lon + 180) / 360 * nt - TX[0]) * 256 - 0.5
    lr = np.radians(lat)
    py = ((1 - np.log(np.tan(lr) + 1 / np.cos(lr)) / math.pi) / 2 * nt - TY[0]) * 256 - 0.5
    v = nd.map_coordinates(mosaic, [py, px], order=1, mode='nearest')
    return v, X, Zz
src = open('/tmp/claude-0/s/989124382380/scratchpad/dev/src/098_border.js').read()
BORDER = [tuple(map(float, p)) for p in re.findall(r'\[(-?[\d.]+),(-?[\d.]+)\]', src)]
bpath = Path(BORDER)
def raster(polys, x0, z0, nx, nz, s, dil=0):
    im = Image.new('L', (nx, nz), 0); d = ImageDraw.Draw(im)
    for c in polys:
        pts = [((x - x0) / s, (z - z0) / s) for x, z in c]
        if len(pts) >= 3: d.polygon(pts, fill=255)
    a = np.asarray(im) > 0
    if dil: a = nd.binary_dilation(a, iterations=dil)
    return a
# veľké vodné plochy (Váh, Sĺňava, kanály)
water = []
for r in pq.read_table('/tmp/claude-0/s/989124382380/scratchpad/data/water.parquet').to_pylist():
    if r['class'] in ('swimming_pool', 'pond', 'fountain', 'wastewater'): continue
    g = wkb.loads(r['geometry'])
    for part in (g.geoms if hasattr(g, 'geoms') else [g]):
        if part.geom_type != 'Polygon': continue
        c = [G(*p) for p in part.exterior.coords]
        A = abs(sum(c[i][0] * c[i - 1][1] - c[i - 1][0] * c[i][1] for i in range(len(c)))) / 2
        if A > 15000: water.append(c)
blds = []
for r in pq.read_table('/tmp/claude-0/s/989124382380/scratchpad/data/buildings.parquet', columns=['geometry']).to_pylist():
    g = wkb.loads(r['geometry'])
    for part in (g.geoms if hasattr(g, 'geoms') else [g]):
        if part.geom_type == 'Polygon': blds.append([G(*p) for p in part.exterior.coords])
print('water polys', len(water), 'buildings', len(blds))
def smoothstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def bake(x0, z0, x1, z1, s, fine):
    nx, nz = int((x1 - x0) / s), int((z1 - z0) / s)
    D, X, Zz = demgrid(x0, z0, nx, nz, s)
    D = nd.gaussian_filter(D, 12 / s)
    W = raster(water, x0, z0, nx, nz, s)
    inside = bpath.contains_points(np.c_[X.ravel(), Zz.ravel()]).reshape(nz, nx)
    dout = nd.distance_transform_edt(~inside) * s        # vzdialenosť od hranice (vonku)
    # kopce mimo hranice
    hills = np.maximum(0, D - BASE) * smoothstep(20, 260, dout)
    h = np.where(inside, 0.0, hills)
    if fine:
        # brehy: lokálna úroveň terasy (max v okolí ~100 m) – DEM, len pevnina
        Dl = np.where(W, np.nan, D)
        Dl2 = np.where(np.isnan(Dl), -1e9, Dl)
        L = nd.maximum_filter(Dl2, size=int(104 / s) | 1)
        L = np.where(L < 0, BASE, L)
        L = nd.gaussian_filter(L, 40 / s)
        bank = np.clip(D - L, -10, 0)
        dw = nd.distance_transform_edt(~W) * s
        f = 1 - smoothstep(70, 190, dw)
        hb = bank * f
        # budovy vo vnútri: rovina (0), plynulý prechod
        Bm = raster(blds, x0, z0, nx, nz, s, dil=1) & inside
        hb = np.where(Bm, 0, hb)
        for _ in range(4): hb = np.where(Bm, 0, nd.gaussian_filter(hb, 1.0))
        hb = np.where(W, 0, hb)
        # hladina každej vodnej plochy: dolný okraj brehu
        lab, n = nd.label(W)
        ring = nd.binary_dilation(W, iterations=3) & ~W
        lvl = np.zeros(n + 1)
        labr = nd.grey_dilation(lab, size=7)
        for k in range(1, n + 1):
            rk = ring & (labr == k)
            vals = hb[rk]
            lvl[k] = (np.percentile(vals, 12) - 0.6) if vals.size > 20 else 0
        lvl = np.clip(lvl, -9.5, -0.3)
        hw = lvl[lab]
        h = np.where(W, hw - 1.2, h + hb)       # dno pod hladinou
        # plynulý breh: výška pri vode podľa znamienkovej vzdialenosti od presného obrysu vody (raster 2 m)
        R4 = 4
        Wf = raster(water, x0, z0, nx * R4, nz * R4, s / R4)
        dl = nd.distance_transform_edt(~Wf) * (s / R4); dw = nd.distance_transform_edt(Wf) * (s / R4)
        sd = (dl - dw)[R4 // 2::R4, R4 // 2::R4][:nz, :nx]          # >0 pevnina, <0 voda (m)
        lvl_near = nd.grey_erosion(np.where(W, hw, 0.0), size=11)   # hladina najbližšej vody
        near = (lvl_near < -0.05) & (np.abs(sd) < 60)
        shore = lvl_near + 0.16 * sd
        hs = nd.gaussian_filter(h, 0.8)
        hland = np.maximum(hs, np.minimum(shore, -0.05))
        hwat = np.maximum(lvl_near - 1.6, np.minimum(shore, lvl_near - 0.05))
        h = np.where(near, np.where(sd < 0, hwat, hland), h)
        h = np.where(Bm, 0, h)
        levels = {int(k): float(lvl[k]) for k in range(1, n + 1)}
        return h, nx, nz, levels, lab
    return h, nx, nz, None, None
FINE = (-7400, -1700, 900, 2300, 8)
COARSE = (-9600, -3600, 3200, 4160, 32)
hf, fnx, fnz, levels, lab = bake(*FINE, True)
hc, cnx, cnz, _, _ = bake(*COARSE, False)
print('fine', fnx, fnz, 'min/max', hf.min(), hf.max(), 'coarse', cnx, cnz, hc.max())
print('water levels', sorted(set(round(v, 1) for v in levels.values()))[:20])
np.save('/tmp/claude-0/s/989124382380/scratchpad/terrain/hf.npy', hf); np.save('/tmp/claude-0/s/989124382380/scratchpad/terrain/hc.npy', hc)
def enc(a): v = np.clip(np.round(a * 10), -32768, 32767).astype('<i2'); return base64.b64encode(gzip.compress(v.tobytes(), 9)).decode()
# vodné polygóny: hladina podľa najbližšej bunky (pre hru – zoznam [cx, cz, level])
wl = []
for c in water:
    xsC = [p[0] for p in c]; zsC = [p[1] for p in c]
    # bod vo vnútri: ťažisko alebo prvý vrchol posunutý
    pts = np.array(c)
    best = None
    for (x, z) in pts[::max(1, len(pts) // 40)]:
        i, j = int((z - FINE[1]) / FINE[4]), int((x - FINE[0]) / FINE[4])
        if 0 <= i < fnz and 0 <= j < fnx:
            for di in range(-3, 4):
                for dj in range(-3, 4):
                    ii, jj = i + di, j + dj
                    if 0 <= ii < fnz and 0 <= jj < fnx and lab[ii, jj] > 0: best = levels[int(lab[ii, jj])]; break
                if best is not None: break
        if best is not None: break
    wl.append(round(best if best is not None else 0.0, 2))
out = '// výšky terénu (dm) – jemná mriežka brehov/hrádzí a hrubá mriežka kopcov (z DEM, Terrarium/AWS open data)\nconst TDATA = ' + json.dumps({
    'fine': [FINE[0], FINE[1], fnx, fnz, FINE[4], enc(hf)], 'coarse': [COARSE[0], COARSE[1], cnx, cnz, COARSE[4], enc(hc)],
    'water': [[round(sum(p[0] for p in c) / len(c), 1), round(sum(p[1] for p in c) / len(c), 1), round(min(p[0] for p in c), 1), round(min(p[1] for p in c), 1), round(max(p[0] for p in c), 1), round(max(p[1] for p in c), 1), lv] for c, lv in zip(water, wl)]}) + ';\n'
open('/tmp/claude-0/s/989124382380/scratchpad/dev/src/098_tdata.js', 'w').write(out)
print('tdata bytes', len(out), 'water', wl)
