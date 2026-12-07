"""Render the RoboLive overview video.

    python video/render.py                      # all frames, then the mp4 and the poster
    python video/render.py --frames 0,150,300   # a few stills into build/stills for checking

overlay.html draws every frame with window.render(t), real-robot and sim footage included: the page lists the source
frames it needs (neededFrames), ffmpeg extracts exactly those as JPEGs into build/src, and the page draws them with
its zooms, splits and callouts. The synthesised music (music.py, timed from schedule.json) is muxed in at the end.
"""
import argparse, asyncio, json, shutil, subprocess
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
BUILD = HERE / "build"
FF = "/home/bl61/bl61/conda/envs/gameworld/bin/ffmpeg"
SCH = json.loads((HERE / "schedule.json").read_text())
FPS, DUR = SCH["fps"], SCH["duration"]
DIRS = {k: (Path(v).expanduser() if v.startswith("~") else ROOT / v) for k, v in SCH["dirs"].items()}


def page_file():
    html = (HERE / "overlay.html").read_text().replace("%SCHEDULE%", json.dumps(SCH))
    f = HERE / "_overlay_built.html"
    f.write_text(html)
    return f


def source_path(name):
    for d in DIRS.values():
        if (d / name).exists():
            return d / name
    raise FileNotFoundError(name)


def extract(need):
    """Decode each source once and keep only the frame indices the page asked for."""
    by_src = defaultdict(set)
    for src, idx in need:
        by_src[src].add(int(idx))
    for src, idxs in by_src.items():
        out = BUILD / "src" / Path(src).stem
        missing = sorted(i for i in idxs if not (out / f"{i}.jpg").exists())
        if not missing:
            continue
        # decode the span [first, last] of the frames we need, keep the needed ones, drop the rest
        tmp = out / "_tmp"
        shutil.rmtree(tmp, ignore_errors=True)
        tmp.mkdir(parents=True)
        lo, hi = missing[0], missing[-1]
        subprocess.run([FF, "-loglevel", "error", "-y", "-i", str(source_path(src)), "-an", "-vf",
                        f"select='between(n,{lo},{hi})'", "-fps_mode", "passthrough", "-q:v", "2",
                        "-start_number", str(lo), str(tmp / "%d.jpg")], check=True)
        for i in missing:
            (tmp / f"{i}.jpg").rename(out / f"{i}.jpg")
        shutil.rmtree(tmp)
        print(f"extracted {len(missing)} frames from {src}")


async def frames(idx, out, workers=16):
    from playwright.async_api import async_playwright
    pf = page_file()
    out.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox", "--allow-file-access-from-files"])
        pg = await b.new_page(viewport={"width": 1920, "height": 1080})
        await pg.goto(pf.as_uri(), wait_until="networkidle")
        extract(await pg.evaluate("neededFrames()"))
        await pg.close()

        async def run(chunk):
            pg = await b.new_page(viewport={"width": 1920, "height": 1080})
            await pg.goto(pf.as_uri(), wait_until="networkidle")
            await pg.evaluate("document.fonts.ready")
            for i in chunk:
                await pg.evaluate(f"render({i / FPS})")
                await pg.screenshot(path=str(out / f"f{i:05d}.jpg"), type="jpeg", quality=95)
            await pg.close()

        chunks = [idx[k::workers] for k in range(workers)]
        await asyncio.gather(*(run(c) for c in chunks if c))
        await b.close()


def compose(fdir):
    out = ROOT / "assets/video/robolive_overview.mp4"
    subprocess.run([FF, "-loglevel", "error", "-y", "-framerate", str(FPS), "-i", str(fdir / "f%05d.jpg"),
                    "-i", str(BUILD / "music.wav"), "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "slow",
                    "-crf", "21", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-t", str(DUR),
                    "-movflags", "+faststart", str(out)], check=True)
    poster = ROOT / "assets/img/film_poster.jpg"
    subprocess.run([FF, "-loglevel", "error", "-y", "-i", str(fdir / f"f{int(3.5 * FPS):05d}.jpg"), "-q:v", "3", str(poster)], check=True)
    print(out, poster)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--frames", default=None)
    a = ap.parse_args()
    BUILD.mkdir(exist_ok=True)
    if a.frames:
        idx = [int(x) for x in a.frames.split(",")]
        asyncio.run(frames(idx, BUILD / "stills", workers=min(16, len(idx))))
    else:
        shutil.rmtree(BUILD / "frames", ignore_errors=True)
        asyncio.run(frames(list(range(FPS * DUR)), BUILD / "frames"))
        compose(BUILD / "frames")
