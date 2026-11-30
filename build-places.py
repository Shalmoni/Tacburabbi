"""Build additional place suggestions from the GeoNames IL.zip country extract."""
import json
import sys
import zipfile
from pathlib import Path

places = []
with zipfile.ZipFile(sys.argv[1]) as source:
    for row in source.read('IL.txt').decode().splitlines():
        ident, name, ascii_name, aliases, lat, lon, feature, code, *_ = row.split('\t')
        if feature != 'P' or code in {'PPLH', 'PPLQ', 'PPLW'}:
            continue
        places.append(dict(id='place:'+ident, name=name, aliases=list(dict.fromkeys(filter(None,[name, ascii_name, *aliases.split(',')]))),
                           lat=float(lat), lon=float(lon), kind='Neighborhood' if code == 'PPLX' else 'Locality'))
# Nahal Dolev in Ramat Beit Shemesh Alef, distinct from the broader Ramat Bet Shemesh entry.
places.append(dict(id='place:rbs-alef', name='Ramat Beit Shemesh Alef', kind='Neighborhood',
                   aliases=['Ramat Beit Shemesh Alef','Ramat Bet Shemesh A','Ramat Beit Shemesh Aleph','RBS A','RBS Alef','רמת בית שמש א','רמה א'],
                   lat=31.71483, lon=34.99943))
(Path(__file__).parent/'dist/places.json').write_text(json.dumps(places, ensure_ascii=False, separators=(',',':')))
print(len(places), 'place records')
