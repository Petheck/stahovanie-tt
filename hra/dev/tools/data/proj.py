import math
LAT0, LON0 = 48.626145, 17.828295   # stred dráhy (game x=0, z=-250)
# metre na stupeň pre zemepisnú šírku LAT0 (elipsoid WGS-84)
_p = math.radians(LAT0)
KY = 111132.954 - 559.822 * math.cos(2 * _p) + 1.175 * math.cos(4 * _p)
KX = 111412.84 * math.cos(_p) - 93.5 * math.cos(3 * _p) + 0.118 * math.cos(5 * _p)
H = math.degrees(math.atan2((17.83057 - 17.82602) * KX, (48.63225 - 48.62004) * KY))
PHI = math.radians(-(90 - H))
def to_game(lon, lat):
    E = (lon - LON0) * KX; N = (lat - LAT0) * KY
    x = E * math.cos(PHI) - N * math.sin(PHI)
    n = E * math.sin(PHI) + N * math.cos(PHI)
    return x, -n - 250
