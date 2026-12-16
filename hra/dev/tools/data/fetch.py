import pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.parquet as pq, sys, time
S3 = fs.S3FileSystem(anonymous=True, region='us-west-2')
R = 'overturemaps-us-west-2/release/2026-11-18.0/'
W, E, Sth, N = 17.765, 17.89, 48.55, 48.665
def get(path, cols, out):
    t = time.time()
    d = ds.dataset(R + path, filesystem=S3, format='parquet')
    f = (ds.field('bbox', 'xmin') < E) & (ds.field('bbox', 'xmax') > W) & (ds.field('bbox', 'ymin') < N) & (ds.field('bbox', 'ymax') > Sth)
    tb = d.to_table(columns=cols, filter=f)
    pq.write_table(tb, out)
    print(path, tb.num_rows, round(time.time() - t), 's', flush=True)
which = sys.argv[1]
if which == 'b': get('theme=buildings/type=building/', ['id', 'geometry', 'height', 'num_floors', 'class', 'subtype', 'names'], 'buildings.parquet')
if which == 'b2': get('theme=buildings/type=building/', ['id', 'geometry', 'height', 'num_floors', 'class', 'subtype', 'names', 'roof_shape', 'roof_color', 'facade_color', 'roof_material', 'facade_material', 'min_height', 'is_underground', 'roof_height'], 'buildings2.parquet')
if which == 'p': get('theme=places/type=place/', ['id', 'geometry', 'names', 'basic_category', 'taxonomy', 'confidence', 'addresses'], 'places.parquet')
if which == 'tw': get('theme=transportation/type=segment/', ['id', 'width_rules', 'subclass'], 'seg_width.parquet')
if which == 't': get('theme=transportation/type=segment/', ['id', 'geometry', 'class', 'subtype', 'subclass', 'names', 'road_flags'], 'segments.parquet')
if which == 'w': get('theme=base/type=water/', ['id', 'geometry', 'class', 'subtype', 'names'], 'water.parquet')
if which == 'i': get('theme=base/type=infrastructure/', ['id', 'geometry', 'class', 'subtype', 'names'], 'infra.parquet')
if which == 'c': get('theme=base/type=land_cover/', ['id', 'geometry', 'subtype'], 'landcover.parquet')
if which == 'l': get('theme=base/type=land_use/', ['id', 'geometry', 'class', 'subtype', 'names'], 'landuse.parquet')
if which == 'bp': get('theme=buildings/type=building_part/', ['id', 'geometry', 'building_id', 'height', 'num_floors', 'min_height', 'min_floor', 'roof_shape', 'roof_height', 'roof_direction', 'roof_orientation', 'roof_color', 'roof_material', 'facade_color', 'facade_material', 'names'], 'bparts.parquet')
if which == 'b3': get('theme=buildings/type=building/', ['id', 'roof_direction', 'roof_orientation', 'has_parts', 'level', 'min_floor', 'num_floors_underground'], 'buildings3.parquet')
