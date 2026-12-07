# RoboLive project page

Static site for "RoboLive: Real-Time Robot Manipulation with Vision Language Models through Latent Grounding".
Open `index.html` through any static server (`python -m http.server`), or publish with GitHub Pages from the repo root.

- `index.html`, `style.css`, `main.js`: the page. All numbers come from the arXiv version of the paper.
- `assets/video/`: the overview video and the real-robot clips (H.264, no audio except the overview).
- `video/`: how the overview video is made. `music.py` synthesises the backing track, `overlay.html` draws the motion
  graphics frame by frame, `schedule.json` lists the real-robot cuts, and `render.py` renders and composes it all.
