"""Render the RoboLive overview video.

    python video/render.py            # all frames, then the mp4
    python video/render.py --frames 0,150,300   # a few stills for checking

Overlay frames come from overlay.html (window.render(t)) with a transparent background. The real-robot clips are cut
and sped up by ffmpeg from ~/bl61/workspace/robolive_demo per schedule.json, and the synthesised music is mixed in.
"""
import argparse, asyncio, json, os, subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
BUILD = HERE / "build"
FF = "/home/bl61/bl61/conda/envs/gameworld/bin/ffmpeg"
DEMO = Path.home() / "bl61/workspace/robolive_demo"
SCH = json.loads((HERE / "schedule.json").read_text())
FPS, DUR = SCH["fps"], SCH["duration"]


async def frames(idx, out, workers=16):
    from playwright.async_api import async_playwright
    html = (HERE / "overlay.html").read_text().replace("%SCHEDULE%", json.dumps(SCH))
    page_file = HERE / "_overlay_built.html"
    page_file.write_text(html)
    out.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])

        async def run(chunk):
            pg = await b.new_page(viewport={"width": 1920, "height": 1080})
            await pg.goto(page_file.as_uri(), wait_until="networkidle")
            await pg.evaluate("document.fonts.ready")
            for i in chunk:
                await pg.evaluate(f"render({i / FPS})")
                await pg.screenshot(path=str(out / f"f{i:05d}.png"), omit_background=True)
            await pg.close()

        chunks = [idx[k::workers] for k in range(workers)]
        await asyncio.gather(*(run(c) for c in chunks if c))
        await b.close()


def real_track():
    """Concatenate the sped-up real-robot parts into one 1920x1080 clip."""
    seg = []
    for k, tk in enumerate(SCH["real"]):
        for j, p in enumerate(tk["parts"]):
            o = BUILD / f"real_{k}_{j}.mp4"
            d = (p["to"] - p["from"]) / p["speed"]
            vf = (f"setpts=(PTS-STARTPTS)/{p['speed']},scale=1920:1080:force_original_aspect_ratio=increase,"
                  f"crop=1920:1080,fps={FPS},eq=contrast=1.04:saturation=1.08")
            subprocess.run([FF, "-loglevel", "error", "-y", "-ss", str(p["from"]), "-t", str(p["to"] - p["from"]),
                            "-i", str(DEMO / p["src"]), "-an", "-vf", vf, "-t", f"{d:.3f}", "-c:v", "libx264", "-crf", "16",
                            "-pix_fmt", "yuv420p", str(o)], check=True)
            seg.append(o)
    lst = BUILD / "real.txt"
    lst.write_text("".join(f"file '{s}'\n" for s in seg))
    subprocess.run([FF, "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy",
                    str(BUILD / "real.mp4")], check=True)


def compose(fdir):
    rs = SCH["real_start"]
    real_d = sum((p["to"] - p["from"]) / p["speed"] for tk in SCH["real"] for p in tk["parts"])
    out = HERE.parent / "assets/video/robolive_overview.mp4"
    fc = (f"color=white:s=1920x1080:r={FPS}:d={rs}[w0];"
          f"[1:v]fps={FPS},setpts=PTS-STARTPTS[rv];"
          f"color=white:s=1920x1080:r={FPS}:d={DUR - rs - real_d:.3f}[w1];"
          f"[w0][rv][w1]concat=n=3:v=1:a=0,format=yuv420p[bg];"
          f"[bg][0:v]overlay=0:0:format=auto,format=yuv420p[v]")
    subprocess.run([FF, "-loglevel", "error", "-y", "-framerate", str(FPS), "-i", str(fdir / "f%05d.png"),
                    "-i", str(BUILD / "real.mp4"), "-i", str(BUILD / "music.wav"),
                    "-filter_complex", fc, "-map", "[v]", "-map", "2:a", "-c:v", "libx264", "-preset", "slow", "-crf", "20",
                    "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-t", str(DUR), "-movflags", "+faststart",
                    str(out)], check=True)
    print(out)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--frames", default=None)
    a = ap.parse_args()
    if a.frames:
        idx = [int(x) for x in a.frames.split(",")]
        asyncio.run(frames(idx, BUILD / "stills", workers=len(idx)))
    else:
        BUILD.mkdir(exist_ok=True)
        real_track()
        asyncio.run(frames(list(range(FPS * DUR)), BUILD / "frames"))
        compose(BUILD / "frames")
