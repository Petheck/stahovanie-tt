# Pozn.: cesty nižšie sú z pôvodného pracovného prostredia (scratchpad/dem, scratchpad/data); pri opätovnom použití ich uprav.
import sys, re
sys.path.insert(0, '/tmp/claude-0/s/989124382380/scratchpad/terrain'); sys.path.insert(0, '/tmp/claude-0/s/989124382380/scratchpad/data')
import numpy as np, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
import pyarrow.parquet as pq, proj
from shapely import wkb
from dem import sample, SHIFT
X0, X1, Z0, Z1 = float(sys.argv[1]), float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]); out = sys.argv[5]
S = 8
xs = np.arange(X0, X1, S); zs = np.arange(Z0, Z1, S)
H = np.array([[sample(x, z) for x in xs] for z in zs])
fig, ax = plt.subplots(figsize=(16, 16 * (Z1 - Z0) / (X1 - X0) + 1), dpi=100)
im = ax.imshow(H, extent=[X0, X1, Z1, Z0], cmap='nipy_spectral', vmin=150, vmax=172, alpha=0.55)
cs = ax.contour(xs, zs, H, levels=np.arange(150, 175, 1), colors='k', linewidths=0.3)
def G(lon, lat): x, z = proj.to_game(lon, lat); return x, z + SHIFT
def poly(g, **kw):
    for part in (g.geoms if hasattr(g, 'geoms') else [g]):
        if part.geom_type == 'Polygon': c = [G(*p) for p in part.exterior.coords]; ax.fill([p[0] for p in c], [p[1] for p in c], **kw)
for f, kw in [('water.parquet', dict(color='#3060ff', alpha=0.6)), ('buildings.parquet', dict(color='#444', alpha=0.9))]:
    for r in pq.read_table('/tmp/claude-0/s/989124382380/scratchpad/data/' + f, columns=['geometry']).to_pylist():
        g = wkb.loads(r['geometry'])
        b = g.bounds; x, z = G(b[0], b[1])
        if X0 - 600 < x < X1 + 600 and Z0 - 600 < z < Z1 + 600: poly(g, **kw)
for r in pq.read_table('/tmp/claude-0/s/989124382380/scratchpad/data/segments.parquet').to_pylist():
    g = wkb.loads(r['geometry']); c = [G(*p) for p in g.coords]
    if not any(X0 < p[0] < X1 and Z0 < p[1] < Z1 for p in c): continue
    cl = r['class']; col = 'r' if cl in ('primary', 'secondary', 'tertiary') else 'orange' if cl in ('residential', 'service', 'living_street', 'unclassified') else 'g'
    ax.plot([p[0] for p in c], [p[1] for p in c], '-', color=col, lw=1.6 if col == 'r' else 0.8)
src = open('/tmp/claude-0/s/989124382380/scratchpad/dev/src/098_border.js').read()
B = [tuple(map(float, p)) for p in re.findall(r'\[(-?[\d.]+),(-?[\d.]+)\]', src)]
ax.plot([p[0] for p in B] + [B[0][0]], [p[1] for p in B] + [B[0][1]], 'm-', lw=2)
ax.set_xlim(X0, X1); ax.set_ylim(Z1, Z0); ax.set_aspect('equal')
plt.savefig(out, bbox_inches='tight')
