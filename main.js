/* RoboLive project page. All numbers come from the paper (arXiv version). */
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const C = { blue: '#2f5d8f', navy: '#1f3550', orange: '#e0662f', green: '#2f8a62', live: '#ff4d2e', line: '#e6e9ef', grey: '#b9c3d1' }

/* ------------------------------------------------------------------ data */
const BUDGETS = [10, 20, 50, 100, 200, 300, 400, 500]
const METHODS = [
  { name: 'RoboLive (ours)', ours: true, sr: [11.1, 69.0, 80.2, 82.3, 83.0, 83.6, 84.0, 84.1], idle: 5.5, tok: 1.4e3, c: C.blue },
  { name: 'CaPtain', sr: [0, 0, 0, 46.3, 75.7, 76.0, 78.3, 78.0], idle: 47.3, tok: 8.5e3, c: '#c0663f' },
  { name: 'MotorMind', sr: [0, 0, 0, 0.7, 35.7, 49.3, null, 58.0], idle: 207.3, tok: 35.7e3, c: '#6d6a9c' },
  { name: 'OpenRUA, Gemini', sr: [0, 0, 0, 0, 0.3, 10.3, 41.3, 59.0], idle: 345.0, tok: 49.2e3, c: '#4f9474' },
  { name: 'AgenticRoboRL', sr: [0, 0, 0, 5.3, 25.7, 40.3, 47.7, 52.3], idle: 206.0, tok: 35.4e3, c: '#c39433' },
  { name: 'OpenRUA, Qwen', sr: [0, 0, 0, 0, 0, 0, 0, 0], idle: null, tok: null, c: '#b07790' },
]
const GROUND = [ // median error mm, <4 cm %, right instance %, s per read
  { n: 'Latent2Target probe', ours: true, err: 21, hit: 90, inst: 90, time: 0.19 },
  { n: 'Attention, linear probe', err: 34, hit: 62, inst: 76, time: null },
  { n: 'Attention, map weights', err: 51, hit: 38, inst: 67, time: null },
  { n: 'Heads picked with labels', err: 49, hit: 40, inst: 66, time: null },
  { n: 'Box decoded as text', err: 36, hit: 61, inst: 82, time: 3.3 },
  { n: 'Point decoded as JSON', err: 40, hit: 50, inst: 87, time: 0.48 },
  { n: 'Raw attention peak', err: 92, hit: 15, inst: 67, time: 0.17 },
  { n: 'VLM-assisted SAM 3', err: 37, hit: 19, inst: 20, time: 0.06 },
]
const REAL = [ // [succ, exec s, wall s] for MotorMind, ASPIRE, RoboLive
  { t: 'Cube to bowl', mm: [5, 231.2, 337.3], as: [4, 36.3, 101.4], rl: [5, 28.1, 37.3] },
  { t: 'Battery into box', mm: [5, 267.1, 298.4], as: [4, 46.9, 115.4], rl: [4, 34.1, 38.2] },
  { t: 'Pushing', mm: [5, 67.4, 101.0], as: [0, null, null], rl: [5, 12.3, 15.2] },
  { t: 'Stacking', mm: [5, 159.0, 348.0], as: [4, 60.4, 165.6], rl: [5, 26.7, 28.3] },
  { t: 'Rotation 180°', mm: [5, 100.7, 177.6], as: [1, 42.8, 106.6], rl: [5, 11.2, 13.4] },
]
const HEAT = {
  cols: ['Spatial', 'Object', 'Goal', 'Base', 'Pert.', 'Lan', 'Object', 'Swap', 'Task'],
  groups: [['Suite family', 3], ['Base vs. perturbed', 2], ['Perturbation', 4]],
  rows: [
    ['OpenRUA (Qwen)', 0, 0, 0, 0, 0, 0, 0, 0, 0],
    ['OpenRUA (Gemini)', 0, 0, 0, 0, 0, 0, 0, 0, 0],
    ['AgenticRoboRL', 0.0, 7.0, 9.0, 6.7, 5.0, 5.0, 1.7, 10.0, 3.3],
    ['CaPtain', 32.0, 65.0, 42.0, 55.0, 44.2, 51.7, 35.0, 40.0, 50.0],
    ['RoboLive (ours)', 86.0, 87.0, 74.0, 86.1, 81.4, 81.7, 77.8, 83.9, 82.2],
  ],
}
const TASKS = [
  { k: 'cube', title: 'Put the blue cube in the bowl', text: 'Five distractors on the table. Someone moves the cube twice while the arm is reaching for it.',
    m: [[0, 'start'], [9, 'a hand moves the cube'], [15, 'the arm re-targets'], [27, 'moved again by hand'], [33, 'grasped'], [45.5, 'in the bowl']] },
  { k: 'corn', title: 'Put the corn in the bowl', text: 'The corn is taken away twice and put down somewhere else. Grounding reads it again within a fraction of a second.',
    m: [[0, 'start'], [6, 'a hand moves the corn'], [18, 'reach'], [24, 'a hand moves it again'], [39, 'grasped'], [50, 'in the bowl']] },
  { k: 'push', title: 'Push the battery', text: 'One push block among distractors: cube, corn, bowl, apple, and the T block.',
    m: [[0, 'start'], [18, 'reach'], [21, 'pushing'], [30, 'done']] },
  { k: 'rotate', title: 'Rotate the T block', text: 'One turn block on a flat, symmetric object that a box detector struggles to orient.',
    m: [[0, 'start'], [12, 'reach'], [24, 'turning'], [31, 'rotated']] },
  { k: 'point', title: 'Point the end of the T block toward the battery', text: 'Relational goal. Someone moves the battery mid-task and the arm re-aims.',
    m: [[0, 'start'], [12, 'reach'], [21.5, 'a hand moves the battery'], [36, 'pointing']] },
]

/* ------------------------------------------------------------------ helpers */
const fmt = (v, d = 1) => v == null ? '–' : v.toFixed(d)
const logPos = t => (Math.log10(t) - 1) / (Math.log10(500) - 1)
const posToT = p => 10 ** (1 + p * (Math.log10(500) - 1))
function srAt(sr, t) { // interpolate on log time between measured budgets, skipping missing points
  const pts = BUDGETS.map((b, i) => [b, sr[i]]).filter(p => p[1] != null)
  if (t <= pts[0][0]) return pts[0][1] * Math.max(0, (t - 0) / pts[0][0]) ** 3
  for (let i = 1; i < pts.length; i++) {
    const [b0, v0] = pts[i - 1], [b1, v1] = pts[i]
    if (t <= b1) { const f = (Math.log10(t) - Math.log10(b0)) / (Math.log10(b1) - Math.log10(b0)); return v0 + (v1 - v0) * f }
  }
  return pts[pts.length - 1][1]
}
function dpr(cv) {
  const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1)
  cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d)
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return [g, r.width, r.height]
}
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e }
const SVGNS = 'http://www.w3.org/2000/svg'
const sv = (tag, attrs = {}, parent) => { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e }
const hoverable = matchMedia('(hover: hover) and (pointer: fine)').matches
// validated categorical palette (fixed order, entity keeps its colour)
const PAL = ['#2a5fa8', '#d0612b', '#7058b8', '#2e9a68', '#b8860b', '#c2577f']
METHODS.forEach((m, i) => (m.c = PAL[i]))
const getJSON = u => fetch(u).then(r => r.json())

// run an animation loop only while its element is on screen and the tab is visible
function liveLoop(target, frame) {
  let vis = false, raf = null
  const tick = now => { frame(now); raf = vis && !document.hidden && !reduced ? requestAnimationFrame(tick) : null }
  const kick = () => { if (!raf && vis && !document.hidden) raf = requestAnimationFrame(tick) }
  new IntersectionObserver(es => { vis = es[0].isIntersecting; kick() }).observe(target)
  document.addEventListener('visibilitychange', kick)
  return kick
}
// play muted videos only while they are in view
const inView = new IntersectionObserver(es => es.forEach(e => {
  const v = e.target
  if (e.isIntersecting && e.intersectionRatio > .45 && !reduced) { if (!v.src && v.dataset.src) v.src = v.dataset.src; v.play().then(() => v.classList.add('on')).catch(() => {}) }
  else v.pause()
}), { threshold: [0, .45, .8] })

/* ------------------------------------------------------------------ 20 Hz page clock, nav, progress */
let ticks = 0
setInterval(() => {
  ticks++
  $('#navTick').textContent = String(ticks).padStart(4, '0')
  $('#footTick').textContent = ticks.toLocaleString()
}, 50)
const onScroll = () => {
  $('#nav').classList.toggle('scrolled', scrollY > 10)
  const h = document.documentElement.scrollHeight - innerHeight
  $('#progress').style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`
}
addEventListener('scroll', onScroll, { passive: true }); onScroll()

/* ------------------------------------------------------------------ reveal + counters */
$$('.stats .stat, .duo > .card').forEach((c, i) => c.style.setProperty('--d', (i % 5) * .08 + 's'))
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return
  e.target.classList.add('in'); io.unobserve(e.target)
  setTimeout(() => e.target.style.removeProperty('--d'), 900)
  e.target.dispatchEvent(new CustomEvent('reveal'))
}), { threshold: .12 })
$$('.reveal').forEach(r => io.observe(r))
$$('.count').forEach(c => {
  const to = +c.dataset.to, dec = +(c.dataset.dec || 0), pre = c.dataset.prefix || ''
  if (reduced) return
  c.closest('.reveal').addEventListener('reveal', () => {
    const t0 = performance.now(), dur = 1400
    const step = now => {
      const f = Math.min(1, (now - t0) / dur), e = 1 - (1 - f) ** 3
      c.innerHTML = pre + (to * e).toFixed(dec)
      if (f < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  })
})

/* ------------------------------------------------------------------ scroll spy */
const spy = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) $$('.nav-links a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id))
}), { rootMargin: '-45% 0px -50% 0px' })
$$('section[id]').forEach(s => spy.observe(s))

/* ------------------------------------------------------------------ hero: real-robot loops */
const HERO = [ // true playback speed of each sped-up loop
  { k: 'cube', s: '1', t: 'Blue cube into the bowl while a person moves the cube' },
  { k: 'corn', s: '1', t: 'Corn into the bowl while a person moves the corn' },
  { k: 'point', s: '1', t: 'Point the T block toward the battery, battery moved by hand' },
  { k: 'rotate', s: '1', t: 'Rotate the T block' },
  { k: 'push', s: '1', t: 'Push the battery' },
]
;(function heroClips() {
  const v = $('#rigVideo'), strip = $('#rigStrip'), scrub = $('#rigScrub'), rig = $('#rig')
  v.loop = false
  strip.innerHTML = HERO.map((h, i) => `<button role="tab" data-i="${i}" aria-label="${h.t}, ${h.s}× speed"><img src="assets/img/real_${h.k}.jpg" alt=""><span>${h.k}</span><i></i></button>`).join('')
  const btns = $$('button', strip)
  let cur = -1, scrubbing = false, onScreen = true
  function pick(i, play = !reduced) {
    if (i === cur) return
    cur = i; const h = HERO[i]
    btns.forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-selected', j === i) })
    v.classList.add('fading')
    setTimeout(() => {
      v.src = `assets/video/hero/${h.k}.mp4`; v.poster = `assets/img/real_${h.k}.jpg`
      if (play && onScreen) v.play().catch(() => {})
      v.classList.remove('fading')
    }, reduced ? 0 : 180)
    $('#rigSpeed').textContent = h.s === '1' ? 'real time, 1×' : h.s + '× speed'
    $('#rigTitle').textContent = h.t
  }
  btns.forEach(b => {
    b.addEventListener('click', () => { pick(+b.dataset.i, true); v.play().catch(() => {}) })
    if (hoverable) b.addEventListener('pointerenter', () => pick(+b.dataset.i))
  })
  v.addEventListener('ended', () => { if (!scrubbing) pick((cur + 1) % HERO.length) })
  v.addEventListener('timeupdate', () => {
    if (!v.duration) return
    const f = v.currentTime / v.duration
    if (!scrubbing) { scrub.value = f * 1000; scrub.style.setProperty('--p', f * 100 + '%') }
    btns.forEach((b, j) => ($('i', b).style.width = j === cur ? f * 100 + '%' : 0))
  })
  scrub.addEventListener('input', () => {
    scrubbing = true; v.pause()
    if (v.duration) v.currentTime = scrub.value / 1000 * v.duration
    scrub.style.setProperty('--p', scrub.value / 10 + '%')
  })
  scrub.addEventListener('change', () => { scrubbing = false; if (!reduced) v.play().catch(() => {}) })
  new IntersectionObserver(es => { onScreen = es[0].isIntersecting; if (!onScreen) v.pause(); else if (!reduced && !scrubbing) v.play().catch(() => {}) }).observe(v)
  pick(0)
  if (hoverable && !reduced) {
    rig.addEventListener('pointermove', e => {
      const r = rig.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5
      rig.style.setProperty('--ry', (x * 4).toFixed(2) + 'deg'); rig.style.setProperty('--rx', (-y * 3).toFixed(2) + 'deg')
    })
    rig.addEventListener('pointerleave', () => { rig.style.setProperty('--ry', '0deg'); rig.style.setProperty('--rx', '0deg') })
  }
})()

/* ------------------------------------------------------------------ hero canvas: three clocks scrolling */
;(function heroLanes() {
  const cv = $('#heroCanvas'); let g, W, H
  const fit = () => ([g, W, H] = dpr(cv))
  fit(); addEventListener('resize', fit)
  const speed = 70 // px per second
  const lanes = [{ c: C.orange, kind: 'event' }, { c: C.green, kind: 'read' }, { c: C.blue, kind: 'tick' }]
  const events = [], reads = []
  for (let t = 0, k = 0; t < 4000; k++) { t += 2.2 + ((k * 7919) % 13) / 4; events.push(t) }
  for (let t = 0, k = 0; t < 4000; k++) { t += .2 + ((k * 104729) % 9) / 200; reads.push(t) }
  const t0 = performance.now()
  function frame(now) {
    const t = (reduced ? 8000 : now - t0) / 1000, x0 = W * .78
    g.clearRect(0, 0, W, H)
    const fade = x => x <= x0 ? Math.max(0, x / x0) ** .6 : 1
    lanes.forEach((L, i) => {
      const y = H * (i + .5) / 3
      g.globalAlpha = 1; g.strokeStyle = 'rgba(14,23,38,.08)'; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke()
      const tl = t - x0 / speed, tr = t + (W - x0) / speed
      const draw = (s, w, h, r) => {
        const x = x0 + (s - t) * speed, past = s <= t
        g.globalAlpha = fade(x) * (past ? .95 : .2); g.fillStyle = L.c
        if (r) { g.beginPath(); g.roundRect(x, y - h / 2, w, h, r); g.fill() } else g.fillRect(x - 1, y - h / 2, w, h)
      }
      if (L.kind === 'tick') for (let s = Math.ceil(tl * 20); s < tr * 20; s++) draw(s / 20, 2, 14)
      else if (L.kind === 'read') { for (const r of reads) if (r > tl && r < tr) draw(r, .17 * speed, 12, 3) }
      else for (const e of events) if (e > tl && e < tr) draw(e, .9 * speed, 14, 4)
    })
    g.globalAlpha = 1
    g.fillStyle = C.live; g.fillRect(x0 - 1, 2, 2, H - 4)
    g.beginPath(); g.arc(x0, 4, 3.5, 0, 7); g.fill()
  }
  const kick = liveLoop(cv, frame)
  if (reduced) { const once = () => frame(0); new IntersectionObserver(es => es[0].isIntersecting && once()).observe(cv); addEventListener('resize', once) }
  else addEventListener('resize', kick)
})()

/* ------------------------------------------------------------------ race: line chart + bars from one time state */
;(function race() {
  const box = $('#raceChart'), svg = $('#raceSvg'), tip = $('#raceTip'), rng = $('#raceRange'), tEl = $('#raceT'), bars = $('#raceBars')
  bars.innerHTML = METHODS.map((m, i) => `<div class="rrow" data-i="${i}"><div class="rname ${m.ours ? 'ours' : ''}"><i style="background:${m.c}"></i>${m.name}</div>
    <div class="rtrack"><div class="rfill ${m.ours ? 'ours' : ''}" style="background:${m.ours ? '' : m.c}"></div></div>
    <div class="rval">0.0%</div></div>`).join('')
  const rows = $$('.rrow', bars)
  let W, H, p = rng.value / 1000, X, Y, lines = [], cur, dots
  const M = { l: 44, r: 12, t: 22, b: 30 }
  const TICKS = [10, 20, 50, 100, 200, 500]
  function build() {
    W = box.clientWidth; H = svg.clientHeight
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = ''
    X = t => M.l + logPos(t) * (W - M.l - M.r); Y = v => M.t + (1 - v / 100) * (H - M.t - M.b)
    const defs = sv('defs', {}, svg), clip = sv('clipPath', { id: 'raceClip' }, defs)
    const cr = sv('rect', { x: 0, y: 0, width: X(posToT(p)), height: H }, clip)
    sv('rect', { class: 'band', x: X(10), y: M.t, width: X(50) - X(10), height: H - M.t - M.b }, svg)
    const bt = sv('text', { class: 'band-t', x: X(31), y: Y(0) - 10, 'text-anchor': 'middle' }, svg); bt.textContent = 'baselines 0%'
    const grid = sv('g', { class: 'grid axis' }, svg)
    for (const v of [0, 25, 50, 75, 100]) {
      sv('line', { x1: M.l, x2: W - M.r, y1: Y(v), y2: Y(v) }, grid)
      const tx = sv('text', { x: M.l - 8, y: Y(v) + 4, 'text-anchor': 'end' }, grid); tx.textContent = v + '%'
    }
    for (const t of TICKS) {
      sv('line', { x1: X(t), x2: X(t), y1: Y(0), y2: Y(0) + 5 }, grid)
      const tx = sv('text', { x: X(t), y: H - 8, 'text-anchor': 'middle' }, grid); tx.textContent = t + ' s'
    }
    const path = m => BUDGETS.map((b, i) => [b, m.sr[i]]).filter(q => q[1] != null).map((q, i) => `${i ? 'L' : 'M'}${X(q[0]).toFixed(1)},${Y(q[1]).toFixed(1)}`).join('')
    const order = METHODS.map((m, i) => i).reverse() // ours drawn last, on top
    const ghost = sv('g', { class: 'ghost' }, svg), live = sv('g', { 'clip-path': 'url(#raceClip)' }, svg)
    lines = []
    for (const i of order) {
      const m = METHODS[i]
      sv('path', { class: 'ln' + (m.ours ? ' ours' : ''), d: path(m), stroke: m.c }, ghost)
      const ln = sv('path', { class: 'ln' + (m.ours ? ' ours' : ''), d: path(m), stroke: m.c }, live)
      lines[i] = ln
      BUDGETS.forEach((b, j) => m.sr[j] != null && sv('circle', { class: 'mk', cx: X(b), cy: Y(m.sr[j]), r: m.ours ? 4.5 : 3.5, fill: m.c }, live))
    }
    cur = sv('g', { class: 'cur' }, svg)
    sv('line', { y1: M.t - 6, y2: Y(0) }, cur); sv('text', { y: M.t - 10, 'text-anchor': 'middle' }, cur)
    dots = METHODS.map(m => sv('circle', { r: m.ours ? 6 : 4.5, fill: m.c, stroke: '#fff', 'stroke-width': 2 }, cur))
    hov = sv('g', { class: 'hov', style: 'display:none' }, svg); sv('line', { y1: M.t, y2: Y(0) }, hov)
    cur.clipRect = cr
    draw(p)
  }
  let hov
  function draw(np) {
    p = Math.max(0, Math.min(1, np)); const t = posToT(p), x = X(t)
    rng.value = p * 1000; rng.style.setProperty('--p', p * 100 + '%')
    tEl.textContent = t < 100 ? t.toFixed(t < 20 ? 1 : 0) : Math.round(t)
    cur.clipRect.setAttribute('width', x + 6)
    const [ln, tx] = cur.children; ln.setAttribute('x1', x); ln.setAttribute('x2', x); tx.setAttribute('x', x); tx.textContent = (t < 100 ? t.toFixed(t < 20 ? 1 : 0) : Math.round(t)) + ' s'
    METHODS.forEach((m, i) => {
      const v = srAt(m.sr, t), r = rows[i]
      dots[i].setAttribute('cx', x); dots[i].setAttribute('cy', Y(v))
      $('.rfill', r).style.width = v + '%'
      const val = $('.rval', r); val.textContent = v.toFixed(1) + '%'; val.classList.toggle('zero', v < .05)
    })
  }
  // hover: crosshair snaps to the nearest measured budget and lists every method
  const tFromX = cx => { const r = box.getBoundingClientRect(); return posToT(Math.max(0, Math.min(1, (cx - r.left - M.l) / (W - M.l - M.r)))) }
  function showTip(cx) {
    const t = tFromX(cx)
    const j = BUDGETS.reduce((a, b, i) => Math.abs(Math.log(b / t)) < Math.abs(Math.log(BUDGETS[a] / t)) ? i : a, 0), b = BUDGETS[j]
    hov.style.display = ''; const l = hov.firstChild; l.setAttribute('x1', X(b)); l.setAttribute('x2', X(b))
    tip.hidden = false; tip.innerHTML = ''
    tip.appendChild(el('h4', '', `measured at ${b} s`))
    METHODS.map((m, i) => i).sort((a, c) => (METHODS[c].sr[j] ?? -1) - (METHODS[a].sr[j] ?? -1)).forEach(i => {
      const m = METHODS[i], row = el('div'), key = el('i'); key.style.background = m.c
      row.append(key, el('span', '', m.name), el('b', '', m.sr[j] == null ? 'no run' : m.sr[j].toFixed(1) + '%'))
      tip.appendChild(row)
    })
    const left = X(b) + 16, w = tip.offsetWidth
    tip.style.left = (left + w > W ? X(b) - w - 16 : left) + 'px'
  }
  let dragging = false
  box.addEventListener('pointerdown', e => { dragging = true; stop(); box.setPointerCapture(e.pointerId); draw(logPos(tFromX(e.clientX))) })
  box.addEventListener('pointermove', e => { if (dragging) draw(logPos(tFromX(e.clientX))); if (e.pointerType === 'mouse') showTip(e.clientX) })
  box.addEventListener('pointerup', () => (dragging = false))
  box.addEventListener('pointerleave', () => { tip.hidden = true; if (hov) hov.style.display = 'none' })
  rows.forEach((r, i) => {
    r.addEventListener('pointerenter', () => lines.forEach((l, k) => l.classList.toggle('dim', k !== i)))
    r.addEventListener('pointerleave', () => lines.forEach(l => l.classList.remove('dim')))
  })
  rng.addEventListener('input', () => { stop(); draw(rng.value / 1000) })
  let raf = null; const btn = $('#racePlay')
  function stop() { if (raf) cancelAnimationFrame(raf); raf = null; btn.classList.remove('on'); btn.setAttribute('aria-label', 'Play the race') }
  btn.addEventListener('click', () => {
    if (raf) return stop()
    const p0 = p >= .999 ? 0 : p, t0 = performance.now(), dur = 9000 * (1 - p0)
    btn.classList.add('on'); btn.setAttribute('aria-label', 'Pause the race')
    const step = now => { const f = Math.min(1, (now - t0) / dur); draw(p0 + (1 - p0) * f); raf = f < 1 ? requestAnimationFrame(step) : (stop(), null) }
    raf = requestAnimationFrame(step)
  })
  build(); let rw = W
  addEventListener('resize', () => { if (box.clientWidth !== rw) { rw = box.clientWidth; build() } })
  $('.race').addEventListener('reveal', () => { if (!reduced) { draw(0); btn.click() } })
})()

/* ------------------------------------------------------------------ generic animated bars */
function hbars(box, rows, { max, log = false, unit = '', dec = 1 } = {}) {
  const f = v => v == null ? 0 : log ? Math.max(2, (Math.log10(v) - 2.8) / (Math.log10(max) - 2.8) * 100) : v / max * 100
  box.innerHTML = rows.map(r => `<div class="hrow"><div class="lab ${r.ours ? 'ours' : ''}">${r.n}</div>
    <div class="bar"><i class="${r.ours ? 'ours' : ''}" data-w="${f(r.v)}"></i></div>
    <div class="v">${r.v == null ? (r.none || '–') : (r.fmt || (v => v.toFixed(dec)))(r.v) + unit}</div></div>`).join('')
  const go = () => $$('i', box).forEach(i => (i.style.width = i.dataset.w + '%'))
  const card = box.closest('.reveal')
  if (!card || card.classList.contains('in')) requestAnimationFrame(() => requestAnimationFrame(go))
  else card.addEventListener('reveal', go, { once: true })
}
hbars($('#idleBars'), METHODS.map(m => ({ n: m.name, ours: m.ours, v: m.idle, none: 'no success' })), { max: 360, unit: ' s' })
hbars($('#tokBars'), METHODS.filter(m => m.tok).map(m => ({ n: m.name, ours: m.ours, v: m.tok, fmt: v => (v / 1e3).toFixed(1) + 'k' })),
  { max: 60e3, log: true })

/* ------------------------------------------------------------------ rollout gallery + moving-object videos */
function vcard(o) { // o: {src, poster, tags:[[text, cls]], text, foot, onOpen, auto}
  const b = el('button', 'vcard'); b.type = 'button'; b.setAttribute('aria-label', o.text)
  const vm = el('div', 'vm'), img = el('img'); img.src = o.poster; img.alt = ''; img.loading = 'lazy'
  const v = el('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none'; v.dataset.src = o.src; v.setAttribute('aria-hidden', 'true')
  const tags = el('div', 'vtag'); o.tags.forEach(([t, c]) => tags.appendChild(el('span', c || '', t)))
  const pi = el('span', 'play-i'); pi.innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>'
  vm.append(img, v, tags, pi)
  const vb = el('div', 'vb'); vb.appendChild(el('p', '', o.text)); if (o.foot) vb.appendChild(el('span', 'ok', o.foot))
  b.append(vm, vb)
  if (o.auto || !hoverable) inView.observe(v)
  else {
    b.addEventListener('pointerenter', () => { if (!v.src) v.src = v.dataset.src; v.play().then(() => v.classList.add('on')).catch(() => {}) })
    b.addEventListener('pointerleave', () => { v.pause(); v.classList.remove('on') })
  }
  b.addEventListener('click', o.onOpen || (() => openLightbox({ video: o.src, poster: o.poster, cap: o.text })))
  return b
}
getJSON('assets/video/sim/libero.json').then(list => {
  const box = $('#gallery'), F = { fam: 'all', var: 'all' }
  const cards = list.map(r => {
    const [, fam, vr = 'base'] = r.suite.split('_'), name = r.file.replace('.mp4', '')
    const c = vcard({ src: 'assets/video/sim/' + r.file, poster: `assets/img/sim/${name}.jpg`, tags: [[fam], [vr, 'v']], text: r.instruction,
      foot: `solved in ${r.time_to_success_s} s` })
    c.dataset.fam = fam; c.dataset.var = vr; box.appendChild(c); return c
  })
  cards.forEach((c, i) => { c.classList.add('reveal'); c.style.setProperty('--d', (i % 4) * .07 + 's'); io.observe(c) })
  $$('#galFilters .seg').forEach(seg => $$('button', seg).forEach(b => b.addEventListener('click', () => {
    $$('button', seg).forEach(x => x.classList.toggle('on', x === b)); F[seg.dataset.f] = b.dataset.v
    cards.forEach(c => c.classList.toggle('hide', !((F.fam === 'all' || c.dataset.fam === F.fam) && (F.var === 'all' || c.dataset.var === F.var))))
    $('#galEmpty').hidden = cards.some(c => !c.classList.contains('hide'))
  })))
}).catch(() => {})
getJSON('assets/video/sim/moving.json').then(list => {
  const box = $('#movVideos')
  list.forEach((r, i) => {
    const name = r.file.replace('.mp4', ''), kind = name.split('_')[0]
    const c = vcard({ src: 'assets/video/sim/' + r.file, poster: `assets/img/sim/${name}.jpg`, tags: [[kind], [r.speed.replace('x', '×') + ' speed', 'v']],
      text: r.instruction, foot: 'solved', auto: true })
    c.classList.add('reveal'); c.style.setProperty('--d', (i % 3) * .07 + 's'); box.appendChild(c); io.observe(c)
  })
}).catch(() => {})

/* ------------------------------------------------------------------ why: stop-and-think vs RoboLive (schematic) */
;(function why() {
  const T = 30, DT = .05, N = Math.round(T / DT)
  const HOME = [.17, .3], BIN = [.85, .28], TOL = .035
  const SPOTS = [[.55, .74], [.33, .7], [.68, .64], [.46, .8], [.6, .68], [.38, .66]]
  const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
  const toward = (g, q, step) => { const d = d2(g, q); if (d <= step) return [q[0], q[1]]; return [g[0] + (q[0] - g[0]) / d * step, g[1] + (q[1] - g[1]) / d * step] }
  function world(mode) {
    let k = 0, tgt, held = false
    const w = {
      spawn() { tgt = mode === 'still' ? [...SPOTS[k % SPOTS.length]] : [.08, .76]; k++; held = false },
      step(g) { if (held) tgt = [g[0], g[1]]; else if (mode === 'move') { tgt[0] += .05 * DT; if (tgt[0] > .95) tgt[0] = .06 } },
      get pos() { return [tgt[0], tgt[1]] }, grab() { held = true }, get held() { return held },
    }
    w.spawn(); return w
  }
  function agent(mode) {
    const W = world(mode), F = [], log = { think: [], move: [], act: [], place: [] }
    let g = [...HOME], snap = W.pos, ph = 'think', pt = 0, closed = false, placed = 0
    for (let n = 0; n <= N; n++) {
      const t = n * DT
      if (ph === 'think') {
        if (pt === 0) { snap = W.pos; log.think.push([t, t + 2.6]) }
        pt += DT
        if (pt >= 2.6) {
          pt = 0
          if (!W.held) ph = d2(g, snap) < TOL ? 'grasp' : 'move'
          else ph = d2(g, BIN) < TOL ? 'release' : 'move'
          if (ph === 'move') log.move.push([t, t]); else log.act.push([t, t + .5])
        }
      } else if (ph === 'move') {
        const goal = W.held ? BIN : snap
        g = toward(g, goal, .45 * DT); pt += DT; log.move[log.move.length - 1][1] = t
        if (pt >= 1.1 || d2(g, goal) < 1e-4) { ph = 'think'; pt = 0 }
      } else { // grasp or release, half a second
        pt += DT; closed = ph === 'grasp'
        if (pt >= .5) {
          if (ph === 'grasp') { if (d2(g, W.pos) < TOL * 1.4) W.grab(); else closed = false }
          else { placed++; log.place.push(t); closed = false; W.spawn() }
          ph = 'think'; pt = 0
        }
      }
      W.step(g)
      F.push({ g: [...g], tgt: W.pos, held: W.held, closed: closed || W.held, mark: snap, placed,
        state: ph === 'think' ? 'thinking, arm idle' : ph === 'move' ? (W.held ? 'short move to the bin' : 'short move to where it was') : ph === 'grasp' ? 'grasping' : 'releasing',
        idle: ph === 'think' })
    }
    return { F, log }
  }
  function live(mode) {
    const W = world(mode), F = [], log = { comp: [[0, 1]], read: [], place: [] }
    let g = [...HOME], est = null, pend = null, nextRead = 0, ready = 1, block = 'grasp', close = 0, placed = 0, lastRead = -9
    for (let n = 0; n <= N; n++) {
      const t = n * DT
      if (t >= nextRead - 1e-9) { pend = { at: t + .19, pos: W.pos }; log.read.push([t, t + .19]); nextRead += .22 }
      if (pend && t >= pend.at - 1e-9) { est = pend.pos; pend = null; lastRead = t }
      if (est && mode === 'move' && !W.held) est = [est[0] + .05 * DT, est[1]] // patch tracker between reads
      let state = 'composing'
      if (t >= ready) {
        if (block === 'grasp' && est) {
          if (close > 0) { close += DT; g = toward(g, W.pos, .5 * DT); state = 'grasping'; if (close >= .3) { W.grab(); block = 'place'; close = 0; log.comp.push([t, t + 1]); ready = t } }
          else { g = toward(g, est, .5 * DT); state = 'reaching, target refreshed'; if (d2(g, W.pos) < TOL) close = DT }
        } else if (block === 'place') {
          g = toward(g, BIN, .5 * DT); state = 'placing, next plan on the way'
          if (d2(g, BIN) < .005) { placed++; log.place.push(t); W.spawn(); est = null; block = 'grasp'; ready = Math.max(t, log.comp[log.comp.length - 1][1]) }
        }
      }
      W.step(g)
      F.push({ g: [...g], tgt: W.pos, held: W.held, closed: close > 0 || W.held, mark: est, placed, state, idle: t < ready, read: t - lastRead })
    }
    return { F, log }
  }
  const SIM = { still: { a: agent('still'), l: live('still') }, move: { a: agent('move'), l: live('move') } }
  let mode = 'still', n = 0
  const lanes = $$('.why-lane').map(l => ({ el: l, scene: $('.why-scene', l), track: $('.why-track canvas', l), k: l.dataset.k }))
  let ctx = []
  const fit = () => (ctx = lanes.map(L => [dpr(L.scene), dpr(L.track)]))
  fit(); addEventListener('resize', () => { fit(); render() })
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r) }
  function scene(g, W, H, f, isLive, t) {
    g.clearRect(0, 0, W, H)
    const P = q => [q[0] * W, q[1] * H]
    if (mode === 'move') { // belt
      g.fillStyle = '#e3e7ee'; g.fillRect(0, .76 * H - 14, W, 28)
      g.strokeStyle = '#cdd3dd'; g.lineWidth = 2
      for (let x = ((t * .05 * W) % 24) - 24; x < W; x += 24) { g.beginPath(); g.moveTo(x, .76 * H - 6); g.lineTo(x + 6, .76 * H); g.lineTo(x, .76 * H + 6); g.stroke() }
    }
    const [bx, by] = P(BIN)
    g.strokeStyle = '#9aa6b8'; g.lineWidth = 2; g.setLineDash([]); rr(g, bx - 24, by - 24, 48, 48, 9); g.stroke()
    g.fillStyle = '#7a8494'; g.font = '500 10px IBM Plex Mono'; g.textAlign = 'center'; g.fillText('bin', bx, by + 38)
    for (let i = 0; i < Math.min(f.placed, 9); i++) { g.fillStyle = 'rgba(224,102,47,.55)'; rr(g, bx - 18 + (i % 3) * 13, by - 18 + Math.floor(i / 3) * 13, 10, 10, 2); g.fill() }
    if (f.mark) {
      const [mx, my] = P(f.mark)
      if (isLive) {
        const pulse = Math.max(0, 1 - f.read / .2)
        g.strokeStyle = C.green; g.lineWidth = 2; g.beginPath(); g.arc(mx, my, 11 + pulse * 5, 0, 7); g.stroke()
        g.beginPath(); for (const [a, b] of [[-18, -7], [7, 18]]) { g.moveTo(mx + a, my); g.lineTo(mx + b, my); g.moveTo(mx, my + a); g.lineTo(mx, my + b) } g.stroke()
      } else if (!f.held) { g.strokeStyle = '#8a94a6'; g.lineWidth = 1.6; g.setLineDash([4, 3]); g.beginPath(); g.arc(mx, my, 12, 0, 7); g.stroke(); g.setLineDash([]) }
    }
    const [tx, ty] = P(f.tgt)
    g.fillStyle = C.orange; rr(g, tx - 8, ty - 8, 16, 16, 4); g.fill()
    const [gx, gy] = P(f.g), gap = f.closed ? 9 : 15
    g.strokeStyle = C.navy; g.lineWidth = 4; g.lineCap = 'round'
    g.beginPath(); g.moveTo(gx - gap, gy - 10); g.lineTo(gx - gap, gy + 8); g.moveTo(gx + gap, gy - 10); g.lineTo(gx + gap, gy + 8); g.stroke()
    g.lineWidth = 3; g.beginPath(); g.moveTo(gx - gap, gy - 10); g.lineTo(gx + gap, gy - 10); g.stroke()
    g.fillStyle = C.navy; g.beginPath(); g.arc(gx, gy - 14, 5, 0, 7); g.fill(); g.lineCap = 'butt'
    if (!isLive && f.idle) { // thinking bubble
      const bx2 = Math.min(W - 40, gx + 16), by2 = Math.max(18, gy - 40)
      g.fillStyle = '#fff'; g.strokeStyle = '#c3cad6'; g.lineWidth = 1; rr(g, bx2, by2 - 12, 46, 22, 11); g.fill(); g.stroke()
      for (let i = 0; i < 3; i++) { g.fillStyle = (Math.floor(t * 4) % 3) === i ? C.ink || '#0e1726' : '#b9c3d1'; g.beginPath(); g.arc(bx2 + 13 + i * 10, by2 - 1, 3, 0, 7); g.fill() }
    }
  }
  function track(g, W, H, sim, isLive, t) {
    g.clearRect(0, 0, W, H)
    const L = 62, X = s => L + s / T * (W - L - 4), lg = sim.log
    const rowsN = isLive ? 3 : 2, rh = (H - 16) / rowsN, Yc = i => 6 + rh * (i + .5)
    const names = isLive ? ['compose', 'read', 'control'] : ['model', 'arm']
    g.font = '500 10.5px IBM Plex Mono'; g.textAlign = 'left'; g.fillStyle = '#7a8494'
    names.forEach((nm, i) => { g.fillText(nm, 0, Yc(i) + 4); g.fillStyle = '#eef0f4'; g.fillRect(L, Yc(i) - .5, W - L, 1); g.fillStyle = '#7a8494' })
    const clipX = X(t)
    g.save(); g.beginPath(); g.rect(L, 0, clipX - L, H); g.clip()
    if (!isLive) {
      if (!g.hatch) { const c = document.createElement('canvas'); c.width = c.height = 8; const h = c.getContext('2d'); h.fillStyle = '#c3cad6'; h.fillRect(0, 0, 8, 8); h.strokeStyle = '#8a94a6'; h.lineWidth = 3; h.beginPath(); h.moveTo(0, 8); h.lineTo(8, 0); h.stroke(); g.hatch = g.createPattern(c, 'repeat') }
      g.fillStyle = g.hatch; for (const [a, b] of lg.think) { rr(g, X(a), Yc(0) - 10, X(b) - X(a) - 1, 20, 4); g.fill() }
      g.fillStyle = C.blue; for (const [a, b] of lg.move) { rr(g, X(a), Yc(1) - 8, Math.max(2, X(b) - X(a)), 16, 4); g.fill() }
      g.fillStyle = C.navy; for (const [a, b] of lg.act) { rr(g, X(a), Yc(1) - 8, X(b) - X(a), 16, 4); g.fill() }
    } else {
      g.fillStyle = C.orange; for (const [a, b] of lg.comp) { rr(g, X(a), Yc(0) - 9, X(b) - X(a), 18, 4); g.fill() }
      g.fillStyle = C.green; for (const [a, b] of lg.read) { rr(g, X(a), Yc(1) - 7, Math.max(1.5, X(b) - X(a)), 14, 2); g.fill() }
      g.fillStyle = C.blue; for (let s = 0; s <= T; s += DT) g.fillRect(X(s), Yc(2) - 7, 1, 14)
    }
    g.restore()
    for (const p of lg.place) if (p <= t) { // success flags
      const x = X(p); g.fillStyle = C.green; g.beginPath(); g.arc(x, H - 6, 5, 0, 7); g.fill()
      g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 2.5, H - 6); g.lineTo(x - .5, H - 4); g.lineTo(x + 2.8, H - 8); g.stroke()
    }
    g.fillStyle = C.live; g.fillRect(clipX - 1, 0, 2, H - 12)
  }
  function render() {
    const S = SIM[mode]
    lanes.forEach((L, i) => {
      const sim = L.k === 'agent' ? S.a : S.l, f = sim.F[n], [[gs, ws, hs], [gt, wt, ht]] = ctx[i]
      scene(gs, ws, hs, f, L.k !== 'agent', n * DT); track(gt, wt, ht, sim, L.k !== 'agent', n * DT)
      const st = $('.why-state', L.el); st.textContent = f.state; st.classList.toggle('idle', f.idle); st.classList.toggle('go', !f.idle)
    })
    const r = $('#whyRange'); r.value = n / N * 1000; r.style.setProperty('--p', n / N * 100 + '%')
  }
  const btn = $('#whyPlay'); let raf = null, last = 0
  function stop() { if (raf) cancelAnimationFrame(raf); raf = null; btn.classList.remove('on'); btn.setAttribute('aria-label', 'Play the comparison') }
  function play() {
    if (n >= N) n = 0
    btn.classList.add('on'); btn.setAttribute('aria-label', 'Pause the comparison'); last = performance.now()
    let acc = 0
    const step = now => {
      acc += Math.min(.1, (now - last) / 1000) * 1.5; last = now
      while (acc >= DT && n < N) { n++; acc -= DT }
      render(); raf = n < N ? requestAnimationFrame(step) : (stop(), null)
    }
    raf = requestAnimationFrame(step)
  }
  btn.addEventListener('click', () => (raf ? stop() : play()))
  $('#whyRange').addEventListener('input', e => { stop(); n = Math.round(e.target.value / 1000 * N); render() })
  $$('#whySeg button').forEach(b => b.addEventListener('click', () => {
    $$('#whySeg button').forEach(x => x.classList.toggle('on', x === b)); mode = b.dataset.m; stop(); n = 0; render(); play()
  }))
  new IntersectionObserver(es => { if (!es[0].isIntersecting) stop() }).observe($('#whyBox'))
  n = reduced ? Math.round(N * .45) : 0; render()
  $('#whyBox').addEventListener('reveal', () => { if (!reduced) play() })
})()

/* ------------------------------------------------------------------ loops: three live tracks */
;(function loops() {
  const L = $$('.loop')
  const open = l => { const o = l.classList.contains('open'); L.forEach(x => { x.classList.remove('open'); $('.loop-label', x).setAttribute('aria-expanded', 'false') })
    if (!o) { l.classList.add('open'); $('.loop-label', l).setAttribute('aria-expanded', 'true') } }
  L.forEach(l => $('.loop-label', l).addEventListener('click', () => open(l)))
  open(L[1])
  const cvs = L.map(l => $('canvas', l)); let ctx = cvs.map(dpr)
  addEventListener('resize', () => (ctx = cvs.map(dpr)))
  const span = 6, t0 = performance.now()
  function frame(now) {
    const t = (reduced ? 8000 : now - t0) / 1000
    ctx.forEach(([g, W, H], k) => {
      g.clearRect(0, 0, W, H)
      const sx = s => W - (t - s) / span * W
      g.strokeStyle = C.line; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke()
      if (k === 0) {
        for (let s = Math.floor((t - span) / 3) * 3; s <= t; s += 3) {
          const x = sx(s), w = Math.min(sx(s + 1.1), sx(t)) - x
          if (w > 0) { g.fillStyle = C.orange; g.beginPath(); g.roundRect(x, H / 2 - 11, w, 22, 6); g.fill() }
          if (w > 70) { g.fillStyle = '#fff'; g.font = '600 12px IBM Plex Mono'; g.fillText('[{"grasp": "bowl"}, …]', x + 8, H / 2 + 4) }
        }
      } else if (k === 1) {
        for (let s = Math.floor((t - span) / .227) * .227; s <= t; s += .227) {
          const x = sx(s), w = Math.min(sx(s + .19), sx(t)) - x
          if (w > 0) { g.fillStyle = C.green; g.globalAlpha = .9; g.beginPath(); g.roundRect(x, H / 2 - 9, w, 18, 4); g.fill(); g.globalAlpha = 1 }
        }
      } else for (let s = Math.floor((t - span) * 20) / 20; s <= t; s += .05) { g.fillStyle = C.blue; g.fillRect(sx(s) - 1, H / 2 - 9, 2, 18) }
      g.fillStyle = C.live; g.fillRect(W - 2, 4, 2, H - 8)
    })
  }
  liveLoop($('#loops'), frame)
  if (reduced) new IntersectionObserver(es => es[0].isIntersecting && frame(0)).observe($('#loops'))
})()

/* ------------------------------------------------------------------ attention tabs */
$$('.attn-tabs button').forEach(b => b.addEventListener('click', () => {
  $$('.attn-tabs button').forEach(x => x.classList.toggle('on', x === b))
  $$('.attn-img').forEach((im, i) => im.classList.toggle('on', i === +b.dataset.q))
}))
if (!reduced) {
  const attnAuto = setInterval(() => { const on = $('.attn-tabs button.on'); (on.nextElementSibling || on.parentElement.firstElementChild).click() }, 3200)
  $('.attn').addEventListener('pointerenter', () => clearInterval(attnAuto))
}

/* ------------------------------------------------------------------ grounding chart */
const GM = {
  err: { k: 'err', max: 100, unit: ' mm', dec: 0, note: 'Median 3-D error (mm), lower is better. SAM 3 finds no mask on 198 of 300 reads (* error over the reads it answers).', lower: true },
  hit: { k: 'hit', max: 100, unit: '%', dec: 0, note: 'Reads within 4 cm of the target, higher is better.' },
  inst: { k: 'inst', max: 100, unit: '%', dec: 0, note: 'Right instance on 200 reads with a look-alike object in view, higher is better.' },
  time: { k: 'time', max: 3.4, unit: ' s', dec: 2, note: 'Seconds per read, lower is better. Decoding a box costs 17 times the probe read.', lower: true },
}
function ground(m) {
  const M = GM[m]
  const rows = GROUND.map(r => ({ n: r.n, ours: r.ours, v: r[M.k] })).filter(r => r.v != null)
  rows.sort((a, b) => M.lower ? a.v - b.v : b.v - a.v)
  hbars($('#groundBars'), rows.map(r => ({ ...r, fmt: v => v.toFixed(M.dec) + (r.n.includes('SAM') && m === 'err' ? '*' : '') })), { max: M.max, unit: M.unit, dec: M.dec })
  $('#groundNote').textContent = M.note
}
$$('#groundSeg button').forEach(b => b.addEventListener('click', () => {
  $$('#groundSeg button').forEach(x => x.classList.toggle('on', x === b)); ground(b.dataset.m)
}))
ground('err')

/* ------------------------------------------------------------------ probe reads, one simulated episode */
getJSON('assets/img/reads/reads.json').then(R => {
  const rail = $('#readRail'), views = $$('.rv'), Tmax = 9
  R.forEach(r => ['scene', 'wrist'].forEach(v => (new Image().src = `assets/img/reads/read${String(r.i).padStart(2, '0')}_${v}.jpg`)))
  const lastGrasp = Math.max(...R.filter(r => r.goal === 'grasp').map(r => r.t)), firstPlace = Math.min(...R.filter(r => r.goal === 'place').map(r => r.t))
  rail.style.setProperty('--split', ((lastGrasp + firstPlace) / 2 / Tmax * 100) + '%')
  rail.innerHTML = R.map((r, i) => `<button role="tab" class="${r.goal}" data-i="${i}" style="left:${Math.min(97, Math.max(3, r.t / Tmax * 100))}%" aria-label="Read at ${r.t} s, ${r.goal}"><i></i><span${i && r.t - R[i - 1].t < .6 ? ' class="near"' : ''}>${r.t} s</span></button>`).join('')
  const btns = $$('button', rail)
  let k = 0
  function show(i) {
    k = i; const r = R[i], id = String(r.i).padStart(2, '0')
    btns.forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-selected', j === i) })
    views.forEach(f => { $('img', f).src = `assets/img/reads/read${id}_${f.dataset.v}.jpg`; f.classList.toggle('on', f.dataset.v === r.view) })
    $('#readT').textContent = r.t + ' s'; $('#readPhase').textContent = r.phase; $('#readView').textContent = r.view
    const q = $('#readQuery'); q.textContent = r.goal === 'grasp' ? '…to the bowl' : '…into the stove'; q.className = r.goal
    $('#readStory').textContent = r.goal === 'grasp'
      ? 'Grasp block. Reads lock onto the bowl, in the wrist view up close.'
      : 'Place block. The same probe now points at the stove, in the scene view.'
  }
  let timer = null; const btn = $('#readPlay')
  const stop = () => { clearInterval(timer); timer = null; btn.classList.remove('on') }
  const play = () => { if (k >= R.length - 1) show(0); btn.classList.add('on'); timer = setInterval(() => { if (k >= R.length - 1) return stop(); show(k + 1) }, 1300) }
  btn.addEventListener('click', () => (timer ? stop() : play()))
  btns.forEach(b => b.addEventListener('click', () => { stop(); show(+b.dataset.i) }))
  rail.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { stop(); show(Math.max(0, Math.min(R.length - 1, k + (e.key === 'ArrowRight' ? 1 : -1)))); btns[k].focus() } })
  show(0)
  const box = $('#reads')
  const go = () => { if (!reduced) play() }
  box.classList.contains('in') ? go() : box.addEventListener('reveal', go, { once: true })
  new IntersectionObserver(es => { if (!es[0].isIntersecting) stop() }).observe(box)
}).catch(() => {})

/* ------------------------------------------------------------------ real robot theater */
const theaterPick = (function theater() {
  const v = $('#theaterVideo'), th = $('#thumbs')
  th.innerHTML = TASKS.map((t, i) => `<button class="thumb" data-i="${i}" aria-label="${t.title}"><img src="assets/img/real_${t.k}.jpg" alt="">
    <video muted loop playsinline preload="none" data-src="assets/video/real_${t.k}.mp4" aria-hidden="true"></video><span>${t.title}</span></button>`).join('')
  $$('.thumb', th).forEach(b => {
    const pv = $('video', b)
    if (hoverable) {
      b.addEventListener('pointerenter', () => { if (!pv.src) pv.src = pv.dataset.src; pv.currentTime = 8; pv.playbackRate = 2; pv.play().catch(() => {}) })
      b.addEventListener('pointerleave', () => pv.pause())
    }
    b.addEventListener('click', () => pick(+b.dataset.i))
  })
  let cur = -1, onScreen = false
  function pick(i) {
    cur = i; const t = TASKS[i]
    $$('.thumb', th).forEach((b, j) => b.classList.toggle('on', j === i))
    v.src = `assets/video/real_${t.k}.mp4`; v.poster = `assets/img/real_${t.k}.jpg`
    v.playbackRate = +$('.theater-speed .on').dataset.s
    if (onScreen && !reduced) v.play().catch(() => {})
    $('#theaterTitle').textContent = t.title; $('#theaterText').textContent = t.text
    $('#theaterMoments').innerHTML = t.m.map(([s, l]) => `<li><button data-s="${s}"><span class="t">${s} s</span><span>${l}</span></button></li>`).join('')
    $$('#theaterMoments button').forEach(b => b.addEventListener('click', () => { v.currentTime = +b.dataset.s; v.play().catch(() => {}) }))
  }
  v.autoplay = false
  v.addEventListener('timeupdate', () => {
    $('#theaterTime').textContent = v.currentTime.toFixed(1) + ' s'
    let on = null; $$('#theaterMoments button').forEach(b => { if (+b.dataset.s <= v.currentTime + .05) on = b })
    $$('#theaterMoments button').forEach(b => b.parentElement.classList.toggle('on', b === on))
  })
  v.addEventListener('ended', () => pick((cur + 1) % TASKS.length))
  new IntersectionObserver(es => { onScreen = es[0].isIntersecting; if (!onScreen) v.pause(); else if (!reduced) v.play().catch(() => {}) }, { threshold: .3 }).observe(v)
  $$('.theater-speed button').forEach(b => b.addEventListener('click', () => {
    $$('.theater-speed button').forEach(x => x.classList.toggle('on', x === b)); v.playbackRate = +b.dataset.s
    $('.theater-hud .live-pill').lastChild.textContent = b.dataset.s === '1' ? 'real time' : b.dataset.s + '× speed'
  }))
  pick(0)
  return pick
})()

/* deployed strip: the same real clips, no overlays */
TASKS.forEach((t, i) => $('#deployed').appendChild(vcard({ src: `assets/video/real_${t.k}.mp4`, poster: `assets/img/real_${t.k}.jpg`,
  tags: [['real time', 'v']], text: t.title, onOpen: () => { theaterPick(i); $('#real').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }) } })))

/* ------------------------------------------------------------------ real robot comparison */
function realTab(m) {
  const k = m === 'wall' ? 2 : 1, max = 350
  $('#realTab').innerHTML = REAL.map(r => `<div class="rt-task"><div class="tn">${r.t}</div><div class="rt-bars">` +
    [['MotorMind', r.mm], ['ASPIRE', r.as], ['RoboLive', r.rl]].map(([w, d]) => {
      const v = d[k], pct = v == null ? 0 : v / max * 100
      const lab = v == null ? '0/5 succeeded' : `<b>${v.toFixed(1)} s</b>, ${d[0]}/5`
      return `<div class="rt-bar"><span class="who ${w === 'RoboLive' ? 'ours' : ''}">${w}</span><div class="tr">
        <i class="${w === 'RoboLive' ? 'ours' : ''}" data-w="${pct}"></i></div><em>${lab}</em></div>`
    }).join('') + '</div></div>').join('')
  const go = () => $$('#realTab i').forEach(i => (i.style.width = i.dataset.w + '%'))
  const card = $('#realTab').closest('.reveal')
  if (card.classList.contains('in')) requestAnimationFrame(() => requestAnimationFrame(go)); else card.addEventListener('reveal', go, { once: true })
}
$$('#realSeg button').forEach(b => b.addEventListener('click', () => { $$('#realSeg button').forEach(x => x.classList.toggle('on', x === b)); realTab(b.dataset.m) }))
realTab('wall')

/* ------------------------------------------------------------------ moving objects */
const MOV = {
  speed: { note: 'Mean of four runs, 40 episodes per speed (120 moving). Every agentic baseline and DynamicVLA: 0% at every speed.',
    rows: [{ n: '×0.5 speed', v: 50.0, ours: true }, { n: '×1 speed', v: 29.4, ours: true }, { n: '×1.5 speed', v: 17.5, ours: true },
      { n: 'all moving', v: 32.3, ours: true }, { n: 'all baselines', v: 0 }] },
  abl: { note: 'One change per row, 120 moving episodes. Full system: four runs. Each ablation: three runs.',
    rows: [{ n: 'Full system', v: 32.3, ours: true }, { n: '1 read per second', v: 19.4 }, { n: 'no tracker', v: 15.3 }, { n: 'SAM 3 for grounding', v: 11.4 }] },
}
function mov(m) { hbars($('#movBars'), MOV[m].rows, { max: 60, unit: '%' }); $('#movNote').textContent = MOV[m].note }
$$('#movSeg button').forEach(b => b.addEventListener('click', () => { $$('#movSeg button').forEach(x => x.classList.toggle('on', x === b)); mov(b.dataset.m) }))
mov('speed')

/* ------------------------------------------------------------------ heat table */
;(function heat() {
  const col = v => { const a = v / 100; return `rgba(47,93,143,${.06 + a * .85})` }
  const best = HEAT.cols.map((_, j) => Math.max(...HEAT.rows.map(r => r[j + 1])))
  let h = '<table><tr><th></th>' + HEAT.groups.map(([g, n]) => `<th class="g" colspan="${n}">${g}</th>`).join('') + '</tr><tr><th></th>' +
    HEAT.cols.map(c => `<th>${c}</th>`).join('') + '</tr>'
  for (const r of HEAT.rows) {
    const ours = r[0].includes('ours')
    h += `<tr><td class="name ${ours ? 'ours' : ''}">${r[0]}</td>` + r.slice(1).map((v, j) =>
      `<td class="${v === best[j] && v > 0 ? 'best' : ''}" style="background:${col(v)};color:${v > 55 ? '#fff' : 'var(--ink)'}" title="${r[0]}, ${HEAT.cols[j]}: ${v.toFixed(1)}%">${v.toFixed(1)}</td>`).join('') + '</tr>'
  }
  $('#heat').innerHTML = h + '</table><p class="note">Success (%) at a 100 s budget. Each family has 100 episodes, base and each perturbation 60, perturbed pools 240. RoboLive: mean of three runs. Outlined: best in column.</p>'
})()

/* ------------------------------------------------------------------ stills that can become videos later */
$$('[data-video]').forEach(f => {
  const src = f.dataset.video, img = $('img', f)
  if (!src || !img) return
  const v = el('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none'; v.poster = img.src; v.dataset.src = src
  v.setAttribute('aria-label', img.alt); img.replaceWith(v); inView.observe(v)
})

/* ------------------------------------------------------------------ lightbox + bib */
const LB = $('#lightbox'), lbImg = $('img', LB), lbVid = $('video', LB), lbCap = el('p', 'lb-cap'); LB.appendChild(lbCap)
function openLightbox({ img, video, poster, cap = '' }) {
  lbImg.hidden = !img; lbVid.hidden = !video; lbCap.textContent = cap
  if (img) lbImg.src = img
  if (video) { lbVid.poster = poster || ''; lbVid.src = video; lbVid.play().catch(() => {}) }
  LB.classList.add('on'); LB.setAttribute('aria-hidden', 'false'); $('.lb-close', LB).focus()
}
function closeLightbox() { LB.classList.remove('on'); LB.setAttribute('aria-hidden', 'true'); lbVid.pause(); lbVid.removeAttribute('src'); lbVid.load() }
$$('.zoomable').forEach(f => {
  const go = () => openLightbox({ img: $('img', f).src, cap: $('figcaption', f)?.textContent.replace(' Click to enlarge.', '') })
  f.addEventListener('click', go); f.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go() } })
})
LB.addEventListener('click', e => { if (e.target !== lbVid) closeLightbox() })
addEventListener('keydown', e => { if (e.key === 'Escape' && LB.classList.contains('on')) closeLightbox() })
$('#copyBib').addEventListener('click', async e => {
  try { await navigator.clipboard.writeText($('#bibText').textContent); e.target.textContent = 'Copied' } catch { e.target.textContent = 'Select and copy' }
  setTimeout(() => (e.target.textContent = 'Copy'), 1600)
})
