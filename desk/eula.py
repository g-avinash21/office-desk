# EULA.txt is the only text to edit. This makes EULA.rtf (for Desk.msi) and ../eula.html (for the website) from it:  python3 eula.py   (--check: only looks whether they are up to date)
import html, os, re, sys
h = os.path.dirname(os.path.abspath(__file__)); L = open(os.path.join(h, 'EULA.txt'), encoding='utf-8').read().strip().split('\n')
esc = lambda s: ''.join(c if ord(c) < 128 else '\\u%d?' % ord(c) for c in re.sub(r'([\\{}])', r'\\\1', s))
P = [('h1' if i == 0 else 'h2' if re.match(r'\d+\. ', x) else 'p', x) for i, x in enumerate(L) if x.strip()]
rtf = '{\\rtf1\\ansi\\ansicpg1252\\deff0{\\fonttbl{\\f0\\fswiss Segoe UI;}}\\viewkind4\\uc1\\f0\n' + ''.join({'h1': '\\pard\\sa120\\b\\fs22 %s\\b0\\par\n', 'h2': '\\pard\\sb120\\sa40\\b\\fs18 %s\\b0\\par\n', 'p': '\\pard\\sa80\\fs18 %s\\par\n'}[k] % esc(x) for k, x in P) + '}\n'
link = lambda s: re.sub(r'(https://[^\s<]*[^\s<.])', r'<a href="\1">\1</a>', html.escape(s, False)).replace('g.avinash@outlook.com', '<a href="mailto:g.avinash@outlook.com">g.avinash@outlook.com</a>')
css = re.search(r'<style>.*?</style>', open(os.path.join(h, '..', 'privacy.html'), encoding='utf-8').read(), re.S).group(0)
web = '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Desk: licence terms</title>\n' + css + '</head><body><main>\n' + '\n'.join('<%s>%s</%s>' % (k, link(x), k) for k, x in P) + '\n</main></body></html>\n'
bad = 0
for f, t in ((os.path.join(h, 'EULA.rtf'), rtf), (os.path.join(h, '..', 'eula.html'), web)):
    if '--check' in sys.argv: bad |= not os.path.exists(f) or open(f, encoding='utf-8', newline='').read() != t
    else: open(f, 'w', encoding='utf-8', newline='').write(t)
sys.exit('EULA.txt was changed: run python3 eula.py' if bad else 0)
