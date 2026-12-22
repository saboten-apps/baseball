#!/usr/bin/env python3
# PV の組み立て：場面の画像をつなぎ、ゲームが鳴らした記録どおりに音を置く。 python3 tools/pv/mix.py <撮影フォルダ> <出力.mp4>
import sys, json, subprocess, os, re
import numpy as np
SRC, OUT = sys.argv[1:3]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); D = lambda p: os.path.join(ROOT, 'docs', p)
FPS, SR, BAR = 30, 48000, 28.290612 / 16
ORDER = [(a, float(b)) for a, b in re.findall(r"\['(\w+)', ([\d.]+)\]", re.search(r'ORDER = \[(.*?)\];', open(os.path.join(ROOT, 'tools/pv/scenes.mjs'), encoding='utf-8').read()).group(1))]
def load(path=None, data=None):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', path or 'pipe:0', '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], input=data, capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.float32).reshape(-1, 2).copy()
def rec(n, c={}):
    if n not in c:
        k = b'dobutsu-league-sfx'; b = open(D('sfx/%s.bin' % n), 'rb').read(); c[n] = load(data=bytes(x ^ k[i % len(k)] for i, x in enumerate(b)))
    return c[n]
total = sum(b for _, b in ORDER) * BAR; N = int((total + .1) * SR); bgm, fx, vo = (np.zeros((N, 2)) for _ in range(3))
def put(bus, x, t, v=1.):
    i = int(t * SR)
    if i < 0 or i >= N: return
    n = min(len(x), N - i); bus[i:i + n] += x[:n] * v
rng = np.random.default_rng(1)
def whoosh(d=.35, lo=500, hi=5000):
    n = int(d * SR); w = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR); w *= (f > lo) & (f < hi); x = np.fft.irfft(w, n); x /= abs(x).max(); return np.repeat((x * np.sin(np.linspace(0, np.pi, n)) ** 2)[:, None], 2, 1)
song = load(D('bgm/story_final.mp3'))[:int(16 * BAR * SR)]; crowd = load(D('bgm/crowd.mp3'))
for i in range(int(total / (16 * BAR)) + 1): put(bgm, song, i * 16 * BAR)
for i in range(int(total / 17.5) + 1): put(fx, crowd, i * 17.5, .22)
ev, t, frames, lst = [], 0, 0, []
for name, bars in ORDER:
    j = json.load(open(f'{SRC}/{name}.json')); end = round((t + bars * BAR) * FPS); n = end - frames
    assert j['frames'] >= n, (name, j['frames'], n)
    lst += [f"file '{os.path.abspath(SRC)}/{name}/{i:04d}.jpg'\nduration {1 / FPS:.6f}" for i in range(n)]
    if frames: put(fx, whoosh(), t - .2, .22)
    ev += [(frames / FPS + e['t'], n / FPS - e['t'], e, name) for e in j['log'] if 0 <= e['t'] < n / FPS]; frames = end; t += bars * BAR
last = -9; used = []
for at, left, e, name in sorted(ev, key=lambda x: x[0]):
    k = e['k']
    if k == 'sfx': put(fx, rec(e['n']), at, .75 * min(1.1, e['vol']))
    elif k == 'cheer': put(fx, crowd[int(2 * SR):int(5 * SR)] * np.linspace(1, 0, 3 * SR)[:, None], at, .35 + .3 * min(1.5, e['v']))
    elif k == 'swish': put(fx, whoosh(.16, 1200, 6000), at, .3)
    elif k == 'thud': put(fx, whoosh(.18, 60, 400), at, .8)
    elif k == 'voice' and name not in ('teams', 'story', 'end', 'online'):
        p = D('audio/%s.mp3' % e['id']); 
        if not os.path.exists(p) or e['id'].startswith('first'): continue   # 「第一球、投げた」は長くて好プレーの声を消す
        v = load(p); 
        if at - last < .1 or left < .55: continue                 # 前の声と重ねない・場面の終わりぎわは鳴らさない
        put(vo, v, at, 1.15); last = at + len(v) / SR; used.append((round(at, 2), round(len(v) / SR, 2), e['id'], name))
print('実況', used)
def env(x, a): 
    e = np.abs(x).max(1); w = int(.12 * SR); e = np.convolve(e, np.ones(w) / w, 'same'); return np.clip(e / a, 0, 1)[:, None]
fade = np.ones(N); f0 = int((total - 1.6) * SR); fade[f0:] = np.linspace(1, 0, N - f0) ** 1.3
mix = (bgm * .62 * (1 - .5 * env(vo, .06)) + fx * .8 + vo) * fade[:, None]
peak = abs(mix).max(); mix = np.tanh(mix * 1.15) * .89 / np.tanh(1.15) if peak > .89 else mix
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', SRC + '/mix.wav'], input=mix.astype(np.float32).tobytes(), check=True)
open(SRC + '/list.txt', 'w').write('\n'.join(lst) + '\n')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', SRC + '/list.txt', '-i', SRC + '/mix.wav', '-r', str(FPS), '-vf', 'scale=1080:1920,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-af', 'loudnorm=I=-14:TP=-1.2:LRA=9', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', f'{frames / FPS:.3f}', OUT], check=True)
print('長さ', frames / FPS, '秒  混ぜる前のピーク', round(float(peak), 2))
