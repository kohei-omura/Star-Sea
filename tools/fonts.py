"""画面に出る文字だけを抜き出してフォントを軽くする。使い方: python3 tools/fonts.py <@fontsource のあるフォルダ>"""
import glob, sys, os, subprocess, tempfile
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); src = sys.argv[1]
txt = ''.join(open(f, encoding='utf-8').read() for f in glob.glob(root + '/js/*.js') + [root + '/index.html', root + '/privacy.html'] if os.path.exists(f))
ch = set(c for c in txt if ord(c) > 0x7f) | set(chr(i) for i in range(0x20, 0x7f)) | set(chr(i) for i in range(0x3041, 0x30ff))
t = tempfile.NamedTemporaryFile('w', suffix='.txt', delete=False, encoding='utf-8'); t.write(''.join(sorted(ch))); t.close()
from fontTools import subset, merge, ttLib
for fam, w, out in [('zen-maru-gothic', 500, 'zenmaru-500'), ('zen-maru-gothic', 900, 'zenmaru-900'), ('shippori-mincho', 800, 'shippori-800')]:
    parts = []
    for s in ('latin', 'japanese'):
        f = f'{src}/{fam}/files/{fam}-{s}-{w}-normal.woff2'; o = tempfile.mktemp(suffix='.ttf')
        subset.main([f, f'--text-file={t.name}', f'--output-file={o}', '--layout-features=kern,palt', '--no-hinting', '--notdef-outline', '--ignore-missing-unicodes']); parts.append(o)
    o = f'{root}/fonts/{out}.woff2'
    try: m = merge.Merger().merge(parts); 
    except Exception as e: print('merge failed, use japanese only', e); m = ttLib.TTFont(parts[1])
    m.flavor = 'woff2'; m.save(o); print(out, os.path.getsize(o) // 1024, 'KB')
