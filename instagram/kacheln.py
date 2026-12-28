"""python3 instagram/kacheln.py  ->  instagram/kacheln/*.jpg (1080x1440) und _raster.jpg"""
import base64, io, json, subprocess, pathlib, tempfile
from PIL import Image
from muster import brett, fluss, W, H
from motive import MOTIVE, T, CREME

O = pathlib.Path(__file__).parent
HAND = O / 'fonts/DanielsHand.woff2'          # liegt nur lokal, siehe .gitignore
SCHRIFT = HAND if HAND.exists() else O / 'fonts/gochi-hand-latin-400-normal.woff2'
b64 = lambda p: base64.b64encode(p.read_bytes()).decode()

def zeile(i, text, y, gr):
    b = 40 * i
    return (f'<path id="p{y}" d="M60 {y}C330 {y-b} 420 {y-b} 540 {y}S810 {y+b} 1020 {y}" fill="none"/>'
            f'<text font-size="{gr}" text-anchor="middle"><textPath href="#p{y}" startOffset="50%">{text}</textPath></text>')

def html(k):
    ob, un = k.get('oben', []), k.get('unten', [])
    gr = lambda z: min(230, int(2150 / max(map(len, z)))) if z else 0
    go, gu = gr(ob), gr(un)
    s = ''.join(zeile(1, t, 215 + int(i * go * 1.14), go) for i, t in enumerate(ob))
    s += ''.join(zeile(-1, t, 1262 - int((len(un) - 1 - i) * gu * 1.14), gu) for i, t in enumerate(un))
    m = f'<g filter="url(#wackel)">{MOTIVE[k["motiv"]]}</g>' if 'motiv' in k else ''
    foto = f'<image href="data:image/webp;base64,{b64(O/"bilder/daniel-sticker.webp")}" x="40" y="430" width="1040" height="1040" filter="url(#schatten)"/>' if k.get('foto') else ''
    buf = io.BytesIO(); (fluss if k.get('welt') == 'playtipus' else brett)(k['seed']).save(buf, 'PNG')
    return f'''<meta charset="utf-8"><style>@font-face{{font-family:G;src:url(data:font/woff2;base64,{b64(SCHRIFT)})}}*{{margin:0}}text{{font-family:G;fill:{T};stroke:{T};stroke-width:7;stroke-linejoin:round}}</style>
<svg width="{W}" height="{H}" viewBox="0 0 {W} {H}" style="display:block"><defs>
<filter id="wackel"><feTurbulence baseFrequency=".008" numOctaves="2" seed="{k['seed']}"/><feDisplacementMap in="SourceGraphic" scale="22"/></filter>
<filter id="schatten"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-opacity=".4"/></filter>
<filter id="sticker" x="0" y="0" width="{W}" height="{H}" filterUnits="userSpaceOnUse"><feMorphology in="SourceAlpha" operator="dilate" radius="27"/><feGaussianBlur stdDeviation="10"/>
<feComponentTransfer result="rand"><feFuncA type="linear" slope="14" intercept="-5"/></feComponentTransfer><feFlood flood-color="{CREME}"/><feComposite in2="rand" operator="in" result="papier"/>
<feDropShadow in="papier" dx="0" dy="10" stdDeviation="12" flood-opacity=".4"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<image href="data:image/png;base64,{base64.b64encode(buf.getvalue()).decode()}" width="{W}" height="{H}"/>{foto}<g filter="url(#sticker)">{m}{s}</g></svg>'''

def main():
    ks = json.loads((O / 'kacheln.json').read_text())
    with tempfile.TemporaryDirectory() as d:
        for k in ks: pathlib.Path(d, k['id'] + '.html').write_text(html(k))
        js = '''const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();await Promise.all(process.argv.slice(2).map(async f=>{
const p=await b.newPage({viewport:{width:1080,height:1440}});await p.goto('file://'+f);await p.evaluate(()=>document.fonts.load('20px G').then(()=>document.fonts.ready));await p.waitForTimeout(300);await p.screenshot({path:f.replace('.html','.png')});}));await b.close()})()'''
        j = pathlib.Path(d, 'r.js'); j.write_text(js)
        subprocess.run(['node', str(j), *[f'{d}/{k["id"]}.html' for k in ks]], check=True)
        for welt in ('daniel', 'playtipus'):
            ws = [k for k in ks if k.get('welt', 'daniel') == welt]
            r = Image.new('RGB', (3 * 362 - 2, -(-len(ws) // 3) * 482 - 2), 'white')
            for n, k in enumerate(reversed(ws)):      # neuester Beitrag oben links
                im = Image.open(f'{d}/{k["id"]}.png').convert('RGB'); im.save(O / f'kacheln/{k["id"]}.jpg', quality=92)
                r.paste(im.resize((360, 480), Image.LANCZOS), (n % 3 * 362, n // 3 * 482))
            r.save(O / f'kacheln/_raster-{welt}.jpg', quality=90)

if __name__ == '__main__': main()
