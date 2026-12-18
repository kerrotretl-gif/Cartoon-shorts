#!/usr/bin/env python3
"""Narration for the cartoon shorts: script text -> voice.wav (48 kHz mono, 24-bit) + words.json.

Voice: Kokoro v1.0 (sherpa-onnx), one sentence at a time with the same voice and speed (one steady tone).
Text pre-pass: numbers are spelled out (years as "eighteen thirty-one"); words missing from Kokoro's lexicon are
built from a known stem (tourists = tourist + s) or phonemized by espeak-ng and mapped to Kokoro's symbols.
Those words are listed in OUT_DIR/lexicon-extra.txt. To fix a pronunciation, put a line "word p h o n e s" in
tools/lexicon-fix.txt (same symbols as lexicon-us-en.txt); it wins over everything else.
Word timings: Parakeet TDT 0.6B v2 (sherpa-onnx) token timestamps, aligned back onto the script's own words,
so words.json always spells the script exactly. Sentences where the recogniser heard something else are flagged
"CHECK". Hand-fix words.json afterwards if a beat needs it.

usage: python3 tools/voice.py SCRIPT.txt OUT_DIR [--voice am_michael] [--speed 1.0] [--gap 0.28]
               [--lead 0.15] [--length SECONDS]
SCRIPT.txt: one spoken sentence per line; blank lines and lines starting with # or > are ignored.
A line may start with "@voice[:speed[:gap]] " to speak it with another voice / speed / following gap (dialogue lines).
--length pads the wav with silence to exactly that many seconds (match the picture's TOTAL / FPS).
"""
import argparse, difflib, json, os, re, sys, wave
import numpy as np
from scipy.signal import resample_poly
import sherpa_onnx

HERE = os.path.dirname(os.path.abspath(__file__))
TTS_DIR = os.path.join(HERE, "models", "kokoro-multi-lang-v1_0")
ASR_DIR = os.path.join(HERE, "models", "sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8")
FIX = os.path.join(HERE, "lexicon-fix.txt")
VOICES = ("af_alloy,af_aoede,af_bella,af_heart,af_jessica,af_kore,af_nicole,af_nova,af_river,af_sarah,af_sky,am_adam,"
          "am_echo,am_eric,am_fenrir,am_liam,am_michael,am_onyx,am_puck,am_santa,bf_alice,bf_emma,bf_isabella,bf_lily,"
          "bm_daniel,bm_fable,bm_george,bm_lewis").split(",")
SR = 48000
WORD = re.compile(r"[A-Za-z]+(?:'[A-Za-z]+)*")

# ------------------------------------------------------------------ numbers
ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen " \
       "seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def cardinal(n):
    if n < 20:
        return ONES[n]
    if n < 100:
        return TENS[n // 10] + ("-" + ONES[n % 10] if n % 10 else "")
    if n < 1000:
        return ONES[n // 100] + " hundred" + (" and " + cardinal(n % 100) if n % 100 else "")
    for div, name in ((10 ** 9, "billion"), (10 ** 6, "million"), (1000, "thousand")):
        if n >= div:
            r = n % div
            return cardinal(n // div) + " " + name + ((" and " if r < 100 else " ") + cardinal(r) if r else "")


def year(n):
    if 2000 <= n <= 2009 or n % 1000 == 0:
        return cardinal(n)
    hi, lo = divmod(n, 100)
    return cardinal(hi) + (" hundred" if lo == 0 else (" oh " + ONES[lo] if lo < 10 else " " + cardinal(lo)))


def spell_numbers(text):
    def rep(m):
        s = m.group(0).replace(",", "")
        n = int(s)
        return year(n) if len(s) == 4 and 1100 <= n <= 2099 and "," not in m.group(0) else cardinal(n)
    return re.sub(r"\d{1,3}(?:,\d{3})+|\d+", rep, text)


# ------------------------------------------------------------------ lexicon
def load_lex(path):
    lex = {}
    if os.path.exists(path):
        for line in open(path, encoding="utf-8"):
            p = line.rstrip("\n").split(" ")
            if len(p) > 1 and p[0] not in lex:
                lex[p[0]] = p[1:]
    return lex


ESPEAK_TO_KOKORO = [("oʊ", "O"), ("aɪ", "I"), ("aʊ", "W"), ("ɔɪ", "Y"), ("eɪ", "A"), ("tʃ", "ʧ"), ("dʒ", "ʤ"),
                    ("ɚ", "əɹ"), ("ɜː", "ɜɹ"), ("ɹɹ", "ɹ"), ("ᵻ", "ɪ"), ("ː", ""), ("ɾ", "T")]


class Pronouncer:
    def __init__(self):
        self.lex = load_lex(os.path.join(TTS_DIR, "lexicon-us-en.txt"))
        self.fix = load_lex(FIX)
        self.tokens = {l.split(" ")[0] for l in open(os.path.join(TTS_DIR, "tokens.txt"), encoding="utf-8") if l.strip()}
        self.extra, self.esp = {}, None

    def espeak(self, w):
        if self.esp is None:
            import espeakng_loader
            from phonemizer.backend.espeak.wrapper import EspeakWrapper
            EspeakWrapper.set_library(espeakng_loader.get_library_path())
            EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
            from phonemizer.backend import EspeakBackend
            self.esp = EspeakBackend("en-us", preserve_punctuation=False, with_stress=True)
        ipa = self.esp.phonemize([w])[0].strip().replace(" ", "")
        for a, b in ESPEAK_TO_KOKORO:
            ipa = ipa.replace(a, b)
        return [c for c in ipa if c in self.tokens]

    def stem(self, w):
        voiceless = set("ptkfθ")
        for suf in ("'s", "s", "es", "ed", "d", "ing", "ly", "er"):
            if not w.endswith(suf):
                continue
            base = w[: -len(suf)]
            for b in (base, base + "e") if suf in ("ed", "ing", "er") else (base,):
                ph = self.lex.get(b)
                if not ph:
                    continue
                last = ph[-1]
                if suf in ("s", "'s", "es"):
                    add = ["ɪ", "z"] if last in "szʃʒʧʤ" else ["s"] if last in voiceless else ["z"]
                elif suf in ("ed", "d"):
                    add = ["ɪ", "d"] if last in "td" else ["t"] if last in voiceless or last in "sʃʧ" else ["d"]
                elif suf == "ing":
                    add = ["ɪ", "ŋ"]
                elif suf == "ly":
                    add = ["l", "i"]
                else:
                    add = ["ə", "ɹ"]
                return ph + add
        return None

    def prepare(self, line):
        """Spoken text for TTS; records phonemes for every word Kokoro's lexicon lacks."""
        spoken = spell_numbers(line)
        spoken = re.sub(r"(?<=[A-Za-z])-(?=[A-Za-z])", " ", spoken)
        for w in WORD.findall(spoken):
            k = w.lower()
            if k in self.fix:
                self.extra[k] = self.fix[k]
            elif k not in self.lex and k not in self.extra:
                ph = self.stem(k) or self.espeak(k)
                self.extra[k] = ph
                print(f"  new word: {k} -> {' '.join(ph)}", file=sys.stderr)
        return spoken


# ------------------------------------------------------------------ engines
def tts(extra_lex):
    p = lambda f: os.path.join(TTS_DIR, f)
    lexicons = ",".join([extra_lex, p("lexicon-us-en.txt"), p("lexicon-zh.txt")])
    cfg = sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
        kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(
            model=p("model.onnx"), voices=p("voices.bin"), tokens=p("tokens.txt"), data_dir=p("espeak-ng-data"),
            dict_dir=p("dict"), lexicon=lexicons, lang="en-us"),
        num_threads=os.cpu_count() or 4))
    return sherpa_onnx.OfflineTts(cfg)


def asr():
    p = lambda f: os.path.join(ASR_DIR, f)
    return sherpa_onnx.OfflineRecognizer.from_transducer(
        encoder=p("encoder.int8.onnx"), decoder=p("decoder.int8.onnx"), joiner=p("joiner.int8.onnx"),
        tokens=p("tokens.txt"), model_type="nemo_transducer", num_threads=os.cpu_count() or 4)


norm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())


def recognise(rec, audio16, offset):
    """Parakeet words with start times (s) from token timestamps; '▁'/' ' starts a new word."""
    st = rec.create_stream()
    st.accept_waveform(16000, audio16.astype(np.float32))
    rec.decode_stream(st)
    r = st.result
    out = []
    for tok, t in zip(r.tokens, r.timestamps):
        if tok.startswith(("▁", " ")) or not out:
            out.append([tok.lstrip("▁ "), offset + t])
        else:
            out[-1][0] += tok
    words = []
    for w, t in out:  # the recogniser writes numbers as digits ("74"): spell them like the script
        for sw in (WORD.findall(re.sub(r"-", " ", spell_numbers(w))) if re.search(r"\d", w) else [w]):
            if norm(sw):
                words.append([sw, t])
    return words


def align(line, heard, s_start, s_end):
    """Times for the script words of one sentence. Each script word is expanded to its spoken words
    (1831 -> eighteen thirty one), those are matched to what the recogniser heard, and unmatched spoken words are
    interpolated by letter count between their known neighbours."""
    script_words = line.split()
    spoken, owner = [], []
    for i, w in enumerate(script_words):
        for sw in WORD.findall(re.sub(r"(?<=[A-Za-z])-(?=[A-Za-z])", " ", spell_numbers(w))) or [w]:
            spoken.append(norm(sw)); owner.append(i)
    starts = [None] * len(spoken)
    for blk in difflib.SequenceMatcher(None, spoken, [norm(h[0]) for h in heard], autojunk=False).get_matching_blocks():
        for k in range(blk.size):
            starts[blk.a + k] = heard[blk.b + k][1]
    anchors = [(-1, s_start)] + [(i, s) for i, s in enumerate(starts) if s is not None] + [(len(spoken), s_end)]
    for (i0, t0), (i1, t1) in zip(anchors, anchors[1:]):
        gap = list(range(i0 + 1, i1))
        if gap:
            lens = np.array([max(1, len(spoken[i])) for i in gap], float)
            lo = t0 if i0 < 0 else t0 + 0.12
            for i, t in zip(gap, lo + (t1 - lo) * np.concatenate([[0], np.cumsum(lens)[:-1]]) / lens.sum()):
                starts[i] = float(t)
    first = {}
    for j, i in enumerate(owner):
        first.setdefault(i, starts[j])
    words = []
    for i, w in enumerate(script_words):
        s = first[i]
        e = first[i + 1] - 0.02 if i + 1 < len(script_words) else s_end
        words.append({"w": w, "s": round(s, 3), "e": round(max(s + 0.06, e), 3)})
    return words, difflib.SequenceMatcher(None, spoken, [norm(h[0]) for h in heard]).ratio()


def speech_end(x, sr, thr_db=-42):
    """Last sample above threshold (trims Kokoro's tail silence)."""
    k = max(1, int(sr * 0.01))
    env = np.convolve(np.abs(x), np.ones(k) / k, "same")
    idx = np.nonzero(env > 10 ** (thr_db / 20))[0]
    return (idx[-1] + 1) if len(idx) else len(x)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("script"); ap.add_argument("out")
    ap.add_argument("--voice", default="am_michael", choices=VOICES)
    ap.add_argument("--speed", type=float, default=1.0)
    ap.add_argument("--gap", type=float, default=0.28, help="silence between sentences (s)")
    ap.add_argument("--lead", type=float, default=0.15, help="silence before the first word (s)")
    ap.add_argument("--length", type=float, default=None, help="pad to exactly this many seconds")
    a = ap.parse_args()
    lines = [l.strip() for l in open(a.script, encoding="utf-8")]
    lines = [l for l in lines if l and not l.startswith(("#", ">"))]
    over = []
    for k, l in enumerate(lines):
        o = {}
        if l.startswith("@"):
            head, l = l.split(None, 1)
            parts = head[1:].split(":")
            if parts[0] not in VOICES:
                sys.exit(f"unknown voice {parts[0]}")
            o["sid"] = VOICES.index(parts[0])
            if len(parts) > 1 and parts[1]: o["speed"] = float(parts[1])
            if len(parts) > 2 and parts[2]: o["gap"] = float(parts[2])
        lines[k] = l; over.append(o)
    os.makedirs(a.out, exist_ok=True)

    pr = Pronouncer()
    spoken_lines = [pr.prepare(l) for l in lines]
    extra_path = os.path.join(os.path.abspath(a.out), "lexicon-extra.txt")
    with open(extra_path, "w", encoding="utf-8") as f:
        for k, ph in sorted(pr.extra.items()):
            f.write(k + " " + " ".join(ph) + "\n")
    engine, rec = tts(extra_path), asr()
    sid = VOICES.index(a.voice)
    chunks, sent_spans = [np.zeros(int(SR * a.lead))], []
    t = a.lead
    for line, spoken, o in zip(lines, spoken_lines, over):
        g = engine.generate(spoken, sid=o.get("sid", sid), speed=o.get("speed", a.speed))
        x = np.asarray(g.samples, np.float64)
        if not len(x):
            sys.exit(f"TTS produced no audio for: {spoken}")
        x = x[: speech_end(x, g.sample_rate) + int(g.sample_rate * 0.04)]
        x48 = resample_poly(x, SR, g.sample_rate)
        sent_spans.append((line, t, t + len(x48) / SR, x))
        gap = o.get("gap", a.gap)
        chunks += [x48, np.zeros(int(SR * gap))]
        t += len(x48) / SR + gap
        print(f"  {t:6.2f}s  {line[:70]}", file=sys.stderr)
    v = np.concatenate(chunks)
    if a.length:
        n = int(round(a.length * SR))
        if len(v) > n:
            sys.exit(f"voice is {len(v)/SR:.2f}s, longer than --length {a.length}s: shorten the script or raise --speed")
        v = np.pad(v, (0, n - len(v)))
    v *= 10 ** (-1.0 / 20) / max(1e-9, np.abs(v).max())  # peak -1 dBFS, gain only

    words, flagged = [], 0
    for line, s0, s1, x in sent_spans:
        heard = recognise(rec, resample_poly(x, 16000, engine.sample_rate), s0)
        ws, ratio = align(line, heard, s0, s1)
        if ratio < 0.9:
            flagged += 1
            print(f"  CHECK ({ratio:.2f} match) script: {line}\n                    heard: {' '.join(h[0] for h in heard)}",
                  file=sys.stderr)
        words += ws

    with wave.open(os.path.join(a.out, "voice.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(3); w.setframerate(SR)
        i = np.clip(np.round(v * (1 << 23)), -(1 << 23), (1 << 23) - 1).astype("<i4")
        w.writeframes(i.view(np.uint8).reshape(-1, 4)[:, :3].tobytes())
    json.dump(words, open(os.path.join(a.out, "words.json"), "w", encoding="utf-8"), indent=0)
    speech = t - a.gap - a.lead
    print(f"voice.wav {len(v)/SR:.2f}s (speech {speech:.2f}s), {len(words)} words, {len(words)/speech:.2f} words/s, "
          f"{len(pr.extra)} new words, {flagged} sentences to check -> {a.out}")


if __name__ == "__main__":
    main()
