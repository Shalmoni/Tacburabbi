"""Compile official English names used by routes and destinations."""
import csv
import io
import json
import re
import zipfile
from pathlib import Path

def build_names(root, feed_path):
    with zipfile.ZipFile(feed_path) as feed:
        def rows(name):
            return csv.DictReader(io.TextIOWrapper(feed.open(name+'.txt'), encoding='utf-8-sig'))
        english = {r['trans_id']:r['translation'] for r in rows('translations') if r['lang']=='EN' and not re.search('[א-ת]',r['translation'])}
        names = {r['trip_headsign'] for r in rows('trips')}
        names.update(r['route_long_name'] for r in rows('routes'))
        names.update(r['agency_name'] for r in rows('agency'))
    keys = set()
    for name in names:
        keys.add(name)
        for part in re.split(r'[_/#<>\-]',name):
            keys.add(part.strip())
            keys.update(part.split())
    pairs = {key:english[key] for key in sorted(keys) if key in english}
    pairs.update({'אגד':'Egged','דן':'Dan','מטרופולין':'Metropoline','קווים':'Kavim','רכבת ישראל':'Israel Railways','אלקטרה אפיקים':'Electra Afikim','סופרבוס':'Superbus','ת. מרכזית':'Central Station','רציפים':'Platforms','הורדה':'Drop-off'})
    (root/'dist'/'feed-names.js').write_text('const feedNames = '+json.dumps(pairs,ensure_ascii=False,separators=(',',':'))+';\n')

if __name__=='__main__':
    import sys
    root=Path(__file__).resolve().parent
    build_names(root,Path(sys.argv[1]) if len(sys.argv)>1 else root/'data/israel.zip')
