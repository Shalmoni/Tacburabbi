"""Prepare Pages assets; with a commit message, commit tracked changes and push main."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parent
docs = root / 'dist'
def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

if len(sys.argv) > 1 and git('branch', '--show-current') != 'main':
    raise SystemExit('Publish from main.')
index = docs / 'index.html'
html = re.sub(r'data-build="[^"]+"', 'data-build="pending"', index.read_text())
html = re.sub(r'(\.(?:css|js))\?v=[a-f0-9]+', r'\1', html)
digest = hashlib.sha256(html.encode())
for path in sorted(docs.rglob('*')):
    if path.is_file() and path.name not in {'index.html', 'build.json', 'source.zip'}:
        digest.update(path.relative_to(docs).as_posix().encode())
        digest.update(path.read_bytes())
build = digest.hexdigest()[:12]
html = re.sub(r'((?:src|href)="[^"]+\.(?:js|css))"', rf'\1?v={build}"', html)
index.write_text(html.replace('data-build="pending"', f'data-build="{build}"'))
(docs/'build.json').write_text(json.dumps({'build': build})+'\n')
with ZipFile(docs/'source.zip','w',ZIP_DEFLATED) as bundle:
    for path in [*root.glob('*.py'), root/'LICENSE',root/'README.md',root/'test-router.cjs',root/'test-estimates.cjs',root/'live/relay.mjs',root/'live/preview.mjs']:
        bundle.write(path,'tachbu-rabbi/'+path.relative_to(root).as_posix())
    for path in sorted(docs.rglob('*')):
        if path.is_file() and path.name not in {'source.zip','network.json','cities.json','timetable.json.gz','shapes.json.gz'}:
            bundle.write(path,'tachbu-rabbi/dist/'+path.relative_to(docs).as_posix())
print('Prepared build',build, flush=True)
if len(sys.argv)>1:
    git('add','-u')
    git('add','docs/build.json')
    git('diff','--cached','--check')
    if git('diff','--cached','--name-only'):
        print(git('commit','-m',sys.argv[1]))
    print(git('push','origin','main'))
