# Pozn.: cesty nižšie sú z pôvodného pracovného prostredia (scratchpad/dem, scratchpad/data); pri opätovnom použití ich uprav.
import math, re, sys, json
from PIL import Image
import numpy as np
sys.path.insert(0, '/tmp/claude-0/s/989124382380/scratchpad/data')
import proj
D = '/tmp/claude-0/s/989124382380/scratchpad/dem/'
Z = 13
tiles = {}
xs = range(4500, 4504); ys = range(2824, 2829)
mosaic = np.zeros((len(ys) * 256, len(xs) * 256), dtype=np.float32)
for i, ty in enumerate(ys):
    for j, tx in enumerate(xs):
        a = np.asarray(Image.open(D + f'{Z}_{tx}_{ty}.png').convert('RGB')).astype(np.float32)
        mosaic[i*256:(i+1)*256, j*256:(j+1)*256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
def lonlat_px(lon, lat):
    n = 2 ** Z
    X = (lon + 180) / 360 * n
    Y = (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n
    return (X - xs[0]) * 256, (Y - ys[0]) * 256
# inverzia herných súradníc -> lon/lat (export používa SHIFT 140 v z)
SHIFT = 140
def game_to_lonlat(x, z):
    z0 = z - SHIFT + 250; n = -z0
    E = x * math.cos(proj.PHI) + n * math.sin(proj.PHI)
    N = -x * math.sin(proj.PHI) + n * math.cos(proj.PHI)
    return proj.LON0 + E / proj.KX, proj.LAT0 + N / proj.KY
def sample(x, z):
    lon, lat = game_to_lonlat(x, z); px, py = lonlat_px(lon, lat)
    x0, y0 = int(math.floor(px)), int(math.floor(py)); fx, fy = px - x0, py - y0
    if x0 < 0 or y0 < 0 or x0 + 1 >= mosaic.shape[1] or y0 + 1 >= mosaic.shape[0]: return None
    m = mosaic
    return (m[y0, x0] * (1 - fx) * (1 - fy) + m[y0, x0 + 1] * fx * (1 - fy) + m[y0 + 1, x0] * (1 - fx) * fy + m[y0 + 1, x0 + 1] * fx * fy)
if __name__ == '__main__':
    # kontrola inverzie
    lon, lat = 17.83, 48.59; x, z = proj.to_game(lon, lat); z += SHIFT
    print('roundtrip', game_to_lonlat(x, z))
    src = open('/tmp/claude-0/s/989124382380/scratchpad/dev/src/098_border.js').read()
    B = [tuple(map(float, p)) for p in re.findall(r'\[(-?[\d.]+),(-?[\d.]+)\]', src)]
    bx = [p[0] for p in B]; bz = [p[1] for p in B]
    print('border x', min(bx), max(bx), 'z', min(bz), max(bz), len(B))
    # DEM coverage corners in game coords
    for (lon, lat) in [(4500/8192*360-180, 0)]: pass
    vals = [sample(x, z) for x in range(int(min(bx)), int(max(bx)), 200) for z in range(int(min(bz)), int(max(bz)), 200)]
    vals = [v for v in vals if v is not None]
    print('inside-box elev min/max/median', min(vals), max(vals), sorted(vals)[len(vals)//2])
