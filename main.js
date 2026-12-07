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
    ['OpenRUA (Gemini)', 0, 0, 1.0, 0, 0.4, 1.7, 0, 0, 0],
    ['AgenticRoboRL', 10.0, 43.0, 24.0, 21.7, 26.7, 28.3, 20.0, 25.0, 33.3],
    ['CaPtain', 90.0, 87.0, 50.0, 81.7, 74.2, 81.7, 71.7, 70.0, 73.3],
    ['RoboLive (ours)', 86.3, 87.0, 75.7, 87.2, 81.9, 81.7, 77.8, 84.4, 83.9],
  ],
}
const TASKS = [
  { k: 'cube', title: 'Put the blue cube in the bowl', text: 'Five distractors on the table. A person moves the cube twice while the arm is reaching for it.',
    m: [[0, 'start'], [9, 'a hand moves the cube'], [15, 'the arm re-targets'], [27, 'moved again by hand'], [33, 'grasped'], [45.5, 'in the bowl']] },
  { k: 'corn', title: 'Put the corn in the bowl', text: 'The corn is taken away twice and put down somewhere else. Grounding reads it again within a fraction of a second.',
    m: [[0, 'start'], [6, 'a hand moves the corn'], [18, 'reach'], [24, 'a hand moves it again'], [39, 'grasped'], [50, 'in the bowl']] },
  { k: 'push', title: 'Push the battery', text: 'A push block among distractors: cube, corn, bowl, apple, and the T block.',
    m: [[0, 'start'], [18, 'reach'], [21, 'pushing'], [30, 'done']] },
  { k: 'rotate', title: 'Rotate the T block', text: 'A turn block on a flat, symmetric object that a box detector struggles to orient.',
    m: [[0, 'start'], [12, 'reach'], [24, 'turning'], [31, 'rotated']] },
  { k: 'point', title: 'Point the end of the T block toward the battery', text: 'A relational goal. A person moves the battery mid-task and the arm re-aims.',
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

/* ------------------------------------------------------------------ 20 Hz page clock */
let ticks = 0
setInterval(() => {
  ticks++
  $('#navTick').textContent = String(ticks).padStart(4, '0')
  $('#footTick').textContent = ticks.toLocaleString()
}, 50)
addEventListener('scroll', () => $('#nav').classList.toggle('scrolled', scrollY > 10), { passive: true })

/* ------------------------------------------------------------------ hero canvas: three clocks scrolling */
;(function hero() {
  const cv = $('#heroCanvas'); let g, W, H
  const fit = () => ([g, W, H] = dpr(cv))
  fit(); addEventListener('resize', fit)
  const speed = 90 // px per second
  const lanes = [{ c: C.orange, kind: 'event' }, { c: C.green, kind: 'read' }, { c: C.blue, kind: 'tick' }]
  const place = () => { // the three lanes sit in the band between the hero text and the legend
    const top = $('.hero-inner').getBoundingClientRect().bottom - cv.getBoundingClientRect().top + 34
    const bot = $('.lanes-legend').getBoundingClientRect().top - cv.getBoundingClientRect().top - 22
    const gap = Math.max(18, Math.min(34, (bot - top) / 3))
    lanes.forEach((L, i) => (L.px = top + gap * (i + .5)))
  }
  place(); addEventListener('resize', place); setTimeout(place, 600)
  // deterministic event times (s) for the composition lane, reads at ~4.4 Hz with jitter, ticks at 20 Hz
  const events = [], reads = []
  for (let t = 0, k = 0; t < 4000; k++) { t += 2.2 + ((k * 7919) % 13) / 4; events.push(t) }
  for (let t = 0, k = 0; t < 4000; k++) { t += .2 + ((k * 104729) % 9) / 200; reads.push(t) }
  const t0 = performance.now()
  function frame(now) {
    const t = (now - t0) / 1000, x0 = W * .5 // "now" line at the centre
    g.clearRect(0, 0, W, H)
    // faint grid
    g.strokeStyle = 'rgba(14,23,38,.045)'; g.lineWidth = 1
    for (let s = Math.floor(t - x0 / speed); s < t + (W - x0) / speed; s++) {
      const x = x0 + (s - t) * speed; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke()
    }
    for (const L of lanes) {
      const y = L.px
      g.strokeStyle = 'rgba(14,23,38,.07)'; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke()
      const tl = t - x0 / speed, tr = t + (W - x0) / speed
      const fade = x => { const d = Math.abs(x - x0) / (W * .5); return Math.max(0, 1 - d) * .9 }
      if (L.kind === 'tick') {
        for (let s = Math.ceil(tl * 20); s < tr * 20; s++) {
          const x = x0 + (s / 20 - t) * speed, past = s / 20 <= t
          g.globalAlpha = fade(x) * (past ? .9 : .25); g.fillStyle = L.c; g.fillRect(x - 1, y - 7, 2, 14)
        }
      } else if (L.kind === 'read') {
        for (const r of reads) {
          if (r < tl || r > tr) continue
          const x = x0 + (r - t) * speed, past = r <= t
          g.globalAlpha = fade(x) * (past ? .9 : .25); g.fillStyle = L.c; g.beginPath(); g.roundRect(x, y - 7, .17 * speed, 14, 4); g.fill()
        }
      } else {
        for (const e of events) {
          if (e < tl || e > tr) continue
          const x = x0 + (e - t) * speed, past = e <= t
          g.globalAlpha = fade(x) * (past ? .95 : .25); g.fillStyle = L.c; g.beginPath(); g.roundRect(x, y - 8, .9 * speed, 16, 5); g.fill()
        }
      }
    }
    g.globalAlpha = 1
    // the "now" line
    const y0 = lanes[0].px - 26, y1 = lanes[2].px + 22
    const grd = g.createLinearGradient(0, y0, 0, y1)
    grd.addColorStop(0, 'rgba(255,77,46,.9)'); grd.addColorStop(1, 'rgba(255,77,46,0)')
    g.fillStyle = grd; g.fillRect(x0 - 1, y0, 2, y1 - y0)
    g.fillStyle = C.live; g.beginPath(); g.arc(x0, y0, 4, 0, 7); g.fill()
    g.font = '600 11px IBM Plex Mono'; g.textAlign = 'center'; g.fillText('now', x0, y0 - 9); g.textAlign = 'left'
    if (!reduced) requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
})()

/* ------------------------------------------------------------------ reveal + counters */
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return
  e.target.classList.add('in'); io.unobserve(e.target)
  e.target.dispatchEvent(new CustomEvent('reveal'))
}), { threshold: .15 })
$$('.reveal').forEach(el => io.observe(el))
$$('.count').forEach(el => {
  const to = +el.dataset.to, dec = +(el.dataset.dec || 0), pre = el.dataset.prefix || ''
  const card = el.closest('.reveal')
  card.addEventListener('reveal', () => {
    const t0 = performance.now(), dur = 1400
    const step = now => {
      const f = Math.min(1, (now - t0) / dur), e = 1 - (1 - f) ** 3
      el.innerHTML = pre + (to * e).toFixed(dec)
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

/* ------------------------------------------------------------------ race */
;(function race() {
  const box = $('#raceBars'), rng = $('#raceRange'), tEl = $('#raceT')
  box.innerHTML = METHODS.map((m, i) => `<div class="rrow"><div class="rname ${m.ours ? 'ours' : ''}">${m.name}</div>
    <div class="rtrack"><div class="rfill ${m.ours ? 'ours' : ''}" style="background:${m.ours ? '' : m.c}"></div></div>
    <div class="rval">0.0%</div></div>`).join('')
  const rows = $$('.rrow', box)
  function draw(p) {
    const t = posToT(p)
    rng.style.setProperty('--p', (p * 100) + '%')
    tEl.textContent = t < 100 ? t.toFixed(t < 20 ? 1 : 0) : Math.round(t)
    METHODS.forEach((m, i) => {
      const v = srAt(m.sr, t), r = rows[i]
      $('.rfill', r).style.width = v + '%'
      const val = $('.rval', r); val.textContent = v.toFixed(1) + '%'; val.classList.toggle('zero', v < .05)
    })
  }
  rng.addEventListener('input', () => { stop(); draw(rng.value / 1000) })
  let raf = null
  function stop() { if (raf) cancelAnimationFrame(raf); raf = null; $('#racePlay').classList.remove('on') }
  $('#racePlay').addEventListener('click', () => {
    if (raf) return stop()
    const t0 = performance.now(), dur = 9000
    $('#racePlay').classList.add('on')
    const step = now => {
      const f = Math.min(1, (now - t0) / dur); rng.value = f * 1000; draw(f)
      raf = f < 1 ? requestAnimationFrame(step) : null
    }
    raf = requestAnimationFrame(step)
  })
  draw(rng.value / 1000)
  $('.race').addEventListener('reveal', () => $('#racePlay').click())
})()

/* ------------------------------------------------------------------ generic animated bars */
function hbars(el, rows, { max, log = false, unit = '', dec = 1, lowerBetter = false } = {}) {
  const f = v => v == null ? 0 : log ? Math.max(2, (Math.log10(v) - 2.8) / (Math.log10(max) - 2.8) * 100) : v / max * 100
  el.innerHTML = rows.map(r => `<div class="hrow"><div class="lab ${r.ours ? 'ours' : ''}">${r.n}</div>
    <div class="bar"><i class="${r.ours ? 'ours' : ''}" data-w="${f(r.v)}"></i></div>
    <div class="v">${r.v == null ? (r.none || '–') : (r.fmt || (v => v.toFixed(dec)))(r.v) + unit}</div></div>`).join('')
  const go = () => $$('i', el).forEach(i => i.style.width = i.dataset.w + '%')
  if (el.closest('.reveal')?.classList.contains('in')) requestAnimationFrame(() => requestAnimationFrame(go))
  else el.closest('.reveal')?.addEventListener('reveal', go, { once: true })
}
hbars($('#idleBars'), METHODS.map(m => ({ n: m.name, ours: m.ours, v: m.idle, none: 'no success' })), { max: 360, unit: ' s' })
hbars($('#tokBars'), METHODS.filter(m => m.tok).map(m => ({ n: m.name, ours: m.ours, v: m.tok, fmt: v => (v / 1e3).toFixed(1) + 'k' })),
  { max: 60e3, log: true })

/* ------------------------------------------------------------------ loops: three live tracks */
;(function loops() {
  const L = $$('.loop')
  L.forEach(l => l.addEventListener('click', () => { const o = l.classList.contains('open'); L.forEach(x => x.classList.remove('open')); if (!o) l.classList.add('open') }))
  L[1].classList.add('open')
  const cvs = L.map(l => $('canvas', l)); let ctx = cvs.map(dpr)
  addEventListener('resize', () => (ctx = cvs.map(dpr)))
  const span = 6 // seconds visible
  const t0 = performance.now()
  function frame(now) {
    const t = (now - t0) / 1000
    ctx.forEach(([g, W, H], k) => {
      g.clearRect(0, 0, W, H)
      const sx = s => W - (t - s) / span * W
      g.strokeStyle = C.line; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke()
      if (k === 0) { // composition: a request, then a block of plan
        for (let s = Math.floor((t - span) / 3) * 3; s <= t; s += 3) {
          const x = sx(s), w = Math.min(sx(s + 1.1), sx(t)) - x
          if (w > 0) { g.fillStyle = C.orange; g.beginPath(); g.roundRect(x, H / 2 - 11, w, 22, 6); g.fill() }
          if (w > 70) { g.fillStyle = '#fff'; g.font = '600 12px IBM Plex Mono'; g.fillText('[{"grasp": "bowl"}, …]', x + 8, H / 2 + 4) }
        }
      } else if (k === 1) { // reads, about 4.4 per second
        for (let s = Math.floor((t - span) / .227) * .227; s <= t; s += .227) {
          const x = sx(s), w = Math.min(sx(s + .19), sx(t)) - x
          if (w > 0) { g.fillStyle = C.green; g.globalAlpha = .9; g.beginPath(); g.roundRect(x, H / 2 - 9, w, 18, 4); g.fill(); g.globalAlpha = 1 }
        }
      } else { // 20 Hz ticks
        for (let s = Math.floor((t - span) * 20) / 20; s <= t; s += .05) {
          const x = sx(s); g.fillStyle = C.blue; g.fillRect(x - 1, H / 2 - 9, 2, 18)
        }
      }
      g.fillStyle = C.live; g.fillRect(W - 2, 4, 2, H - 8)
    })
    if (!reduced) requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
})()

/* ------------------------------------------------------------------ attention tabs */
$$('.attn-tabs button').forEach(b => b.addEventListener('click', () => {
  $$('.attn-tabs button').forEach(x => x.classList.toggle('on', x === b))
  $$('.attn-img').forEach((im, i) => im.classList.toggle('on', i === +b.dataset.q))
}))
let attnAuto = setInterval(() => { const on = $('.attn-tabs button.on'); const nx = on.nextElementSibling || on.parentElement.firstElementChild; nx.click() }, 3200)
$('.attn').addEventListener('pointerenter', () => clearInterval(attnAuto))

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
  requestAnimationFrame(() => requestAnimationFrame(() => $$('#groundBars i').forEach(i => i.style.width = i.dataset.w + '%')))
}
$$('#groundSeg button').forEach(b => b.addEventListener('click', () => {
  $$('#groundSeg button').forEach(x => x.classList.toggle('on', x === b)); ground(b.dataset.m)
}))
ground('err')

/* ------------------------------------------------------------------ real robot theater */
;(function theater() {
  const v = $('#theaterVideo'), th = $('#thumbs')
  th.innerHTML = TASKS.map((t, i) => `<div class="thumb" data-i="${i}"><img src="assets/img/real_${t.k}.jpg" alt="">
    <video muted loop playsinline preload="none" src="assets/video/real_${t.k}.mp4"></video><span>${t.title}</span></div>`).join('')
  $$('.thumb', th).forEach(el => {
    const pv = $('video', el)
    el.addEventListener('pointerenter', () => { pv.currentTime = 8; pv.playbackRate = 2; pv.play().catch(() => {}) })
    el.addEventListener('pointerleave', () => pv.pause())
    el.addEventListener('click', () => pick(+el.dataset.i))
  })
  let cur = -1
  function pick(i) {
    cur = i; const t = TASKS[i]
    $$('.thumb', th).forEach((el, j) => el.classList.toggle('on', j === i))
    v.src = `assets/video/real_${t.k}.mp4`; v.poster = `assets/img/real_${t.k}.jpg`
    v.playbackRate = +$('.theater-speed .on').dataset.s; v.play().catch(() => {})
    $('#theaterTitle').textContent = t.title; $('#theaterText').textContent = t.text
    $('#theaterMoments').innerHTML = t.m.map(([s, l]) => `<li data-s="${s}"><span class="t">${s} s</span><span>${l}</span></li>`).join('')
    $$('#theaterMoments li').forEach(li => li.addEventListener('click', () => { v.currentTime = +li.dataset.s; v.play() }))
  }
  v.addEventListener('timeupdate', () => {
    $('#theaterTime').textContent = v.currentTime.toFixed(1) + ' s'
    let on = null; $$('#theaterMoments li').forEach(li => { if (+li.dataset.s <= v.currentTime + .05) on = li })
    $$('#theaterMoments li').forEach(li => li.classList.toggle('on', li === on))
  })
  v.addEventListener('ended', () => pick((cur + 1) % TASKS.length))
  $$('.theater-speed button').forEach(b => b.addEventListener('click', () => {
    $$('.theater-speed button').forEach(x => x.classList.toggle('on', x === b)); v.playbackRate = +b.dataset.s
    $('.live-pill').lastChild.textContent = b.dataset.s === '1' ? 'real time' : b.dataset.s + '× speed'
  }))
  pick(0)
})()

/* ------------------------------------------------------------------ real robot comparison */
function realTab(m) {
  const k = m === 'wall' ? 2 : 1, max = 350
  $('#realTab').innerHTML = REAL.map(r => `<div class="rt-task"><div class="tn">${r.t}</div><div class="rt-bars">` +
    [['MotorMind', r.mm], ['ASPIRE', r.as], ['RoboLive', r.rl]].map(([w, d]) => {
      const v = d[k], pct = v == null ? 0 : v / max * 100
      const lab = v == null ? `0/5 succeeded` : `${v.toFixed(1)} s · ${d[0]}/5`
      return `<div class="rt-bar"><span class="who ${w === 'RoboLive' ? 'ours' : ''}">${w}</span><div class="tr">
        <i class="${w === 'RoboLive' ? 'ours' : ''}" data-w="${pct}"></i><em data-l="${pct}" style="left:0">${lab}</em></div></div>`
    }).join('') + '</div></div>').join('')
  const go = () => { $$('#realTab i').forEach(i => i.style.width = i.dataset.w + '%'); $$('#realTab em').forEach(e => e.style.left = `calc(${e.dataset.l}% + 8px)`) }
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
function mov(m) {
  hbars($('#movBars'), MOV[m].rows, { max: 60, unit: '%' }); $('#movNote').textContent = MOV[m].note
  requestAnimationFrame(() => requestAnimationFrame(() => $$('#movBars i').forEach(i => i.style.width = i.dataset.w + '%')))
}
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
  $('#heat').innerHTML = h + '</table><p class="note">Success (%) at a 200 s budget. Each family has 100 episodes, base and each perturbation 60, perturbed pools 240. RoboLive: mean of three runs. Outlined: best in column.</p>'
})()

/* ------------------------------------------------------------------ lightbox + bib */
$$('.zoomable').forEach(f => f.addEventListener('click', () => { const lb = $('#lightbox'); $('img', lb).src = $('img', f).src; lb.classList.add('on') }))
$('#lightbox').addEventListener('click', e => e.currentTarget.classList.remove('on'))
addEventListener('keydown', e => { if (e.key === 'Escape') $('#lightbox').classList.remove('on') })
$('#copyBib').addEventListener('click', async e => {
  try { await navigator.clipboard.writeText($('#bibText').textContent); e.target.textContent = 'Copied' } catch { e.target.textContent = 'Select and copy' }
  setTimeout(() => (e.target.textContent = 'Copy'), 1600)
})
