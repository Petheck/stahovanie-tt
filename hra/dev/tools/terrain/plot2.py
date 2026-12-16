# Pozn.: cesty nižšie sú z pôvodného pracovného prostredia (scratchpad/dem, scratchpad/data); pri opätovnom použití ich uprav.
import sys, re
sys.path.insert(0, '/tmp/claude-0/s/989124382380/scratchpad/terrain'); sys.path.insert(0, '/tmp/claude-0/s/989124382380/scratchpad/data')
import numpy as np, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
import pyarrow.parquet as pq, proj
from shapely import wkb
from dem import SHIFT
H = np.load('/tmp/claude-0/s/989124382380/scratchpad/terrain/H40.npy')
X0, X1, Z0, Z1, S = -9500, 3000, -3500, 4000, 40
fig, ax = plt.subplots(figsize=(18, 7), dpi=110)
im = ax.imshow(H, extent=[X0, X1, Z1, Z0], cmap='nipy_spectral', vmin=150, vmax=172)
plt.colorbar(im)
src = open('/tmp/claude-0/s/989124382380/scratchpad/dev/src/098_border.js').read()
B = [tuple(map(float, p)) for p in re.findall(r'\[(-?[\d.]+),(-?[\d.]+)\]', src)]
ax.plot([p[0] for p in B] + [B[0][0]], [p[1] for p in B] + [B[0][1]], 'w-', lw=1.5)
def G(lon, lat): x, z = proj.to_game(lon, lat); return x, z + SHIFT
for r in pq.read_table('/tmp/claude-0/s/989124382380/scratchpad/data/water.parquet').to_pylist():
    g = wkb.loads(r['geometry'])
    for part in (g.geoms if hasattr(g, 'geoms') else [g]):
        if part.geom_type == 'Polygon':
            c = [G(*p) for p in part.exterior.coords]; ax.plot([p[0] for p in c], [p[1] for p in c], 'k-', lw=0.6)
ax.set_xlim(-7500, 1200); ax.set_ylim(2600, 400); ax.set_aspect('equal')
plt.savefig('/tmp/claude-0/s/989124382380/scratchpad/terrain/river.png', bbox_inches='tight')
# profily naprieč riekou
for x in (-5500, -4000, -3000, -1500, 0):
    j = int((x - X0) / S); col = H[:, j]
    print(x, ' '.join(f'{Z0 + i * S}:{col[i]:.1f}' for i in range(int((900 - Z0) / S), int((2400 - Z0) / S), 2)))
