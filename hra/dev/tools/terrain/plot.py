# Pozn.: cesty nižšie sú z pôvodného pracovného prostredia (scratchpad/dem, scratchpad/data); pri opätovnom použití ich uprav.
import sys, re, math
sys.path.insert(0, '/tmp/claude-0/s/989124382380/scratchpad/terrain'); sys.path.insert(0, '/tmp/claude-0/s/989124382380/scratchpad/data')
from dem import sample, SHIFT
import proj, numpy as np, pyarrow.parquet as pq
from shapely import wkb
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
X0, X1, Z0, Z1 = -9500, 3000, -3500, 4000
S = 40
xs = np.arange(X0, X1, S); zs = np.arange(Z0, Z1, S)
H = np.full((len(zs), len(xs)), np.nan)
for i, z in enumerate(zs):
    for j, x in enumerate(xs):
        v = sample(x, z); H[i, j] = v if v is not None else np.nan
np.save('/tmp/claude-0/s/989124382380/scratchpad/terrain/H40.npy', H)
fig, ax = plt.subplots(figsize=(16, 10), dpi=110)
im = ax.imshow(H, extent=[X0, X1, Z1, Z0], cmap='terrain', vmin=145, vmax=320)
plt.colorbar(im)
src = open('/tmp/claude-0/s/989124382380/scratchpad/dev/src/098_border.js').read()
B = [tuple(map(float, p)) for p in re.findall(r'\[(-?[\d.]+),(-?[\d.]+)\]', src)]
ax.plot([p[0] for p in B] + [B[0][0]], [p[1] for p in B] + [B[0][1]], 'r-', lw=1.5)
def G(lon, lat): x, z = proj.to_game(lon, lat); return x, z + SHIFT
for r in pq.read_table('/tmp/claude-0/s/989124382380/scratchpad/data/water.parquet').to_pylist():
    g = wkb.loads(r['geometry'])
    for part in (g.geoms if hasattr(g, 'geoms') else [g]):
        if part.geom_type == 'Polygon':
            c = [G(*p) for p in part.exterior.coords]; ax.plot([p[0] for p in c], [p[1] for p in c], 'b-', lw=0.6)
for r in pq.read_table('/tmp/claude-0/s/989124382380/scratchpad/data/infra.parquet').to_pylist():
    if r['class'] != 'bridge': continue
    g = wkb.loads(r['geometry'])
    if g.geom_type == 'Polygon':
        c = [G(*p) for p in g.exterior.coords]; ax.fill([p[0] for p in c], [p[1] for p in c], 'k')
nm = {}
for r in pq.read_table('/tmp/claude-0/s/989124382380/scratchpad/data/segments.parquet').to_pylist():
    n = (r['names'] or {}).get('primary') or ''
    if 'Krajinsk' in n or r['class'] in ('primary', 'secondary', 'motorway'):
        g = wkb.loads(r['geometry']); c = [G(*p) for p in g.coords]
        fl = str(r['road_flags'] or '')
        ax.plot([p[0] for p in c], [p[1] for p in c], 'm-' if 'is_bridge' in fl else 'y-', lw=2 if 'is_bridge' in fl else 0.7)
        if 'is_bridge' in fl and n: nm[n] = c[0]
for n, p in nm.items(): ax.annotate(n, p, fontsize=7, color='m')
ax.set_xlim(X0, X1); ax.set_ylim(Z1, Z0); ax.set_aspect('equal')
plt.savefig('/tmp/claude-0/s/989124382380/scratchpad/terrain/overview.png', bbox_inches='tight')
print('ok', np.nanmin(H), np.nanmax(H))
