#!/usr/bin/env python3
"""Sound for "The 38-Minute War": original score + synthesized SFX + the narration, mixed to mix.wav.
Reuses the bridge short's own synthesis (bridge-short/audio: dsp.py, instruments.py, sfx_gen.py).
Every event is a frame of src/videos/zanzibar/story.ts (mirrored below). Standard mix: voice unchanged, music ducked
under the voice, SFX under the voice; master -14 LUFS integrated, true peak <= -1.5 dBTP, 48 kHz stereo 24-bit.
usage: python3 zanzibar-short/audio/zmix.py
"""
import os, sys, json
import numpy as np
from scipy import signal, ndimage
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "bridge-short", "audio"))
from dsp import SR, ns, tt, rng, lp, hp, bp, dbg, place, pan, st, fades, colored, read_wav, write_wav, integrated, true_peak, make_ir, convolve_st, modal
import instruments as I
import sfx_gen as G

FPS, TOTAL = 30, 1770
DUR = TOTAL / FPS
N = ns(DUR)
fr = lambda f: f / FPS
VOICE = os.path.join(ROOT, "zanzibar-short", "voice", "voice.wav")
WORDS = json.load(open(os.path.join(ROOT, "zanzibar-short", "voice", "words.json")))

# ---- picture events (frames, from story.ts) ----
SALVOS = [56, 60, 64, 70, 77, 84, 90, 97, 914, 917, 921, 925, 930, 934, 939, 944, 949]
HITS = [16, 26, 38, 47, 960, 972, 984, 996, 1008, 1018]
FLASH, CROWN, GATE, YFIRE, YHIT, FLAGF, BILL0, BILL1 = 154, 402, 610, 1069, 1100, 1250, 134, 1648
CUTS = [52, 105, 154, 305, 351, 433, 482, 542, 591, 629, 699, 795, 826, 864, 957, 1028, 1098, 1143, 1209, 1240, 1259, 1327, 1376, 1462, 1533, 1597, 1700]
SHOTS_WATER = [(52, 105), (699, 795), (864, 957), (1028, 1209), (1376, 1533)]

R = rng(1896)
def new(): return np.zeros((2, N))

# ---------------- SFX ----------------
def cannon(r, dist=1.0):
    t = tt(2.6)
    boom = np.sin(2 * np.pi * (48 + 30 * np.exp(-t / 0.05)) * t) * np.exp(-t / 0.35)
    crack = lp(r.standard_normal(len(t)), 2400 / dist, 2) * np.exp(-t / 0.06)
    rumble = lp(r.standard_normal(len(t)), 180, 2) * np.exp(-t / 0.9) * 0.8
    return fades(0.9 * boom + 0.55 * crack + rumble, 0.0005, 0.3)

def explosion(r, big=1.0):
    t = tt(3.0)
    body = lp(r.standard_normal(len(t)), 900, 2) * np.exp(-t / (0.25 * big))
    low = np.sin(2 * np.pi * (40 + 40 * np.exp(-t / 0.08)) * t) * np.exp(-t / 0.5)
    debris = G.rattle(2.2, r, density=40.0, heavy=True)
    x = 0.9 * body + 0.9 * low
    x[: len(debris)] += 0.35 * debris[: len(x)]
    return fades(x * big, 0.0005, 0.4)

def whistle_in(r, dur=0.45):
    t = tt(dur)
    f = 1900 - 900 * (t / dur)
    return fades(np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.15 + 0.85 * t / dur) * 0.25, 0.02, 0.01)

def tick(r, hi=True):
    return fades(G.clink(r, f0=3200 if hi else 2600, dur=0.06, bright=0.6) * 0.5, 0.0005, 0.01)

def bell(f0, r):
    return fades(modal(3.5, [(f0, 1.0, 2.6), (f0 * 2.0, 0.5, 1.8), (f0 * 2.76, 0.35, 1.2), (f0 * 5.4, 0.2, 0.6)], r), 0.001, 0.4)

def paper(r, dur=0.5):
    t = tt(dur)
    x = bp(r.standard_normal(len(t)), 1500, 7000) * (0.4 + 0.6 * np.abs(np.sin(np.arange(len(t)) / SR * 2 * np.pi * 23))) * np.exp(-t / dur)
    return fades(0.35 * x, 0.005, 0.05)

def crackle(dur, r):
    n = ns(dur)
    x = np.zeros(n)
    for _ in range(int(dur * 25)):
        i = r.integers(0, n - 2000)
        x[i:i + 1500] += hp(r.standard_normal(1500), 1500) * np.exp(-np.arange(1500) / 200) * r.uniform(0.1, 0.5)
    return x + 0.2 * lp(r.standard_normal(n), 300) * 0.3

def sfx():
    S = new()
    r = rng(7)
    # harbour water + breeze under the waterside shots, a soft town bed elsewhere
    bed = st(G.water_bed(DUR, r, close=0.5))[:, :N]
    gate_env = np.zeros(N)
    for a, b in SHOTS_WATER: gate_env[ns(fr(a)):ns(fr(b))] = 1.0
    gate_env = ndimage.uniform_filter1d(gate_env, ns(0.25))
    S[:, :bed.shape[1]] += 0.35 * bed * (0.35 + 0.65 * gate_env[: bed.shape[1]])
    br = st(G.breeze(DUR, r, level=0.6))[:, :N]
    S[:, :br.shape[1]] += 0.25 * br
    # flash whoosh after the hook, whooshes on the glides
    place(S, st(G.whoosh(0.7, r, peak=0.35)), fr(FLASH) - 0.35, 0.7)
    for f in [245, 736, 1700]: place(S, st(G.whoosh(1.0, r, peak=0.5)), fr(f), 0.45)
    # cannons (far: the hook's and the yacht's are nearer), shell whistles and hits
    for i, f in enumerate(SALVOS):
        place(S, pan(cannon(r, 1.0 if f < 900 else 1.3), (-0.5 + (i % 5) * 0.25)), fr(f), 0.9 if f > 900 else 0.75)
    for f in HITS:
        place(S, st(whistle_in(r)), fr(f) - 0.45, 0.5)
        place(S, pan(explosion(r, 1.0), r.uniform(-0.4, 0.4)), fr(f), 0.95)
    place(S, st(cannon(r, 0.8)), fr(YFIRE), 0.8)
    place(S, st(explosion(r, 1.4)), fr(YHIT), 1.1)
    place(S, st(G.splash_big(r)), fr(YHIT) + 0.25, 0.8)
    bub = G.bubbles(3.0, r, rate=26.0)
    place(S, st(bub), fr(YHIT) + 0.8, 0.5)
    # fire crackle while the palace burns on screen
    for a, b, g in [(0, 52, 0.5), (957, 1028, 0.7), (1240, 1259, 0.5)]:
        place(S, st(crackle(fr(b - a), r)), fr(a), g)
    # crown "ting", gate slam, flag fall
    place(S, st(I.glock(I.m2f(88), 0.8, r)), fr(CROWN), 0.5)
    place(S, st(I.triangle(0.5, r)), fr(CROWN) + 0.05, 0.25)
    place(S, st(G.hammer_hit(r, big=1.6)), fr(GATE), 0.9)
    place(S, st(G.wood_crack(r)), fr(GATE) + 0.02, 0.35)
    place(S, st(G.whoosh(0.8, r, peak=0.2, f_lo=500, f_hi=3000)), fr(FLAGF) - 0.2, 0.5)
    place(S, st(G.flag_flutter(1.2, r)), fr(1240), 0.3)
    # clock: time-lapse whirr of ticks, the nine o'clock bell, ticks on the 9:40 and 38-minute close-ups
    for k in range(70): place(S, st(tick(r, k % 2 == 0)), fr(548) + k * (40 / 30) / 70, 0.5)
    for k in range(6): place(S, st(tick(r, k % 2 == 0)), fr(542) + k * 0.5 * 0.2, 0.3)
    place(S, st(tick(r)), fr(795) - 0.05, 0.8)
    place(S, st(bell(392, r)), fr(797), 0.45)
    for k in range(int((826 - 800) / 15)): place(S, st(tick(r, k % 2 == 0)), fr(800) + k * 0.5, 0.35)
    for k in range(2): place(S, st(tick(r, k % 2 == 0)), fr(1212) + k * 0.5, 0.45)
    for k in range(40): place(S, st(tick(r, k % 2 == 0)), fr(1533) + k * (44 / 30) / 40, 0.45)
    place(S, st(tick(r)), fr(1577), 0.9)
    # crowd murmur under the defenders, Khalid's running feet + the consulate door
    for a, b in [(629, 699), (826, 864)]:
        for k in range(7):
            x = G.babble(fr(b - a), r, base=r.uniform(95, 150), scale=1.0)
            place(S, pan(x, r.uniform(-0.8, 0.8)), fr(a), 0.12)
    f = 1262
    while f < 1354:
        place(S, st(G.stroll_step(r, scuff=0.2)), fr(f), 0.6); f += 6
    place(S, st(G.hammer_hit(r, big=1.0)), fr(1355), 0.5)
    # the bills: paper rustle + a soft flop
    for b in [BILL0, BILL1]:
        place(S, st(paper(r, 0.55)), fr(b), 0.8)
        place(S, st(lp(r.standard_normal(ns(0.12)), 600) * np.exp(-tt(0.12) / 0.03)), fr(b) + 0.45, 0.3)
    return S

# ---------------- music (original) ----------------
# D minor, 96 bpm. Sections: hook stabs, a plucked "harbour" ostinato with glock, a tension build to nine o'clock,
# battle drums, a comic run, a sober pad, ticking build, and a deadpan tuba button on the bill.
BPM = 96.0
B = 60 / BPM
def music():
    M = new()
    r = rng(38)
    D = lambda m: I.m2f(m)
    # hook: timpani + low brass stabs on the first beats of the words
    for t0, v in [(fr(14), 0.9), (fr(52), 0.8), (fr(79), 0.8), (fr(105), 0.7)]:
        place(M, st(I.timpani(D(38), v, r)), t0, 0.9)
        place(M, st(I.brass(D(50), 0.35, v, r, kind="stab")), t0, 0.5)
    place(M, st(I.brass(D(45), 0.5, 0.7, r, kind="tuba", fall=-3)), fr(136), 0.6)
    # harbour ostinato 5.1 s -> 19.7 s: D A D F | D A C Bb (pluck), glock motif every 2 bars
    pat = [62, 69, 74, 65, 62, 69, 72, 70]
    t = fr(160)
    i = 0
    while t < fr(591):
        place(M, pan(I.pluck(D(pat[i % 8]), 0.6, r, dur=0.5), -0.3), t, 0.5)
        if i % 16 == 0: place(M, pan(I.glock(D(86), 0.5, r), 0.3), t, 0.35)
        if i % 16 == 8: place(M, pan(I.glock(D(81), 0.45, r), 0.3), t, 0.35)
        if i % 4 == 0: place(M, st(I.brass(D(38), B * 1.5, 0.45, r, kind="tuba")), t, 0.45)
        if i % 4 == 2: place(M, st(I.brush(0.4, r)), t, 0.4)
        t += B / 2; i += 1
    # tension 19.7 -> 26.5 s: low pulses, snare roll building into the gate and the ships
    t = fr(591)
    while t < fr(795):
        place(M, st(I.timpani(D(38), 0.55 + 0.3 * (t - fr(591)) / 7, r, dur=1.2)), t, 0.6)
        place(M, pan(I.pluck(D(50), 0.5, r, dur=0.4), -0.2), t + B / 2, 0.4)
        t += B
    for tt_, v in I.snare_roll(fr(700), fr(793), 0.15, 0.7, r): place(M, st(I.snare(v, r, dur=0.2)), tt_, 0.35)
    place(M, st(I.cymbal(0.6, r)), fr(795), 0.35)
    # silence-ish hold on "nobody moves" (only a held low pad), then battle 31.9 -> 45.8 s
    place(M, I.pad([D(38), D(45), D(50)], fr(864 - 800), 0.35, r), fr(800), 0.45)
    t = fr(914); k = 0
    while t < fr(1209):
        place(M, st(I.timpani(D(38) if k % 2 == 0 else D(45), 0.75, r, dur=1.0)), t, 0.6)
        if k % 2 == 1: place(M, st(I.snare(0.6, r)), t, 0.35)
        if k % 8 == 0: place(M, st(I.brass(D(50), B * 1.8, 0.6, r, kind="horn")), t, 0.35)
        t += B; k += 1
    # comic run 45.8 -> 51 s: fast plucks climbing, Khalid's dash
    t = fr(1259); k = 0
    while t < fr(1360):
        place(M, pan(I.pluck(D([62, 65, 69, 72, 74, 72, 69, 65][k % 8] + 12), 0.55, r, dur=0.3), 0.2), t, 0.45)
        t += B / 4; k += 1
    place(M, st(I.brass(D(45), 0.25, 0.7, r, kind="stab")), fr(1355), 0.5)
    # sober pad 51 -> 53 s (golden aftermath), into the ticking 38 minutes
    place(M, I.pad([D(50), D(53), D(57)], fr(1533 - 1380), 0.4, r, att=1.2, rel=1.5), fr(1380), 0.55)
    place(M, I.pad([D(48), D(52), D(57)], fr(1597 - 1533), 0.35, r, att=0.4), fr(1533), 0.45)
    # the bill: a plain little march resumes, then the deadpan tuba "bwomp" and the last chord
    t = fr(1600); k = 0
    while t < fr(1645):
        place(M, pan(I.pluck(D(pat[k % 8]), 0.5, r, dur=0.4), -0.3), t, 0.4); t += B / 2; k += 1
    place(M, st(I.brass(D(41), 0.45, 0.85, r, kind="tuba", fall=-2)), fr(BILL1), 0.7)
    place(M, st(I.brass(D(38), 0.9, 0.85, r, kind="tuba", fall=-5)), fr(BILL1) + 0.5, 0.7)
    place(M, st(I.brass(D(50), 1.3, 0.7, r, kind="horn")), fr(1717), 0.5)
    place(M, st(I.timpani(D(38), 0.8, r)), fr(1717), 0.6)
    place(M, st(I.cymbal(0.4, r)), fr(1717), 0.25)
    return M

# ---------------- mix ----------------
def limiter(x, ceil_db=-1.5, look=0.003, rel=0.08):
    c = dbg(ceil_db)
    n = x.shape[1]
    up = np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max(0)
    pk = np.pad(up, (0, max(0, 4 * n - len(up))))[: 4 * n].reshape(n, 4).max(1)
    g = np.minimum(1.0, c / np.maximum(pk, 1e-12))
    g = ndimage.minimum_filter1d(g, 2 * ns(look) + 1)
    # release: running minimum relaxed by a one-pole toward 1
    k = 1 - np.exp(-1 / (rel * SR))
    out = g.copy()
    for i in range(1, n):
        if out[i] > out[i - 1]: out[i] = out[i - 1] + (out[i] - out[i - 1]) * k if g[i] > out[i - 1] else g[i]
    out = ndimage.uniform_filter1d(out, 2 * ns(look) + 1)
    return x * np.minimum(out, g)

def main():
    v, vsr = read_wav(VOICE)
    if vsr != SR: v = signal.resample_poly(v, SR, vsr, axis=-1)
    v = st(v)[:, :N]
    if v.shape[1] < N: v = np.pad(v, ((0, 0), (0, N - v.shape[1])))
    m, s = music(), sfx()
    # room: a small hall on the music, a touch on the SFX
    m = 0.85 * m + 0.25 * convolve_st(m, make_ir(1.6, 3))[:, :N]
    s = 0.9 * s + 0.15 * convolve_st(s, make_ir(1.1, 5))[:, :N]
    # duck the music while the voice speaks (key = words.json)
    key = np.zeros(N)
    for w in WORDS: key[ns(w["s"]):ns(w["e"] + 0.05)] = 1
    key = ndimage.uniform_filter1d(ndimage.maximum_filter1d(key, ns(0.25)), ns(0.12))
    m *= dbg(-4.0 * key)
    s *= dbg(-3.0 * key)
    lv = integrated(v)
    m *= dbg((lv - 8.5) - integrated(m))
    s *= dbg((lv - 8.0) - integrated(s))
    x = v + m + s
    x *= dbg(-14.0 - integrated(x))
    x = limiter(x)
    write_wav(os.path.join(HERE, "mix.wav"), x)
    for n_, y in [("voice", v), ("music", m), ("sfx", s)]: write_wav(os.path.join(HERE, f"stem_{n_}.wav"), y)
    print(f"mix: {integrated(x):.1f} LUFS, true peak {true_peak(x):.2f} dBTP, {x.shape[1] / SR:.3f} s (voice {lv:.1f} LUFS)")

if __name__ == "__main__":
    main()
