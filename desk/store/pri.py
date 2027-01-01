# Helps to make resources.pri, the index by which Windows finds the clean icons (without it the taskbar puts the icon on a coloured square)
# python store/pri.py config <file>: everything in one index; python store/pri.py check <dump>: the clean icons are in it
import re, sys
b = open(sys.argv[2], 'rb').read(); s = b.decode('utf-16' if b[:2] in (b'\xff\xfe', b'\xfe\xff') else 'utf-8-sig')
if sys.argv[1] == 'config': open(sys.argv[2], 'w', encoding='utf-8').write(re.sub(r'encoding="[^"]*"', 'encoding="utf-8"', re.sub(r'(?is)<packaging>.*?</packaging>', '', s), count=1))
else:
    s = s.lower(); miss = [f'{k}{e}' for k in (16, 24, 32, 48, 256) for e in ('_altform-unplated', '_altform-lightunplated') if f'square44.targetsize-{k}{e}.png' not in s]
    if miss: sys.exit('FAILED: not in the index: ' + ', '.join(miss))
    print('ok   the clean taskbar icons are in the index')
