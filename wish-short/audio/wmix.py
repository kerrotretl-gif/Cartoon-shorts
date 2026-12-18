#!/usr/bin/env python3
"""Sound for "In This Town, Everyone Gets One Wish": CC0 music (see ../CREDITS.md) + synthesized SFX + the narration.
Events mirror src/videos/wish/story.ts frames. Master -14 LUFS, true peak <= -1.5 dBTP, 48 kHz, exactly 67.0 s.
usage: python3 wish-short/audio/wmix.py
"""
import os, sys, json
import numpy as np
from scipy import signal, ndimage
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "bridge-short", "audio"))
sys.path.insert(0, os.path.join(ROOT, "zanzibar-short", "audio"))
from dsp import SR, ns, tt, rng, lp, hp, bp, dbg, place, pan, st, fades, read_wav, write_wav, integrated, true_peak, make_ir, convolve_st, modal
import instruments as I
import sfx_gen as G
from zmix import limiter

FPS, TOTAL = 30, 2010
DUR = TOTAL / FPS
N = ns(DUR)
fr = lambda f: f / FPS
VOICE = os.path.join(ROOT, "wish-short", "voice", "voice.wav")
WORDS = json.load(open(os.path.join(ROOT, "wish-short", "voice", "words.json")))
MUS = os.path.join(HERE, "music")
def new(): return np.zeros((2, N))

def load(name):
    x, sr = read_wav(os.path.join(MUS, name))
    if sr != SR: x = signal.resample_poly(x, SR, sr, axis=-1)
    return st(x)

def clip(x, off, dur, fin=0.05, fout=0.3):
    y = x[:, ns(off):ns(off) + ns(dur)]
    if y.shape[1] < ns(dur): y = np.pad(y, ((0, 0), (0, ns(dur) - y.shape[1])))
    return fades(y, fin, fout)

def tape_stop(x, dur=0.5):
    """slow the tail down to a halt (record stop) over dur seconds"""
    n = ns(dur); seg = x[:, -n:]
    rate = np.linspace(1.0, 0.0, n) ** 1.3
    pos = np.cumsum(rate); pos = pos / pos[-1] * (n * 0.55)
    out = np.stack([np.interp(pos, np.arange(n), seg[c]) for c in range(2)]) * np.linspace(1, 0.2, n)
    return np.concatenate([x[:, :-n], out], axis=1)

# ---------------- music ----------------
def music():
    M = new()
    hv, pm, jf = load("happy_vibes.wav"), load("happy_moments.wav"), load("joyfully.wav")
    # A: peppy opening up to "last year"
    a = clip(hv, 0.0, fr(770), 0.01, 1.2); place(M, a, 0.0, 1.0)
    # B: tender piano for grandpa / forgetting / mission (louder relative: it is a quiet recording)
    b = clip(pm, 6.0, fr(1330 - 735), 0.8, 1.0); place(M, b, fr(735), dbg(9))
    # C: birthday build, cut by a record stop exactly when the lights die
    c = tape_stop(clip(jf, 8.0, fr(1640 - 1300), 1.2, 0.0), 0.45); place(M, c, fr(1300), 1.0)
    # E: lights back on "happy birthday" -> big finish
    e = clip(jf, 60.0, DUR - fr(1744), 0.02, 1.6); place(M, e, fr(1744), 1.0)
    # D: a low tense pad through the blackout
    r = rng(5)
    d = I.pad([I.m2f(38), I.m2f(45), I.m2f(50)], fr(1744 - 1652), 0.5, r, att=1.2, rel=0.3, warm=500)
    place(M, st(d), fr(1652), 0.5)
    return M

# ---------------- SFX ----------------
def coin_ting(r, f0=2800):
    return fades(modal(0.9, [(f0, 1.0, 0.5), (f0 * 2.4, 0.5, 0.3), (f0 * 3.9, 0.3, 0.15)], r), 0.0005, 0.1) * 0.6

def plop(r):
    t = tt(0.35)
    f = 500 + 900 * (1 - np.exp(-t / 0.04))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.06)
    return fades(0.6 * x + 0.25 * G.bubbles(0.35, r, rate=30.0)[: len(t)], 0.001, 0.05)

def sparkle(r, dur=1.0, n=14):
    x = np.zeros(ns(dur + 1.0))
    for k in range(n):
        y = I.glock(I.m2f(int(r.choice([84, 86, 88, 91, 93, 96]))), 0.5, r, dur=0.8)
        i = ns(k * dur / n); x[i:i + len(y)] += y[: len(x) - i] * 0.5
    return x

def boing(r, dur=0.6):
    t = tt(dur)
    f = 180 + 260 * (t / dur) + 60 * np.sin(2 * np.pi * 14 * t) * np.exp(-t / 0.25)
    return fades(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.3) * 0.7, 0.002, 0.05)

def pop(r):
    t = tt(0.12)
    f = 900 * np.exp(-t / 0.02) + 300
    return fades(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.025), 0.0005, 0.02)

def zoom(r, dur=1.4):
    t = tt(dur); c = dur * 0.45
    f = 160 * 2 ** (0.9 * np.tanh((c - t) * 3))  # doppler: high -> low
    eng = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.25 + np.sin(2 * np.pi * np.cumsum(2 * f) / SR) * 0.3
    amp = np.exp(-((t - c) / 0.35) ** 2)
    return fades(lp(eng, 2500) * amp + 0.3 * G.whoosh(dur, r, peak=c / dur)[: len(t)], 0.01, 0.05)

def knock(r):
    return G.push_thump(r) * 0.8

def creak(r):
    return G.creak(0.6, r, rate0=90, rate1=60) * 0.5

def bike_bell(r):
    return fades(modal(1.2, [(2150, 1.0, 0.6), (2150 * 1.51, 0.5, 0.4), (3450, 0.3, 0.2)], r), 0.0005, 0.1) * 0.4

def clunk(r):
    t = tt(0.25)
    x = lp(r.standard_normal(len(t)), 900) * np.exp(-t / 0.03) + np.sin(2 * np.pi * 70 * t) * np.exp(-t / 0.06)
    return fades(x * 0.8, 0.0005, 0.03)

def firework(r):
    t = tt(2.2)
    thump = np.sin(2 * np.pi * (60 + 40 * np.exp(-t / 0.05)) * t) * np.exp(-t / 0.25)
    crack = G.rattle(1.8, r, density=60.0)
    x = 0.8 * thump; x[: len(crack)] += 0.35 * crack[: len(x)]
    return fades(x, 0.001, 0.4)

def cash(r):
    """ka-ching: drawer clunk + bell"""
    x = np.zeros(ns(1.4)); a = clunk(r) * 0.6; x[: len(a)] += a
    b = coin_ting(r, 2350) + 0.6 * coin_ting(r, 3130); x[ns(0.08): ns(0.08) + len(b)] += b[: len(x) - ns(0.08)]
    return x

def sfx():
    S = new(); r = rng(18)
    # town ambience: birds by day, crickets at night
    birds = G.bird_chirps(fr(1310), r, density=0.35); place(S, st(birds), 0, 0.12)
    cr = G.crickets(fr(TOTAL - 1349), r); place(S, st(cr), fr(1349), 0.10)
    place(S, st(G.water_bed(fr(200), r, close=0.4)), 0, 0.18)
    # the teen's coin: flick, arc, plop, wish sparkle
    place(S, st(G.whoosh(0.5, r, peak=0.4, f_lo=800, f_hi=4000)), fr(66), 0.25)
    place(S, st(coin_ting(r)), fr(64), 0.6)
    place(S, st(plop(r)), fr(86), 0.7)
    place(S, st(sparkle(r, 1.2)), fr(100), 0.45)
    place(S, st(sparkle(r, 1.6, 18)), fr(120), 0.35)
    # sister's coin + million
    place(S, st(plop(r)), fr(206), 0.6); place(S, st(sparkle(r, 0.8)), fr(207), 0.4)
    # truck: engine rumble, hydraulic whine, coin avalanche, ka-ching
    eng = lp(np.sign(np.sin(2 * np.pi * 38 * tt(2.4))) * 0.3 + r.standard_normal(ns(2.4)) * 0.2, 400)
    place(S, st(fades(eng, 0.3, 0.4)), fr(231), 0.35)
    t = tt(0.9); whine = np.sin(2 * np.pi * np.cumsum(300 + 200 * t / 0.9) / SR) * 0.15
    place(S, st(fades(whine, 0.1, 0.1)), fr(248), 0.4)
    av = np.zeros(ns(2.2))
    for k in range(260):
        i = int(ns(2.0) * (k / 260) ** 0.7); y = coin_ting(r, r.uniform(2200, 4200)) * r.uniform(0.1, 0.5); av[i:i + len(y)] += y[: len(av) - i]
    av += G.rattle(2.2, r, density=80.0, heavy=True)[: len(av)] * 0.5
    place(S, pan(av, 0.1), fr(258), 0.55)
    place(S, st(cash(r)), fr(266), 0.8)
    # Patel: boing on taller, water sprinkle on "waters his roof"
    place(S, st(boing(r)), fr(342), 0.7)
    sp = bp(r.standard_normal(ns(1.6)), 2500, 9000) * 0.15; place(S, st(fades(sp, 0.1, 0.3)), fr(362), 0.5)
    # money / muscles / car montage
    place(S, st(cash(r)), fr(420), 0.5)
    place(S, st(pop(r)), fr(431), 0.6)
    place(S, st(zoom(r)), fr(448), 0.8)
    # sticker pops
    for f in [34, 207, 264, 344, 536, 662, 699, 806, 826, 996, 1074, 1166, 1326, 1468, 1912]:
        place(S, st(pop(r)), fr(f), 0.35)
    # memories: bike bell, sizzle for pancakes, paper bill
    place(S, st(bike_bell(r)), fr(600), 0.5)
    sz = hp(r.standard_normal(ns(1.8)), 3000) * (0.6 + 0.4 * np.abs(np.sin(np.arange(ns(1.8)) / SR * 40))) * 0.08
    place(S, st(fades(sz, 0.2, 0.4)), fr(624), 0.5)
    place(S, st(sz[: ns(1.2)]), fr(1120), 0.4)
    # door: knocks, creak open, creak close
    for k in range(3): place(S, st(knock(r)), fr(881) + k * 0.17, 0.9)
    place(S, st(creak(r)), fr(898), 0.6)
    place(S, st(creak(r)), fr(984), 0.5)
    place(S, st(knock(r)), fr(996), 0.6)
    # photos: paper, "Nothing" -> sad trombone-ish descending brass
    for k, m in enumerate([55, 54, 53, 50]):
        place(S, st(I.brass(I.m2f(m), 0.35 if k < 3 else 0.9, 0.5, r, kind="tuba")), fr(1074) + k * 0.28, 0.25)
    # bike passes: bell + whoosh each pass
    for k in range(10):
        f = 1189 + k * 7.5
        place(S, pan(G.whoosh(0.4, r, peak=0.5, f_lo=500, f_hi=3000), (-0.6 if k % 2 else 0.6)), fr(f), 0.3)
        if k % 3 == 0: place(S, st(bike_bell(r)), fr(f) + 0.05, 0.3)
    # birthday crowd at the fountain
    for k in range(10):
        x = G.babble(fr(1504 - 1349), r, base=r.uniform(100, 230), scale=1.0)
        place(S, pan(x, r.uniform(-0.8, 0.8)), fr(1349), 0.05)
    place(S, st(G.applause(2.0, r, people=30)), fr(1330), 0.25)
    # the wish: coin, plop, rising shimmer
    place(S, st(coin_ting(r)), fr(1512), 0.6)
    place(S, st(plop(r)), fr(1534), 0.7)
    t = tt(2.4); sh = np.sin(2 * np.pi * np.cumsum(600 + 900 * t / 2.4) / SR) * (t / 2.4) * 0.12
    place(S, st(fades(sh, 0.3, 0.05)), fr(1556), 0.6)
    place(S, st(sparkle(r, 2.2, 26)), fr(1556), 0.35)
    # lights out: clunks lamp by lamp, then a crowd gasp
    for k in range(9): place(S, pan(clunk(r), -0.7 + 0.17 * k), fr(1640 + k * 2.6), 0.8)
    for k in range(6): place(S, pan(G.whoa(r), r.uniform(-0.7, 0.7)), fr(1664) + r.uniform(0, 0.15), 0.12)
    # lights back + fireworks + cheer
    place(S, st(sparkle(r, 0.6, 10)), fr(1744), 0.5)
    for f in [1750, 1782, 1800, 1830, 1866, 1885, 1910, 1940, 1975]:
        place(S, pan(firework(r), r.uniform(-0.6, 0.6)), fr(f), 0.45)
    for k in range(8):
        place(S, pan(G.hurrah(r, base=r.uniform(110, 240), scale=1.0), r.uniform(-0.8, 0.8)), fr(1776) + r.uniform(0, 0.3), 0.12)
    place(S, st(G.applause(4.0, r, people=40)), fr(1780), 0.25)
    # $20 button
    place(S, st(cash(r)), fr(1914), 0.6)
    return S

def main():
    v, vsr = read_wav(VOICE)
    if vsr != SR: v = signal.resample_poly(v, SR, vsr, axis=-1)
    v = st(v)[:, :N]
    if v.shape[1] < N: v = np.pad(v, ((0, 0), (0, N - v.shape[1])))
    m, s = music(), sfx()
    s = 0.9 * s + 0.15 * convolve_st(s, make_ir(1.0, 5))[:, :N]
    key = np.zeros(N)
    for w in WORDS: key[ns(w["s"]):ns(w["e"] + 0.05)] = 1
    key = ndimage.uniform_filter1d(ndimage.maximum_filter1d(key, ns(0.25)), ns(0.12))
    m *= dbg(-5.0 * key)
    s *= dbg(-3.0 * key)
    lv = integrated(v)
    m *= dbg((lv - 6.5) - integrated(m))
    s *= dbg((lv - 8.0) - integrated(s))
    x = v + m + s
    x *= dbg(-14.0 - integrated(x))
    x = limiter(x)
    write_wav(os.path.join(HERE, "mix.wav"), x)
    for n_, y in [("voice", v), ("music", m), ("sfx", s)]: write_wav(os.path.join(HERE, f"stem_{n_}.wav"), y)
    print(f"mix: {integrated(x):.1f} LUFS, true peak {true_peak(x):.2f} dBTP, {x.shape[1] / SR:.3f} s (voice {lv:.1f} LUFS)")

if __name__ == "__main__":
    main()
