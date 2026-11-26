"""Build lightweight station and line indexes for immediate map exploration."""
from pathlib import Path
import csv, io, json, zipfile
root = Path(__file__).resolve().parent
with zipfile.ZipFile(root/'data/israel.zip') as feed:
    def rows(table):
        return csv.DictReader(io.TextIOWrapper(feed.open(table+'.txt'), encoding='utf-8-sig'))
    english = {r['trans_id']: r['translation'] for r in rows('translations') if r['lang']=='EN'}
    agencies = {r['agency_id']: r['agency_name'] for r in rows('agency')}
    stops = [[r['stop_id'], r['stop_name'], english.get(r['stop_name'], ''), r['stop_code'], float(r['stop_lat']), float(r['stop_lon'])] for r in rows('stops')]
    lines = [[r['route_id'],r['route_short_name'],r['route_long_name'].split('#')[0],agencies.get(r['agency_id'],''),r['route_type']] for r in rows('routes')]
(root/'dist/network.json').write_text(json.dumps(dict(stops=stops,lines=lines),ensure_ascii=False,separators=(',',':')))

# Keep shape geometry separate so station search can load first.
import gzip, math
with zipfile.ZipFile(root/'data/israel.zip') as feed:
    shape_ids = {}
    for row in rows('trips'):
        shape_ids.setdefault(row['route_id'], set()).add(row['shape_id'])
    shapes = {}
    for row in rows('shapes'):
        path = shapes.setdefault(row['shape_id'], [])
        point = [round(float(row['shape_pt_lat']),5), round(float(row['shape_pt_lon']),5)]
        if not path or math.dist(path[-1],point) > .00024:
            path.append(point)
with gzip.open(root/'dist/shapes.json.gz','wt',encoding='utf8') as out:
    json.dump({'routes':{key: sorted(ids) for key,ids in shape_ids.items()},'paths':shapes},out,separators=(',',':'))
