#!/usr/bin/env python3
"""Cue sheet for the shot plan: every word of words.json with its start/end frame, sentence by sentence.
The skill times every visual reaction 0-3 frames before its word: use the "react" column for SHOTS / CAMS / KICKS.
usage: python3 tools/wordframes.py voice/words.json [--fps 30] [--md out.md]
"""
import argparse, json

ap = argparse.ArgumentParser()
ap.add_argument("words"); ap.add_argument("--fps", type=float, default=30); ap.add_argument("--md")
a = ap.parse_args()
W = json.load(open(a.words, encoding="utf-8"))
f = lambda t: int(round(t * a.fps))
L = ["| # | word | start s | frame | react (-2 f) | end frame |", "|---|---|---|---|---|---|"]
sent_start = True
for i, w in enumerate(W):
    if sent_start:
        L.append(f"| | **sentence at {w['s']:.2f} s / frame {f(w['s'])}** | | | | |")
    L.append(f"| {i} | {w['w']} | {w['s']:.2f} | {f(w['s'])} | {max(0, f(w['s']) - 2)} | {f(w['e'])} |")
    sent_start = w["w"].endswith((".", "?", "!"))
L.append(f"\nlast word ends {W[-1]['e']:.2f} s = frame {f(W[-1]['e'])}")
text = "\n".join(L)
if a.md:
    open(a.md, "w", encoding="utf-8").write(text + "\n")
print(text)
