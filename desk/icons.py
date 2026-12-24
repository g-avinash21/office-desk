# Draws the icons of Desk and the four desks: python icons.py  (needs Pillow and cairosvg)
# Every straight edge sits on a whole pixel at each size Windows asks for, so nothing is blurred on the taskbar:
# 16-32 for title bars and the tray, 24 / 30 / 36 / 48 for the taskbar at 100 / 125 / 150 / 200 %, and the larger ones for Alt+Tab, the Desktop and the Store.
import io, os, struct
from PIL import Image, ImageDraw
import cairosvg
H = os.path.dirname(os.path.abspath(__file__)); K = 8  # curves are drawn 8 times larger and averaged
SIZES = [16, 20, 24, 28, 30, 32, 36, 40, 44, 48, 60, 64, 72, 80, 96, 128, 256]
NINE = open(os.path.join(H, 'web', 'gstr-9-desk.svg'), encoding='utf-8').read().split('<path d="')[1].split('"')[0]
R = lambda x: int(x + 0.5)

def grid(s):  # 48 is drawn as 24 twice as large, 72 as 36: halved by Windows, it is still sharp
    m = 1
    while s >= 48 and s % 2 == 0: s //= 2; m *= 2
    return s, m

class Pen:
    def __init__(p, s): p.n, p.m = grid(s); p.s = s; p.im = Image.new('RGBA', (s * K, s * K), (0, 0, 0, 0)); p.d = ImageDraw.Draw(p.im); p.u = p.m * K
    def box(p, x, y, x2, y2, c, r=0): u = p.u; p.d.rounded_rectangle((x * u, y * u, x2 * u - 1, y2 * u - 1), r * u, fill=c)
    def tile(p, c, edge=None):
        r = p.n * 0.2
        if edge: p.box(0, 0, p.n, p.n, edge, r); w = max(1, p.n // 32) / p.m if p.m > 1 else 1; p.box(w, w, p.n - w, p.n - w, c, r - w)
        else: p.box(0, 0, p.n, p.n, c, r)
    def poly(p, pts, c): x2 = max(x for x, _ in pts); y2 = max(y for _, y in pts); p.d.polygon([(x * p.u - (x == x2), y * p.u - (y == y2)) for x, y in pts], fill=c)
    def done(p): return p.im.resize((p.s, p.s), Image.BOX)

def desk(s):  # four files, one on the other
    p = Pen(s); n = p.n; p.tile('#FFFFFF', '#C5CBD1'); g = max(1, R(n * 0.045)); a = max(2, R(n * 0.13)); h = (n - 2 * max(2, R(n * 0.1)) - 3 * g) // 4; t = (n - 4 * h - 3 * g) // 2
    i = max(1, R(n * 0.06)); w = n - 2 * a - i; k = max(1, R(n * 0.045)); q = max(1, R(n * 0.09))
    for j, c in enumerate(('#F7C81E', '#8A1230', '#3525CD', '#17120C')):
        x = a + (i if j % 2 else 0); y = t + j * (h + g); p.box(x, y, x + w, y + h, c, n * 0.03 if n > 28 else 0); p.box(x + q, y, x + q + k, y + h, '#FFFFFF')
    return p.done()

def office(s):  # the two halves of a balance over a line
    p = Pen(s); n = p.n; p.tile('#F7C81E'); u = p.u; r = R(n * 0.29); g = max(1, R(n * 0.045)); g += (n - g) % 2; c = (n - g) // 2; top = R(n * 0.15); b = max(1, R(n * 0.055))
    for x, side, col in ((c, 'l', '#17120C'), (c + g, 'r', '#7A6414')):
        a = ((x - r) * u, top * u, (x + r) * u - 1, (top + 2 * r) * u - 1); p.d.pieslice(a, *((90, 270) if side == 'l' else (270, 450)), fill=col)
    y = top + 2 * r + max(1, R(n * 0.07)); p.box(c - r, y, c + g + r, y + b, '#17120C'); return p.done()

def itc(s):  # credit and its reversal: on a white tile, or the dark red is lost on a dark taskbar
    p = Pen(s); n = p.n; p.tile('#FFFFFF', '#C5CBD1'); a = max(2, R(n * 0.15)); z = n - a; m = R(n * 0.47)
    p.poly([(a, a), (z, a), (z, z)], '#8A0A2A'); p.poly([(a, m + 1), (m, m + 1), (m, m + 1 + m - a)] if m + 1 + m - a <= z else [(a, z - (m - a)), (m, z - (m - a)), (m, z)], '#D2566C'); return p.done()

def nine(s):
    p = Pen(s); p.tile('#3525CD'); n = p.s * K; k = 1.2 if p.n <= 32 else 1.1  # the 9 of the present icon, larger
    x = cairosvg.svg2png(bytestring=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g transform="translate(32 32) scale({k}) translate(-32 -32)"><path d="{NINE}" fill="#fff"/></g></svg>'.encode(), output_width=n, output_height=n)
    p.im.alpha_composite(Image.open(io.BytesIO(x)).convert('RGBA')); return p.done()

def fin(s):  # bars going up over a line; a grey edge, so that the black tile is seen on a dark taskbar
    p = Pen(s); n = p.n; p.tile('#111111', '#6B7280'); w = max(2, R(n * 0.15)); g = max(1, R(n * 0.075)); x = (n - 3 * w - 2 * g) // 2; b = max(1, R(n * 0.05)); f = max(1, R(n * 0.05)); y = (n - R(n * 0.5) - f - b) // 2 + R(n * 0.5)
    for j, v in enumerate((0.2, 0.35, 0.5)): p.box(x + j * (w + g), y - R(n * v), x + j * (w + g) + w, y, '#FFFFFF')
    p.box(x, y + f, x + 3 * w + 2 * g, y + f + b, '#FFFFFF'); return p.done()

def ico(ims):
    out = []
    for im in ims:
        s = im.width
        if s >= 64: f = io.BytesIO(); im.save(f, 'PNG'); b = f.getvalue()
        else:  # a plain bitmap, which every part of Windows reads
            px = im.tobytes('raw', 'BGRA', 0, -1); row = (s + 31) // 32 * 4; al = im.getchannel('A').load(); mask = bytearray(row * s)
            for y in range(s):
                for x in range(s):
                    if al[x, s - 1 - y] == 0: mask[y * row + x // 8] |= 0x80 >> x % 8
            b = struct.pack('<IiiHHIIiiII', 40, s, 2 * s, 1, 32, 0, len(px) + len(mask), 0, 0, 0, 0) + px + bytes(mask)
        out.append((s, b))
    o = 6 + 16 * len(out); h = struct.pack('<HHH', 0, 1, len(out)); d = b''
    for s, b in out: h += struct.pack('<BBBBHHII', s % 256, s % 256, 0, 0, 1, 32, len(b), o + len(d)); d += b
    return h + d

ALL = {'desk': desk, 'office-desk': office, 'itc-desk': itc, 'gstr-9-desk': nine, 'fin-desk': fin}
if __name__ == '__main__':
    for k, f in ALL.items(): open(os.path.join(H, 'web', k + '.ico'), 'wb').write(ico([f(s) for s in SIZES]))
    desk(256).save(os.path.join(H, 'icon.png')); I = os.path.join(H, 'store', 'img')
    for s in (16, 20, 24, 30, 32, 36, 40, 48, 60, 64, 72, 80, 96, 256):
        for e in ('', '_altform-unplated', '_altform-lightunplated'): desk(s).save(os.path.join(I, f'Square44.targetsize-{s}{e}.png'))
    for n, s, k in (('Square44', 44, 0), ('Square44.scale-125', 55, 0), ('Square44.scale-150', 66, 0), ('Square44.scale-200', 88, 0), ('StoreLogo', 50, 0), ('Square150', 150, 96), ('Square150.scale-200', 300, 192)):
        im = desk(k or s)
        if k: b = Image.new('RGBA', (s, s), (0, 0, 0, 0)); b.paste(im, ((s - k) // 2, (s - k) // 2)); im = b
        im.save(os.path.join(I, n + '.png'))
    print('icons drawn')
