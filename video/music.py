"""A 60 s backing track for the RoboLive video, synthesised from scratch (120 BPM, A minor: Am F C G).

    python video/music.py out.wav

Every hit is timed from schedule.json: scene changes get an impact, task changes in the real-robot section get a
crash, every other cut gets a short whoosh, the LIBERO-PRO budget steps get a rising blip, and the counters on the
results card get a bell. Bars start at 1 s (a one-second pickup), so all scene changes land on a downbeat.
"""
import json, sys
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, lfilter, fftconvolve

HERE = Path(__file__).resolve().parent
SCH = json.loads((HERE / "schedule.json").read_text())
SR, BEAT, DUR = 48000, SCH["beat"], float(SCH["duration"])
BAR0 = 1.0                                  # first downbeat
N = int(SR * DUR)
rng = np.random.default_rng(7)
SCENE = {n: (a, b) for n, a, b in SCH["scenes"]}

# cut times in the real-robot section, from the beat grid
cuts, task_changes, t, prev = [], [], SCENE["real"][0], None
for sh in SCH["real"]:
    task = sh["panels"][0]["task"] if sh["layout"] not in ("grid", "mosaic") else sh["layout"]
    (task_changes if task != prev else cuts).append(t)
    prev, t = task, t + sh["beats"] * BEAT
task_changes = [x for x in task_changes if x > SCENE["real"][0]]
race_steps = [19.5 + k * BEAT for k in range(8)]           # overlay.html RACE0
counters = [SCENE["end"][0] + .5 + i * BEAT for i in range(4)]
END_CARD = 57.0
MOVING = 23.9


def note(m): return 440.0 * 2 ** ((m - 69) / 12)
def lp(x, fc, o=2): b, a = butter(o, fc / (SR / 2), "low"); return lfilter(b, a, x)
def hp(x, fc, o=2): b, a = butter(o, fc / (SR / 2), "high"); return lfilter(b, a, x)
def tt(d): return np.arange(int(d * SR)) / SR
def saw(f, x): return 2 * ((x * f) % 1) - 1


class Bus:
    def __init__(self): self.L, self.R = np.zeros(N), np.zeros(N)
    def add(self, x, start, gain=1.0, pan=0.0):
        i = int(round(start * SR))
        if i >= N or i + len(x) <= 0: return
        if i < 0: x, i = x[-i:], 0
        j = min(N, i + len(x)); x = x[: j - i] * gain
        self.L[i:j] += x * np.sqrt(.5 * (1 - pan)) * 1.414; self.R[i:j] += x * np.sqrt(.5 * (1 + pan)) * 1.414


drums, bass, pad, arp, fx, send = Bus(), Bus(), Bus(), Bus(), Bus(), Bus()


def sec(x):
    for n, (a, b) in SCENE.items():
        if a <= x < b: return n
    return "end"


# ---------------------------------------------------------------- instruments
def kick(g=1.0):
    x = tt(.45); f = 45 + 120 * np.exp(-x / .03)
    return g * (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x / .17) + .3 * hp(rng.standard_normal(len(x)), 3000) * np.exp(-x / .003))
def snare():
    x = tt(.3); return .55 * hp(rng.standard_normal(len(x)), 1500) * np.exp(-x / .08) + .5 * np.sin(2 * np.pi * 190 * x) * np.exp(-x / .045)
def clap():
    x = tt(.3); n = hp(rng.standard_normal(len(x)), 1100)
    e = sum(np.exp(-np.maximum(0, x - d) / .007) * (x >= d) for d in (0, .011, .022)) + .8 * np.exp(-np.maximum(0, x - .03) / .09) * (x > .03)
    return .5 * n * e
def hat(open_=False):
    x = tt(.3 if open_ else .05); return hp(rng.standard_normal(len(x)), 8000, 2) * np.exp(-x / (.09 if open_ else .014))
def tick():
    x = tt(.08); return np.sin(2 * np.pi * 1850 * x) * np.exp(-x / .012) + .4 * np.sin(2 * np.pi * 3700 * x) * np.exp(-x / .006)
def crash(d=1.8):
    x = tt(d); n = hp(rng.standard_normal(len(x)), 4500); return n * np.exp(-x / .55)
def boom():
    x = tt(1.2); f = 32 + 70 * np.exp(-x / .08); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x / .5)
def whoosh(d=.28):
    x = tt(d); n = rng.standard_normal(len(x)); y = np.zeros_like(n); blk = 480
    for s0 in range(0, len(n), blk):
        f = 800 + 7000 * (s0 / len(n)) ** 2; seg = hp(n[max(0, s0 - blk):s0 + blk], f, 1); y[s0:s0 + blk] = seg[-len(n[s0:s0 + blk]):]
    return y * np.sin(np.pi * x / d) ** 2
def riser(d):
    x = tt(d); n = rng.standard_normal(len(x)); y = np.zeros_like(n); blk = 1200
    for s0 in range(0, len(n), blk):
        f = 300 + 7000 * (s0 / len(n)) ** 2; seg = hp(n[max(0, s0 - blk):s0 + blk], f, 1); y[s0:s0 + blk] = seg[-len(n[s0:s0 + blk]):]
    return y * (x / d) ** 2.5
def pluck(m, d=.35, cut=3000):
    x = tt(d); y = saw(note(m), x) + .5 * saw(note(m) * 1.005, x); return lp(y, cut) * np.exp(-x / (d / 3.5)) * np.minimum(1, x / .002)
def bell(m):
    x = tt(1.6); f = note(m)
    return (np.sin(2 * np.pi * f * x) + .5 * np.sin(2 * np.pi * f * 2.76 * x) * np.exp(-x / .2) + .25 * np.sin(2 * np.pi * f * 5.4 * x) * np.exp(-x / .08)) * np.exp(-x / .5)


PROG = [(57, [57, 60, 64, 71]), (53, [53, 57, 60, 64]), (48, [48, 52, 55, 62]), (55, [55, 59, 62, 67])]
def chord_at(x): return PROG[int(max(0, x - BAR0) // (4 * BEAT)) % 4]

# ---------------------------------------------------------------- pad (one chord per bar)
for b in range(-1, int((DUR - BAR0) / (4 * BEAT)) + 1):
    t0 = BAR0 + b * 4 * BEAT; d = 4 * BEAT + .5
    if t0 >= END_CARD: break
    _, tri = PROG[b % 4]; x = tt(d); y = np.zeros_like(x)
    for m in tri:
        for det in (-.1, 0, .09):
            y += saw(note(m + 12) * 2 ** (det / 12), x + rng.uniform(0, 1))
    s = sec(max(t0, 0))
    cut = {"title": 900, "problem": 700, "method": 1300, "sim": 1700, "real": 2200, "end": 1500}[s]
    y = hp(lp(y, cut), 180) / 12 * np.minimum(1, x / .5) * np.minimum(1, (d - x) / .45)
    g = {"title": .5, "problem": .45, "method": .4, "sim": .32, "real": .3, "end": .4}[s]
    pad.add(y, t0, g, -.25); pad.add(np.roll(y, 300), t0, g, .25)
# final chord under the end card
x = tt(DUR - END_CARD); y = np.zeros_like(x)
for m in [45, 57, 60, 64, 71, 76]:
    for det in (-.08, 0, .07): y += saw(note(m) * 2 ** (det / 12), x + rng.uniform(0, 1))
y = hp(lp(y, 1600), 120) / 14 * np.minimum(1, x / .05) * np.exp(-x / 2.2)
pad.add(y, END_CARD, .7, -.2); pad.add(np.roll(y, 400), END_CARD, .7, .2)

# ---------------------------------------------------------------- drums
kicks = []
for i in range(int((DUR - BAR0) / BEAT)):
    x = BAR0 + i * BEAT; s = sec(x); pos = i % 4
    if x >= END_CARD: break
    k = (s == "problem" and pos in (0, 2)) or (s == "method" and (x >= 15 or pos in (0, 2))) or s in ("sim", "real") \
        or (s == "end" and pos in (0, 2))
    if k: drums.add(kick(), x, .9); kicks.append(x)
    if s in ("method", "sim", "real") and pos in (1, 3) and x >= 13:
        drums.add(clap() if s != "real" else snare(), x, .38); send.add(clap() if s != "real" else snare(), x, .12)
    if s == "problem": drums.add(tick(), x, .12, .3)
    if s in ("title",) and x >= 3: drums.add(hat(), x + BEAT / 2, .05, .3)
    if s in ("method", "sim", "real", "end"):
        sub = 4 if s in ("real", "sim") else 2
        for q in range(sub):
            drums.add(hat(), x + q * BEAT / sub, (.07 if q % 2 == 0 else .045) * (.6 if s == "end" else 1), .35 * (1 if q % 2 else -1))
    if s == "real" and pos == 3: drums.add(hat(True), x + BEAT / 2, .06, -.3)
# snare roll into the results card
for q in range(16):
    x = SCENE["end"][0] - 1 + q * BEAT / 8; drums.add(snare(), x, .08 + .22 * q / 16, .1)

# ---------------------------------------------------------------- bass
for i in range(int((DUR - BAR0) / (BEAT / 2))):
    x = BAR0 + i * BEAT / 2; s = sec(x)
    if x >= END_CARD or s == "title": continue
    root, _ = chord_at(x); f = note(root - 12)
    if s == "problem":
        if i % 8: continue
        y = tt(1.9); v = lp(saw(f, y) + .7 * np.sin(2 * np.pi * f / 2 * y), 300) * np.minimum(1, y / .02) * np.exp(-y / 1.2); bass.add(v, x, .32); continue
    if s == "method" and x < 15 and i % 2: continue
    if s in ("sim", "real") and i % 2 == 0: continue        # off-beat eighths
    y = tt(.22); v = lp(saw(f, y) + .7 * np.sin(2 * np.pi * f / 2 * y), 420) * np.minimum(1, y / .004) * np.exp(-y / .14)
    bass.add(v, x, .36 if s != "end" else .28)

# ---------------------------------------------------------------- arpeggio (16ths), filter opening through the method scene
pat = [0, 1, 2, 3, 2, 1, 2, 3]
for i in range(int((DUR - BAR0) / (BEAT / 4))):
    x = BAR0 + i * BEAT / 4; s = sec(x)
    if x >= END_CARD or s in ("title", "problem"): continue
    if s == "end" and i % 2: continue
    _, tri = chord_at(x); m = tri[pat[i % 8]] + 12
    cut = 600 + 2400 * np.clip((x - 11) / 8, 0, 1) if s == "method" else 3200
    y = hp(pluck(m, .22, cut), 350); pan = .55 * np.sin(i * .9)
    g = .1 if s == "real" else .08
    arp.add(y, x, g, pan); send.add(y, x, g * .5, -pan)
    arp.add(y, x + .75 * BEAT, g * .3, -pan)                 # dotted-eighth echo

# ---------------------------------------------------------------- intro motif and title hit
for k, m in enumerate([69, 72, 76, 74]):
    y = pluck(m + 12, .9, 2600); arp.add(y, 1.0 + k * 2 * BEAT, .14, .2 * (-1) ** k); send.add(y, 1.0 + k * 2 * BEAT, .14)
fx.add(riser(1.0)[::-1][::-1], 0.0, .10)

# ---------------------------------------------------------------- hits from the schedule
def impact(x, g=1.0):
    drums.add(kick(), x, .7 * g); fx.add(boom(), x, .55 * g); fx.add(crash(), x, .14 * g, -.2); fx.add(crash(), x + .01, .14 * g, .2)
    send.add(crash(), x, .1 * g)
for n, (a, b) in SCENE.items():
    if a > 0:
        fx.add(riser(1.5), a - 1.5, .07); impact(a, 1.0 if n in ("real", "end", "sim") else .8)
impact(BAR0, .75)
impact(MOVING, .55)
for x in task_changes:
    impact(x, .6); fx.add(whoosh(.3), x - .3, .16)
for x in cuts:
    fx.add(whoosh(.22), x - .22, .12, .3 * rng.choice([-1, 1])); drums.add(tick(), x, .05)
pent = [69, 72, 74, 76, 79, 81, 84, 86]
for k, x in enumerate(race_steps):
    y = pluck(pent[k] + 12, .3, 4000); fx.add(y, x, .16, .3 * (-1) ** k); send.add(y, x, .1)
for k, x in enumerate(counters):
    y = bell([81, 84, 88, 93][k]); fx.add(y, x, .12, .25 * (-1) ** k); send.add(y, x, .12)
impact(END_CARD, .9)
y = bell(69); fx.add(y, END_CARD, .14); send.add(y, END_CARD, .2)

# ---------------------------------------------------------------- reverb, ducking, master
x = tt(2.4); irL = lp(rng.standard_normal(len(x)), 6000) * np.exp(-x / .55); irR = lp(rng.standard_normal(len(x)), 6000) * np.exp(-x / .55)
irL, irR = irL / np.sqrt((irL ** 2).sum()), irR / np.sqrt((irR ** 2).sum())
revL, revR = fftconvolve(send.L, irL)[:N], fftconvolve(send.R, irR)[:N]

duck = np.ones(N)
for k in kicks:
    i = int(k * SR); d = 1 - .5 * np.exp(-np.arange(int(.3 * SR)) / SR / .08); j = min(N, i + len(d)); duck[i:j] = np.minimum(duck[i:j], d[: j - i])

L = drums.L + bass.L * duck + (pad.L + arp.L) * duck + fx.L + .5 * revL * duck
R = drums.R + bass.R * duck + (pad.R + arp.R) * duck + fx.R + .5 * revR * duck
L, R = hp(L, 30), hp(R, 30)
ta = np.arange(N) / SR
fade = np.minimum(1, ta / .05) * np.clip((DUR - ta) / 1.2, 0, 1)
mix = np.stack([L * fade, R * fade], 1)
mix /= np.sqrt(np.mean(mix ** 2)) * 6.5                    # set the level, then soft-limit the peaks
mix = np.tanh(mix * 1.1) / 1.1
mix *= 0.93 / np.max(np.abs(mix))
out = sys.argv[1] if len(sys.argv) > 1 else str(HERE / "build/music.wav")
wavfile.write(out, SR, (mix * 32767).astype(np.int16))
print("ok", out, "cuts", cuts, "task changes", task_changes)
