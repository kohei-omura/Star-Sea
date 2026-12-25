"""キャラの声を作る開発用ツール。VOICEVOX エンジン（http://127.0.0.1:50021）を起動してから使う。
使い方: python3 tools/voice.py 台本.json 出力先 [番号,番号...]   台本.json は node tools/lines.mjs で書き出す"""
import json, sys, re, io, wave, urllib.request, urllib.parse, subprocess, os
import numpy as np, lameenc
from concurrent.futures import ThreadPoolExecutor
B = 'http://127.0.0.1:50021'
# 番号: (声のスタイル番号, 速さ, 高さ, 抑揚)
VO = {0: (46, .95, .0, 1.15), 1: (11, .97, -.03, 1.0), 2: (2, 1.05, .0, 1.35), 3: (52, 1.0, .0, 1.2), 20: (10, .93, .0, 1.15), 21: (107, 1.0, -.01, 1.1), 22: (109, .97, .0, 1.3), 23: (8, 1.07, .02, 1.35), 30: (99, .95, .01, 1.25), 31: (65, .97, -.02, 1.3), 24: (14, .96, .02, 1.2), 25: (61, 1.08, .02, 1.45), 26: (94, 1.0, -.01, 1.25), 27: (17, .92, -.01, 1.3), 28: (21, .95, -.02, 1.15), 29: (47, 1.08, .03, 1.4), 4: (43, 1.05, .02, 1.35), 5: (69, 1.08, .03, 1.45), 6: (57, 1.15, .01, 1.35), 7: (23, .95, .0, 1.1), 8: (100, 1.06, -.03, 1.4), 9: (48, .88, .0, 1.0), 32: (9, 1.07, .0, 1.45), 33: (32, 1.1, .0, 1.3), 34: (60, 1.05, .01, 1.3), 35: (51, .93, .0, 1.05), 36: (54, 1.08, .0, 1.4), 10: (1, 1.02, -.02, 1.2), 11: (68, 1.03, .0, 1.25), 12: (70, 1.1, .0, 1.4), 13: (108, .97, -.01, 1.05), 14: (101, .95, -.02, .9), 15: (22, .95, .0, 1.2), 16: (3, 1.1, .02, 1.4), 17: (45, 1.05, .08, 1.5), 18: (54, 1.1, .1, 1.6), 19: (116, .92, .0, 1.0), 37: (74, 1.02, .0, 1.2), 38: (7, 1.08, -.03, 1.2), 39: (53, 1.12, .0, 1.4)}
# 読みまちがいを防ぐ言いかえ（音声だけに使う）
RD = {'陸の甘味': 'りくのかんみ', 'そなた': 'そなた', '一刀': 'いっとう', '氷華': 'ひょうか', '星剣': 'せいけん', '初春': 'はつはる', '紫電': 'しでん', '翠の': 'みどりの', '的中': 'てきちゅう', '他愛': 'たあい', '夜薔薇': 'よるばら', '貴殿': 'きでん', '戦乙女': 'いくさおとめ', '〇・二秒': 'れいてんに、びょう', '帳よ': 'とばりよ', 'の帳': 'のとばり', '納刀': 'のうとう', '残影': 'ざんえい', '入り': 'いり', '台所': 'だいどころ', '我が': 'わが', '我の': 'われの', '参上': 'さんじょう', '髪ちょっと': 'かみ、ちょっと', '野郎ども': 'やろうども', '杵': 'きね', '竜は': 'りゅうは', '竜の': 'りゅうの', '……': '、', '☆': '', '♪': '', '〜': 'ー'}
def post(u, d=None): return urllib.request.urlopen(urllib.request.Request(B + u, data=d or b'', headers={'Content-Type': 'application/json'}), timeout=120).read()
def say(text, v, shout):
    t = re.sub(r'（[^）]*）', '', text)
    for a, b in RD.items(): t = t.replace(a, b)
    t = t.strip('、 ') or text
    q = json.loads(post('/audio_query?' + urllib.parse.urlencode({'text': t, 'speaker': v[0]}))); q.update(speedScale=v[1] * (1.04 if shout else 1), pitchScale=v[2], intonationScale=v[3] * (1.18 if shout else 1), volumeScale=1, prePhonemeLength=.03, postPhonemeLength=.12, outputSamplingRate=24000, outputStereo=False)
    if 'pauseLengthScale' in q: q['pauseLengthScale'] = .85
    w = wave.open(io.BytesIO(post(f'/synthesis?speaker={v[0]}', json.dumps(q).encode()))); return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float), ''.join(m['text'] for p in q['accent_phrases'] for m in p['moras'])
def level(a):                                                 # 声の大きさをそろえる
    f = np.sqrt(np.mean(a[np.abs(a) > 300] ** 2)) if (np.abs(a) > 300).any() else 1; a = a * (4600 / max(f, 1)); return np.tanh(a / 26000) * 26000
def one(k, L, out):
    v = VO[int(k)]; buf = [np.zeros(2400)]; pos = 2400; mark = []; read = []
    for i, t in enumerate(L):
        a, r = say(t, v, i in (5, 7)); a = level(a); mark.append([round(pos / 24000, 3), round(len(a) / 24000, 3)]); buf += [a, np.zeros(3600)]; pos += len(a) + 3600; read.append(r)
    e = lameenc.Encoder(); e.set_bit_rate(48); e.set_in_sample_rate(24000); e.set_channels(1); e.set_quality(2); e.silence(); d = e.encode(np.concatenate(buf).astype(np.int16).tobytes()) + e.flush(); open(f'{out}/{k}.mp3', 'wb').write(d); return k, mark, read, len(d)
if __name__ == '__main__':
    J = json.load(open(sys.argv[1])); out = sys.argv[2]; os.makedirs(out, exist_ok=True); ks = sys.argv[3].split(',') if len(sys.argv) > 3 else list(J); p = f'{out}/index.json'; idx = json.load(open(p)) if os.path.exists(p) else {}; tot = 0
    with ThreadPoolExecutor(2) as ex:
        for k, m, r, n in ex.map(lambda k: one(k, J[k], out), ks): idx[k] = m; tot += n; print(k, n // 1000, 'KB', ' / '.join(r), flush=True)
    json.dump(idx, open(p, 'w'), separators=(',', ':')); print('合計', tot // 1000, 'KB')
