"""Index named GTFS localities and their central boarding/alighting stops."""
import csv, io, json, math, re, statistics, zipfile
from collections import defaultdict
from pathlib import Path

root = Path(__file__).resolve().parent
# Common English spellings supplement the Ministry's translations.
aliases = {
    'ירושלים': ['Jerusalem', 'Yerushalayim'],
    'תל אביב יפו': ['Tel Aviv', 'Tel Aviv-Yafo', 'Tel Aviv Jaffa'],
    'חיפה': ['Haifa'], 'באר שבע': ['Beersheba', "Be'er Sheva", 'Beer Sheva'],
    'פתח תקווה': ['Petah Tikva'], 'ראשון לציון': ['Rishon LeZion'],
    'אשדוד': ['Ashdod'], 'נתניה': ['Netanya'], 'אילת': ['Eilat'],
    'טבריה': ['Tiberias'], 'צפת': ['Safed', 'Tzfat'], 'יבנה': ['Yavne'],
    'אשקלון': ['Ashkelon'], 'רמת גן': ['Ramat Gan'], 'בית שמש': ['Beit Shemesh'],
    'בני ברק': ['Bnei Brak'], 'נצרת': ['Nazareth'], 'עכו': ['Acre', 'Akko'],
}
groups = defaultdict(list)
with zipfile.ZipFile(root/'data/israel.zip') as feed:
    def rows(name):
        return csv.DictReader(io.TextIOWrapper(feed.open(name+'.txt'), encoding='utf-8-sig'))
    english = {r['trans_id']:r['translation'] for r in rows('translations') if r['lang']=='EN'}
    for r in rows('stops'):
        match = re.search(r'עיר:\s*(.+?)\s*(?:רציף:|קומה:|$)',r['stop_desc'])
        if match:
            groups[match[1].strip()].append((r['stop_id'],float(r['stop_lat']),float(r['stop_lon'])))
cities = []
for name, stops in groups.items():
    lat = statistics.median(s[1] for s in stops)
    lon = statistics.median(s[2] for s in stops)
    if name=='ירושלים': lat,lon=31.7817,35.2183  # Jaffa Road / King George
    def distance(s):
        return math.hypot(s[1]-lat,(s[2]-lon)*math.cos(math.radians(lat)))*111320
    ordered=sorted(stops,key=distance)
    # Select a compact cluster around an actual stop even in irregular localities.
    lat,lon=ordered[0][1:]
    nearby=[s[0] for s in sorted(stops,key=distance)[:20] if distance(s)<=650]
    names=list(dict.fromkeys(aliases.get(name,[])+[english.get(name,''),name]))
    cities.append(dict(id='city:'+name,name=next(n for n in names if n),aliases=[n for n in names if n],lat=lat,lon=lon,stops=nearby))
(root/'dist/cities.json').write_text(json.dumps(cities,ensure_ascii=False,separators=(',',':')))
print('Indexed',len(cities),'localities')
