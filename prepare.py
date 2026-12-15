"""Download and compile the official Israel GTFS into a browser timetable."""
import csv,io,json,gzip,zipfile,urllib.request,datetime,pathlib
root=pathlib.Path(__file__).parent
(root/'dist').mkdir(exist_ok=True)
p=root/'data/israel.zip'
p.parent.mkdir(exist_ok=True)
if not p.exists(): urllib.request.urlretrieve('https://gtfs.mot.gov.il/gtfsfiles/israel-public-transportation.zip',p)
z=zipfile.ZipFile(p)
def rows(n): return csv.DictReader(io.TextIOWrapper(z.open(n),encoding='utf-8-sig'))
stops={r['stop_id']:[r['stop_name'],float(r['stop_lat']),float(r['stop_lon']),r['stop_code'],r['stop_desc']] for r in rows('stops.txt')}
routes={r['route_id']:[r['route_short_name'],r['route_long_name'],r['route_type']] for r in rows('routes.txt')}
cal={r['service_id']:[r['start_date'],r['end_date'],[int(r[d]) for d in ['monday','tuesday','wednesday','thursday','friday','saturday','sunday']]] for r in rows('calendar.txt')}
trips={r['trip_id']:[r['route_id'],r['service_id'],r['trip_headsign']] for r in rows('trips.txt')}
patterns={}; current=None; seq=[]; times=[]; permissions=[]; distances=[]
def flush():
 if current not in trips or len(seq)<2:return
 route,service,head=trips[current];key=(route,tuple(seq),tuple(map(tuple,permissions)),tuple(distances))
 if key not in patterns:patterns[key]={'r':route,'s':seq[:],'p':permissions[:],'d':distances[:],'h':head,'t':[]}
 patterns[key]['t'].append([service,times[:]])
def seconds(s):
 h,m,v=map(int,s.split(':'));return h*3600+m*60+v
for r in rows('stop_times.txt'):
 if current!=r['trip_id']:
  flush();current=r['trip_id'];seq=[];times=[];permissions=[]; distances=[]
 distances.append(int(float(r.get('shape_dist_traveled') or 0)))
 seq.append(r['stop_id']);times.extend([seconds(r['arrival_time']),seconds(r['departure_time'])]);permissions.append([r.get('pickup_type','0')!='1',r.get('drop_off_type','0')!='1'])
flush()
data={'stops':stops,'routes':routes,'calendar':cal,'patterns':list(patterns.values()),'built':datetime.datetime.now(datetime.timezone.utc).isoformat(),'source':'https://gtfs.mot.gov.il/gtfsfiles/israel-public-transportation.zip'}
with gzip.open(root/'dist/timetable.json.gz','wt',encoding='utf8',compresslevel=6) as f:json.dump(data,f,separators=(',',':'),ensure_ascii=False)
print(len(stops),'stops',len(patterns),'patterns',len(trips),'trips',flush=True)
exec(compile((root/'build-index.py').read_text(),str(root/'build-index.py'),'exec'))
exec(compile((root/'build-cities.py').read_text(),str(root/'build-cities.py'),'exec'))

import runpy
runpy.run_path(str(root/'build-names.py'))['build_names'](root,p)
