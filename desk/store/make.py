# Lays out the Store package in store/out: python store/make.py (after Desk.exe is built)
import json, os, shutil
h = os.path.dirname(os.path.abspath(__file__)); o = os.path.join(h, 'out'); shutil.rmtree(o, ignore_errors=True); os.makedirs(o)
v = json.load(open(os.path.join(h, 'identity.json'), encoding='utf-8')); v['version'] = open(os.path.join(h, '..', 'VERSION')).read().strip()
s = open(os.path.join(h, 'AppxManifest.xml'), encoding='utf-8').read()
for k, x in v.items(): s = s.replace('{' + k + '}', x.replace('&', '&amp;'))
open(os.path.join(o, 'AppxManifest.xml'), 'w', encoding='utf-8').write(s)
shutil.copytree(os.path.join(h, 'img'), os.path.join(o, 'img')); shutil.copy(os.path.join(h, '..', 'Desk.exe'), o)
