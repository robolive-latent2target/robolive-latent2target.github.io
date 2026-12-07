"""A 60 s royalty-free backing track for the RoboLive video, synthesised from scratch (120 BPM, Am F C G).

    python video/music.py out.wav
"""
import sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, lfilter

SR, BPM, DUR = 48000, 120, 60.0
BEAT = 60 / BPM
N = int(SR * DUR)
t_all = np.arange(N) / SR
rng = np.random.default_rng(7)


def note(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def lp(x, fc, order=2):
    b, a = butter(order, fc / (SR / 2), "low")
    return lfilter(b, a, x)


def hp(x, fc, order=2):
    b, a = butter(order, fc / (SR / 2), "high")
    return lfilter(b, a, x)


def env(n, a=0.005, d=0.2, s=0.0, r=0.05, hold=None):
    """Attack, exponential decay to sustain, release, over n samples."""
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * (s + (1 - s) * np.exp(-np.maximum(0, t - a) / max(d, 1e-4)))
    if hold is not None:
        rel = t > hold
        e[rel] *= np.exp(-(t[rel] - hold) / r)
    return e


def add(buf, x, start, gain=1.0):
    i = int(start * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(x))
    buf[i:j] += gain * x[: j - i]


L = np.zeros(N)
R = np.zeros(N)
side = np.ones(N)  # sidechain ducking from the kick

# chords per bar (2 s): Am, F, C, G  (MIDI roots and triads)
PROG = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [52, 55, 60]), (55, [55, 59, 62])]
bars = int(DUR / (4 * BEAT))

# sections: intro 0-5, build 5-19, groove 19-53, outro 53-60
def section(t):
    return "intro" if t < 5 else "build" if t < 19 else "groove" if t < 53 else "outro"

# ---------------------------------------------------------------- pad
for b in range(bars):
    t0 = b * 4 * BEAT
    root, tri = PROG[b % 4]
    n = int(4 * BEAT * SR) + int(0.4 * SR)
    tt = np.arange(n) / SR
    x = np.zeros(n)
    for m in tri:
        for det in (-0.12, 0.0, 0.11):
            f = note(m + 12) * 2 ** (det / 12)
            ph = rng.uniform(0, 2 * np.pi)
            x += 2 * ((tt * f + ph / (2 * np.pi)) % 1) - 1
    cutoff = 900 if section(t0) == "intro" else 1600 if section(t0) != "outro" else 1100
    x = lp(x, cutoff, 2) / 9
    e = np.minimum(1, tt / 0.6) * np.minimum(1, (tt[::-1]) / 0.4)
    g = 0.16 if section(t0) in ("intro", "outro") else 0.11
    add(L, x * e, t0, g)
    add(R, np.roll(x, 240) * e, t0, g)

# ---------------------------------------------------------------- drums
def kick():
    n = int(0.45 * SR)
    tt = np.arange(n) / SR
    f = 46 + 110 * np.exp(-tt / 0.035)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-tt / 0.16) + 0.25 * np.exp(-tt / 0.004) * rng.standard_normal(n) * 0.3


def snare():
    n = int(0.3 * SR)
    tt = np.arange(n) / SR
    noise = hp(rng.standard_normal(n), 1800) * np.exp(-tt / 0.07)
    body = np.sin(2 * np.pi * 185 * tt) * np.exp(-tt / 0.05)
    return 0.6 * noise + 0.5 * body


def hat(open_=False):
    n = int((0.25 if open_ else 0.06) * SR)
    tt = np.arange(n) / SR
    return hp(rng.standard_normal(n), 7000, 2) * np.exp(-tt / (0.08 if open_ else 0.018))


def clap():
    n = int(0.25 * SR)
    tt = np.arange(n) / SR
    x = hp(rng.standard_normal(n), 1200) * (np.exp(-tt / 0.012) + 0.6 * np.exp(-np.maximum(0, tt - 0.012) / 0.06) * (tt > 0.012))
    return x


K, S, H, HO, CL = kick(), snare(), hat(), hat(True), clap()
beats = int(DUR / BEAT)
for i in range(beats):
    t0 = i * BEAT
    sec = section(t0)
    if sec == "intro":
        if t0 > 3:  # riser handled below; a few soft hats
            add(L, H, t0, 0.05); add(R, H, t0 + BEAT / 2, 0.05)
        continue
    if sec == "outro" and t0 > 55.5:
        continue
    kick_on = sec in ("groove", "outro") or (sec == "build" and i % 2 == 0)
    if kick_on:
        add(L, K, t0, 0.85); add(R, K, t0, 0.85)
        d = np.ones(int(0.25 * SR))
        d *= 1 - 0.55 * np.exp(-np.arange(len(d)) / SR / 0.09)
        j = int(t0 * SR); side[j:j + len(d)] = np.minimum(side[j:j + len(d)], d[: max(0, min(len(d), N - j))])
    if i % 4 in (1, 3) and sec != "intro":
        add(L, S if sec == "groove" else CL, t0, 0.32); add(R, S if sec == "groove" else CL, t0, 0.32)
    for k in range(2 if sec == "build" else 4):
        tt = t0 + k * BEAT / (2 if sec == "build" else 4)
        g = 0.07 if k % 2 == 0 else 0.045
        add(L, H, tt, g * 0.8); add(R, H, tt, g)
    if sec == "groove" and i % 8 == 7:
        add(L, HO, t0 + BEAT / 2, 0.06); add(R, HO, t0 + BEAT / 2, 0.06)

# ---------------------------------------------------------------- bass (off-beat 8ths in groove)
for b in range(bars):
    t0 = b * 4 * BEAT
    if section(t0) in ("intro",) or t0 >= 55.5:
        continue
    root, _ = PROG[b % 4]
    f = note(root - 12)
    steps = 8
    for k in range(steps):
        if section(t0) == "build" and k % 2 == 1:
            continue
        st = t0 + k * BEAT / 2 + (BEAT / 4 if section(t0) == "groove" and k % 2 == 0 else 0)
        n = int(0.22 * SR)
        tt = np.arange(n) / SR
        x = 2 * ((tt * f) % 1) - 1 + 0.6 * np.sin(2 * np.pi * f / 2 * tt)
        x = lp(x, 520, 2) * env(n, 0.004, 0.12, 0.3, 0.04, hold=0.16)
        add(L, x, st, 0.32); add(R, x, st, 0.32)

# ---------------------------------------------------------------- pluck arpeggio (16ths) in the groove
arp_pat = [0, 1, 2, 1, 2, 0, 2, 1]
for b in range(bars):
    t0 = b * 4 * BEAT
    if section(t0) != "groove":
        continue
    _, tri = PROG[b % 4]
    for k in range(16):
        m = tri[arp_pat[k % 8]] + 24
        st = t0 + k * BEAT / 4
        n = int(0.25 * SR)
        tt = np.arange(n) / SR
        x = (2 * ((tt * note(m)) % 1) - 1)
        x = lp(x, 2600, 2) * env(n, 0.002, 0.09)
        pan = 0.5 + 0.35 * np.sin(k * 0.8)
        add(L, x, st, 0.09 * (1 - pan) * 2); add(R, x, st + 0.012, 0.09 * pan * 2)

# ---------------------------------------------------------------- riser into the build and the groove, and a final hit
for (a, b_) in [(3.2, 5.0), (17.0, 19.0), (51.0, 53.0)]:
    n = int((b_ - a) * SR)
    tt = np.arange(n) / SR
    noise = rng.standard_normal(n)
    x = np.zeros(n)  # a sweeping high-pass: filter in short blocks with a rising cutoff
    blk = int(0.05 * SR)
    for s0 in range(0, n, blk):
        x[s0:s0 + blk] = hp(noise[max(0, s0 - blk):s0 + blk], 400 + 6000 * s0 / n, 1)[-len(noise[s0:s0 + blk]):]
    x *= (tt / tt[-1]) ** 2
    add(L, x, a, 0.12); add(R, x, a, 0.12)
for tt_hit in (5.0, 19.0, 53.0):
    add(L, K, tt_hit, 0.5); add(R, K, tt_hit, 0.5)
    n = int(1.6 * SR); tt = np.arange(n) / SR
    crash = hp(rng.standard_normal(n), 5000) * np.exp(-tt / 0.5)
    add(L, crash, tt_hit, 0.08); add(R, crash, tt_hit, 0.08)

# ---------------------------------------------------------------- mix
L, R = L * (0.55 + 0.45 * side), R * (0.55 + 0.45 * side)
fade = np.minimum(1, t_all / 0.8) * np.clip((DUR - t_all) / 3.5, 0, 1)
L, R = L * fade, R * fade
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.2) / np.tanh(1.2)
mix *= 0.89 / np.max(np.abs(mix))
wavfile.write(sys.argv[1] if len(sys.argv) > 1 else "music.wav", SR, (mix * 32767).astype(np.int16))
print("ok", mix.shape)
