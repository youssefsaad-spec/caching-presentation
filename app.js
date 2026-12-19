/* Caching Guide – engine: layout, routing, scene drawing, slow animation runtime */
(() => {
const $ = (s, r = document) => r.querySelector(s);
const SVGNS = 'http://www.w3.org/2000/svg';
const ICONS = {
  timer:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
  zap:'<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  db:'<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5M3 12a9 3 0 0 0 18 0"/>',
  server:'<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6 6h.01M6 18h.01"/>',
  check:'<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  tick:'<path d="m5 12 5 5 9-10"/>',
  alert:'<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3Z"/><path d="M12 9v4M12 17h.01"/>',
  bulb:'<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4"/>',
  spark:'<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.7 1.8L21.5 18.5l-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z"/>',
  lock:'<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  trash:'<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  key:'<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9m-3 3 3 3"/>',
  act:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6"/>',
  chev:'<path d="m9 6 6 6-6 6"/>',
  eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  layers:'<path d="m12 2 10 5-10 5L2 7zM2 17l10 5 10-5M2 12l10 5 10-5"/>',
  share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  play:'<path d="m6 3 14 9-14 9z"/>',
  pause:'<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>',
  edit:'<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  gauge:'<path d="m12 14 4-4M3.3 19a10 10 0 1 1 17.4 0"/>'
};
window.ICONS = ICONS;
const ic = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24">${ICONS[n] || ''}</svg>`;
window.ic = ic;

const D = window.DECK;               // { topics:[], steps:[] }
const N = D.steps.length;
const FOLDER = '<svg class="folder" viewBox="0 0 22 18"><path d="M1 3a2 2 0 0 1 2-2h5l2 2h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2z" fill="COLOR" stroke="#1d1b18" stroke-width="1.4"/></svg>';

/* ---------- state ---------- */
let cur = -1, token = 0, paused = false, speed = 1;
const SPEEDS = [0.6, 1, 1.5];
let visited = new Set(), lastTopic = -1;
try { visited = new Set(JSON.parse(localStorage.getItem('caching-visited') || '[]')); } catch (e) {}
const topicOf = i => D.steps[i].topic;

/* ---------- chrome: sidebar, stepper, learn list ---------- */
function buildChrome() {
  $('#side-count').textContent = `${N} steps`;
  $('#chip-steps').textContent = `${N} steps`;
  const tree = $('#tree');
  tree.innerHTML = D.topics.map((t, ti) => {
    const items = D.steps.map((s, i) => ({ s, i })).filter(o => o.s.topic === ti);
    return `<div class="grp" data-t="${ti}"><button type="button" aria-expanded="false">${ic('chev', 'chev')}${FOLDER.replace('COLOR', t.color)}<span>${String(ti + 1).padStart(2, '0')}. ${t.name}</span><span class="count" data-c="${ti}">0/${items.length}</span></button>
    <ul>${items.map(o => `<li><a href="#/${o.i + 1}" data-i="${o.i}">${ic('file')}<span>${o.s.name}</span></a></li>`).join('')}</ul></div>`;
  }).join('');
  tree.querySelectorAll('.grp > button').forEach(b => b.onclick = () => {
    const g = b.parentElement; g.classList.toggle('open'); b.setAttribute('aria-expanded', g.classList.contains('open'));
  });
  $('#steps').innerHTML = D.steps.map((s, i) => `<li data-i="${i}"><button type="button" aria-label="Step ${i + 1}: ${s.name}"><span class="dot">${i + 1}</span><span class="lb">${s.lb || s.short || s.name}</span></button></li>`).join('');
  $('#steps').querySelectorAll('li').forEach(li => li.onclick = () => nav(+li.dataset.i));
}

function updateChrome() {
  const t = topicOf(cur);
  document.querySelectorAll('.grp').forEach(g => {
    const on = +g.dataset.t === t;
    if (t !== lastTopic) { g.classList.toggle('open', on); g.firstElementChild.setAttribute('aria-expanded', on); }
  });
  lastTopic = t;
  document.querySelectorAll('#tree a').forEach(a => {
    const i = +a.dataset.i;
    a.classList.toggle('on', i === cur);
    a.classList.toggle('done', visited.has(i) && i !== cur);
    a.querySelector('svg').innerHTML = visited.has(i) && i !== cur ? ICONS.tick : ICONS.file;
  });
  D.topics.forEach((tp, ti) => {
    const ids = D.steps.map((s, i) => s.topic === ti ? i : -1).filter(i => i >= 0);
    const n = ids.filter(i => visited.has(i)).length;
    document.querySelector(`[data-c="${ti}"]`).textContent = `${n}/${ids.length}`;
  });
  document.querySelectorAll('#steps li').forEach(li => {
    const i = +li.dataset.i;
    li.classList.toggle('cur', i === cur);
    li.classList.toggle('done', i < cur);
  });
  $('#stepper-n').textContent = `Step ${cur + 1} of ${N}`;
  $('#prog-txt').textContent = `${visited.size} / ${N}`;
  $('#prog-bar').style.width = `${visited.size / N * 100}%`;
  $('#crumb').textContent = `Topic ${t + 1} of ${D.topics.length}  /  ${D.topics[t].name}`;
}

function renderPanel(s) {
  $('#st-n').textContent = `Step ${cur + 1} / ${N}`;
  const tag = $('#st-tag'); tag.className = 'tag ' + s.tag[0]; tag.textContent = s.tag[1];
  let h = `<h2>${s.title}</h2>` + s.p.map(p => `<p>${p}</p>`).join('');
  if (s.list) h += `<ol>${s.list.map(l => `<li><span>${l}</span></li>`).join('')}</ol>`;
  if (s.after) h += s.after.map(p => `<p>${p}</p>`).join('');
  if (s.pc) h += `<div class="pc">${s.pc.pros ? `<div class="pro"><h4>Pros</h4>${s.pc.pros.map(x => `<div><i>+</i><span>${x}</span></div>`).join('')}</div>` : ''}${s.pc.cons ? `<div class="con"><h4>Cons</h4>${s.pc.cons.map(x => `<div><i>–</i><span>${x}</span></div>`).join('')}</div>` : ''}</div>`;
  if (s.callout) { const c = s.callout; h += `<div class="callout ${c.t}"><span class="ic">${ic(c.ic || 'bulb')}</span><div><div class="k">${c.k}</div><p>${c.x}</p></div></div>`; }
  if (s.changed) h += `<div class="changed"><h4>What changed</h4>${s.changed.map(c => `<div><i class="${c[0] === '+' ? 'p' : c[0] === '~' ? 'm' : 'x'}">${c[0] === 'x' ? '–' : c[0]}</i><span>${c[1]}</span></div>`).join('')}</div>`;
  const b = $('#st-body'); b.innerHTML = h; b.classList.remove('swap'); void b.offsetWidth; b.classList.add('swap'); b.scrollTop = 0;
  $('#back').disabled = cur === 0;
  $('#next-txt').textContent = cur === N - 1 ? 'Start over' : 'Next: ' + (D.steps[cur + 1].short || D.steps[cur + 1].name);
}

/* ---------- node drawing ---------- */
const INK = 'var(--ink)';
function iconSvg(name, x, y, sz, stroke = '#1d1b18', sw = 2) {
  return `<svg x="${x}" y="${y}" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
}
/* Rounded isometric shapes — geometry, gradients and shading follow the design reference */
const GRAD = {
  blue:   [['#dfebf9', '#cde0f5'], ['#bcd3ef', '#a9c5e8']],
  green:  [['#e2f2d7', '#d1e9c2'], ['#c3e1b2', '#b3d79f']],
  violet: [['#f2eaf9', '#e6dbf4'], ['#d9cbef', '#cbbae6']],
  amber:  [['#fff3d6', '#fee7b8'], ['#fcdb9c', '#f6cd82']]
};
const EDGE = '#211e1b';
const gradDefs = () => Object.entries(GRAD).map(([k, [t, s]]) =>
  `<linearGradient id="g-${k}-top" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="${t[0]}"/><stop offset="1" stop-color="${t[1]}"/></linearGradient>` +
  `<linearGradient id="g-${k}-side" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s[0]}"/><stop offset="1" stop-color="${s[1]}"/></linearGradient>`).join('') +
  `<linearGradient id="g-slab-top" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#f7f0e7"/><stop offset="1" stop-color="#f0e7dc"/></linearGradient>` +
  `<linearGradient id="g-slab-side" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ece2d5"/><stop offset="1" stop-color="#e3d7c8"/></linearGradient>` +
  `<linearGradient id="g-store-top" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#f6f1fa"/><stop offset="1" stop-color="#ece4f4"/></linearGradient>` +
  `<linearGradient id="g-store-side" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2d8ee"/><stop offset="1" stop-color="#d6c9e6"/></linearGradient>` +
  `<linearGradient id="cyl-sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff" stop-opacity=".35"/><stop offset=".55" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#4b2f6b" stop-opacity=".08"/></linearGradient>` +
  `<filter id="blur-sm" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter>` +
  `<filter id="blur-lg" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6.5"/></filter>`;

/* closed polygon with every corner rounded by a quadratic curve of radius r */
function roundPoly(pts, r) {
  const f = v => +v.toFixed(2), n = pts.length;
  return pts.map((P, i) => {
    const A = pts[(i + n - 1) % n], B = pts[(i + 1) % n];
    const toward = Q => { const dx = Q[0] - P[0], dy = Q[1] - P[1], L = Math.hypot(dx, dy), t = Math.min(r, L / 2) / L; return [P[0] + dx * t, P[1] + dy * t]; };
    const a = toward(A), b = toward(B);
    return `${i ? 'L' : 'M'}${f(a[0])},${f(a[1])} Q${f(P[0])},${f(P[1])} ${f(b[0])},${f(b[1])}`;
  }).join(' ') + ' Z';
}

function cube(id, n) {
  const W = n.w || 56, dh = W * .5, wall = W * .84, hw = wall / 2, r = W * .18;
  const col = n.color || 'blue';
  const T = [0, -dh - hw], RT = [W, -hw], RB = [W, hw], B = [0, dh + hw], LB = [-W, hw], LT = [-W, -hw], M = [0, dh - hw];
  const hex = roundPoly([T, RT, RB, B, LB, LT], r);
  const top = roundPoly([T, RT, M, LT], r * .9);
  const right = roundPoly([M, RT, RB, B], r * .9);
  const u = (p, q, d) => { const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy); return [p[0] + dx / L * d, p[1] + dy / L * d]; };
  const a = u(LT, M, r * .7), b = u(RT, M, r * .7), s = u(M, LT, r * .8), e = u(M, RT, r * .8);
  const crease = `M${a} L${s} Q${M} ${e} L${b}`;
  const gloss = roundPoly([[0, T[1] + 3], [W - 8, -hw - 1], [0, M[1] - 8], [-W + 8, -hw - 1]], r * .6);
  const isz = W * .43, fs = W * .25;
  return `<g id="n-${id}" transform="translate(${n.x} ${n.y})">
  <path d="${hex}" transform="translate(0 ${W * .16})" fill="#6b5236" opacity=".26" filter="url(#blur-lg)"/>
  <g id="n-${id}-b" style="transform-box:fill-box;transform-origin:center">
  <path d="${hex}" fill="url(#g-${col}-side)"/>
  <path d="${right}" fill="#3a2a14" opacity=".05"/>
  <path d="${top}" fill="url(#g-${col}-top)"/>
  <path d="${gloss}" fill="#fff" opacity=".22" filter="url(#blur-sm)"/>
  <path d="${crease}" transform="translate(0 1.4)" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6" stroke-linecap="round"/>
  <path d="${crease}" transform="translate(0 3.4)" fill="none" stroke="#5a4123" stroke-opacity=".07" stroke-width="2.4" stroke-linecap="round"/>
  <path d="${hex}" fill="none" stroke="${EDGE}" stroke-width="1.9" stroke-linejoin="round"/>
  ${n.icon ? iconSvg(n.icon, -isz / 2, (T[1] + M[1]) / 2 - isz / 2, isz, EDGE, 1.9) : ''}
  <text class="node-label" text-anchor="middle" y="${M[1] + fs * .95}" font-size="${fs * 1.05}">${n.label || ''}</text>
  ${n.sub ? `<text text-anchor="middle" y="${M[1] + fs * .95 + fs * .95}" font-size="${fs * .82}" fill="#211e1b" font-weight="600">${n.sub}</text>` : ''}</g></g>`;
}

function cyl(id, n) {
  const rw = n.w || 52, rh = rw * .3, h = n.h || 84, y0 = -h / 2;
  const body = n.fill || 'url(#g-store-side)', top = n.top || 'url(#g-store-top)';
  const shape = `M${-rw},${y0} V${y0 + h} A${rw},${rh} 0 0 0 ${rw},${y0 + h} V${y0} A${rw},${rh} 0 0 0 ${-rw},${y0} Z`;
  return `<g id="n-${id}" transform="translate(${n.x} ${n.y})">
  <ellipse cx="0" cy="${h / 2 + rh * .5}" rx="${rw * 1.1}" ry="${rh * 1.05}" fill="#6b5236" opacity=".26" filter="url(#blur-lg)" transform="translate(0 ${rw * .16})"/>
  <g id="n-${id}-b" style="transform-box:fill-box;transform-origin:center">
  <path id="n-${id}-body" d="M${-rw},${y0} V${y0 + h} A${rw},${rh} 0 0 0 ${rw},${y0 + h} V${y0}" fill="${body}" style="transition:fill .6s"/>
  <path d="M${-rw},${y0} V${y0 + h} A${rw},${rh} 0 0 0 ${rw},${y0 + h} V${y0}" fill="url(#cyl-sheen)"/>
  <path d="M${-rw + 2},${y0 + h - 2} A${rw},${rh} 0 0 0 ${rw - 2},${y0 + h - 2}" fill="none" stroke="#7fc278" stroke-width="2.4" stroke-linecap="round" opacity=".85"/>
  <path d="${shape}" fill="none" stroke="${EDGE}" stroke-width="1.9" stroke-linejoin="round"/>
  <ellipse cx="0" cy="${y0}" rx="${rw}" ry="${rh}" fill="${top}" stroke="${EDGE}" stroke-width="1.9"/>
  ${iconSvg('db', -13, y0 + h * .4, 26, EDGE, 1.9)}</g>
  ${n.label ? `<g class="pill" transform="translate(${n.lx ?? rw + 62} ${n.ly ?? 22})"><rect x="-50" y="-15" width="100" height="30" rx="14"/><text text-anchor="middle" y="5" font-size="13.5">${n.label}</text></g>` : ''}</g>`;
}

const PEOPLE = ['#c9b6e8', '#f6c28a', '#a6d38b', '#9ec3ea', '#f6d77f'];
function users(id, n) {
  const w = n.sm ? 78 : 105, h = w * .5, T = 11, r = 14;
  const sp = n.sm ? [[-30, -4], [0, -14], [30, -4], [-12, 12], [18, 10]] : [[-52, 0], [-26, -12], [0, -22], [26, -12], [52, 0], [-30, 16], [-4, 8], [22, 18], [0, 28]];
  const hex = roundPoly([[-w, 0], [0, -h], [w, 0], [w, T], [0, h + T], [-w, T]], r);
  let ppl = '';
  sp.forEach(([x, y], i) => { const c = PEOPLE[i % 5]; ppl += `<g transform="translate(${x} ${y - 6})"><rect x="-8" y="-26" width="16" height="28" rx="8" fill="${c}" stroke="${EDGE}" stroke-width="1.7"/><circle cx="0" cy="-33" r="8.5" fill="#fbf3e6" stroke="${EDGE}" stroke-width="1.7"/></g>`; });
  return `<g id="n-${id}" transform="translate(${n.x} ${n.y})">
  <path d="${hex}" transform="translate(0 9)" fill="#6b5236" opacity=".26" filter="url(#blur-lg)"/>
  <path d="${hex}" fill="url(#g-slab-side)"/>
  <path d="${roundPoly([[-w, 0], [0, -h], [w, 0], [0, h]], r)}" fill="url(#g-slab-top)"/>
  <path d="${hex}" fill="none" stroke="${EDGE}" stroke-width="1.9" stroke-linejoin="round"/>${ppl}
  <g class="pill" transform="translate(0 ${h + 40})"><rect x="${-(n.label.length * 4.6 + 26)}" y="-16" width="${n.label.length * 9.2 + 52}" height="32" rx="16"/><text text-anchor="middle" y="5.5" font-size="14">${n.label}</text></g></g>`;
}
function pillNode(id, n) {
  const w = n.text.length * 7.6 + 30;
  return `<g id="n-${id}" transform="translate(${n.x} ${n.y})" class="pill"><rect x="${-w / 2}" y="-16" width="${w}" height="32" rx="12"/><text text-anchor="middle" y="5" font-size="13">${n.text}</text></g>`;
}
const DRAW = { cube, cyl, users, pill: pillNode };

/* ---------- scene render ---------- */
const svg = $('#svg'), ov = $('#overlay'), capEl = $('#caption');
let NODES = {};
function padPath(n) {
  /* isometric ground pad under a node: [half-width, centre-y] */
  let hw, cy;
  if (n.k === 'cube') { const W = n.w || 56; hw = W * 1.3; cy = W * .84 / 2 + 6; }
  else if (n.k === 'cyl') { const rw = n.w || 52; hw = rw * 1.5; cy = (n.h || 84) / 2 - 2; }
  else if (n.k === 'users') { hw = (n.sm ? 78 : 105) + 24; cy = 10; }
  else return '';
  return roundPoly([[0, cy - hw / 2], [hw, cy], [0, cy + hw / 2], [-hw, cy]], 9);
}
function renderScene(s, land) {
  NODES = s.nodes || {};
  let h = `<defs>${gradDefs()}<marker id="ah" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" style="fill:var(--ink)"/></marker></defs>`;
  h += '<g id="pads">' + (land ? Object.values(NODES) : []).map(n => { const d = padPath(n); return d ? `<g transform="translate(${n.x} ${n.y})"><path class="pad" d="${d}"/></g>` : ''; }).join('') + '</g>';
  (s.edges || []).forEach(([a, b, o]) => { const [p, q] = ends(a, b, 0); h += `<line id="e-${a}-${b}" x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" style="stroke:var(--ink)" stroke-width="2.4" ${o && o.dash ? 'stroke-dasharray="6 5"' : ''} ${o && o.one ? 'marker-end="url(#ah)"' : 'marker-start="url(#ah)" marker-end="url(#ah)"'}/>`; });
  Object.entries(NODES).forEach(([id, n]) => { h += DRAW[n.k](id, n).replace(/^(<g [^>]*>)/, '$1<g class="land">').replace(/<\/g>\s*$/, '</g></g>'); });
  h += s.svg || '';
  h += '<g id="pk"></g>';
  svg.innerHTML = h;
  ov.innerHTML = s.overlay || '';
  document.querySelector('#legend').style.visibility = s.noLegend ? 'hidden' : 'visible';
  return land ? landScene(s) : 0;
}

/* ---------- landing: nodes drop in, connectors draw themselves, pads ripple out ---------- */
const EXPO = 'cubic-bezier(.16,1,.3,1)';
function landScene(s) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
  const A = (el, kf, o) => el.animate(kf, { fill: 'backwards', easing: EXPO, ...o });
  const myTok = token;
  const nodes = [...svg.querySelectorAll('.land')];
  const edges = [...svg.querySelectorAll('line[id^="e-"]')];
  const pads = [...svg.querySelectorAll('.pad')];
  const extras = [...svg.children].filter(e => !e.matches('defs,#pads,#pk,line[id^="e-"],g[id^="n-"]') && !e.classList.contains('hidden'));
  let end = 0;
  nodes.forEach((g, i) => { const d = 60; A(g, [{ opacity: 0, transform: 'translateY(-26px) scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: d }); end = Math.max(end, d + 700); });
  const e0 = Math.min(end - 380, 520), step = edges.length > 1 ? Math.min(150, 700 / (edges.length - 1)) : 0;
  edges.forEach((l, i) => {
    const d = e0 + i * step, dur = 560, L = l.getTotalLength();
    const dashed = l.hasAttribute('stroke-dasharray'), ms = l.getAttribute('marker-start'), me = l.getAttribute('marker-end');
    if (ms) l.removeAttribute('marker-start'); if (me) l.removeAttribute('marker-end');
    const an = A(l, dashed ? [{ opacity: 0 }, { opacity: 1 }] : [{ strokeDasharray: `${L} ${L}`, strokeDashoffset: L + 3 }, { strokeDasharray: `${L} ${L}`, strokeDashoffset: 0 }], { duration: dur, delay: d, easing: 'cubic-bezier(.65,0,.35,1)' });
    an.onfinish = () => { if (myTok === token) { if (ms) l.setAttribute('marker-start', ms); if (me) l.setAttribute('marker-end', me); } };
    end = Math.max(end, d + dur);
  });
  const p0 = Math.max(end - 220, 0);
  pads.forEach((p, i) => { const d = p0 + i * 90; const an = A(p, [{ opacity: 0, transform: 'scale(.35)' }, { opacity: 1, transform: 'none', offset: .5 }, { opacity: 0, transform: 'scale(1.06)' }], { duration: 1100, delay: d, fill: 'both' }); an.onfinish = () => p.remove(); end = Math.max(end, d + 700); });
  extras.forEach(e => A(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 60 }));
  return end + 120;
}
function ends(a, b, off) {
  const A = NODES[a], B = NODES[b], dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  /* users plate is a diamond (half-width w, half-height w/2): leave from its true edge, not a circle */
  const edge = (N, ux, uy) => { if (N.k !== 'users') return N.r || 60; const w = N.sm ? 78 : 105; return 1 / (Math.abs(ux) / w + Math.abs(uy) / (w / 2)) + 8; };
  const ra = edge(A, ux, uy), rb = edge(B, -ux, -uy), px = -uy * off, py = ux * off;
  return [[A.x + ux * ra + px, A.y + uy * ra + py], [B.x - ux * rb + px, B.y - uy * rb + py]];
}

/* ---------- metrics tiles ---------- */
const fmt = (v, u) => Math.round(v).toLocaleString('en-US') + (u || '');
function tile(i, m, animate) {
  const box = $('#metrics');
  let el = box.children[i];
  if (!el) { el = document.createElement('div'); el.innerHTML = '<div class="lbl"></div><div class="val"></div>'; box.appendChild(el); }
  if (m.l != null) el.querySelector('.lbl').innerHTML = (m.ic ? ic(m.ic) : '') + m.l;
  el.className = 'tile ' + (m.t || '');
  const val = el.querySelector('.val');
  if (typeof m.v === 'number') {
    const from = typeof el._v === 'number' ? el._v : m.v; el._v = m.v;
    if (animate && from !== m.v) {
      const t0 = performance.now(), dur = m.dur || 1400, mytok = token;
      const f = now => { if (mytok !== token && !m.force) { val.textContent = fmt(m.v, m.u); return; } const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3); val.textContent = fmt(from + (m.v - from) * e, m.u); if (p < 1) requestAnimationFrame(f); };
      requestAnimationFrame(f);
    } else val.textContent = fmt(m.v, m.u);
  } else { el._v = null; val.textContent = m.v; }
  if (animate) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
}
function setTiles(arr, animate) {
  const box = $('#metrics');
  while (box.children.length > arr.length) box.lastChild.remove();
  arr.forEach((m, i) => tile(i, m, animate));
}

/* ---------- time base (pausable, speed-scaled, cancellable) ---------- */
const ease = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
function anim(ms, fn, t) {
  return new Promise((res, rej) => {
    let el = 0, last = performance.now();
    const f = now => {
      if (t !== token) return rej('x');
      if (!paused) el += (now - last) * speed; last = now;
      const p = Math.min(1, el / ms); fn && fn(p);
      if (p >= 1) res(); else requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
}
function makeCtx(s, t) {
  const pk = () => svg.querySelector('#pk');
  const c = {
    wait: ms => anim(ms, null, t),
    anim: (ms, fn) => anim(ms, fn, t),
    $: id => document.getElementById(id),
    cap(text) { if (!text) { capEl.classList.remove('on'); return; } capEl.textContent = text; capEl.classList.add('on'); },
    m(i, o) { tile(i, o, true); },
    show(id) { const e = c.$(id); if (e) e.classList.remove('hidden'); },
    hide(id) { const e = c.$(id); if (!e) return; e.classList.add('hidden'); e.classList.remove('pulse'); const k = e.querySelector(':scope > .in'); if (k) k.classList.remove('pop'); },
    text(id, str) { const e = c.$(id); if (e) e.textContent = str; },
    fill(id, col) { const e = c.$(id); if (e) e.setAttribute('fill', col); },
    cls(id, add, rem) { const e = c.$(id); if (!e) return; if (rem) rem.split(' ').forEach(k => e.classList.remove(k)); if (add) add.split(' ').forEach(k => e.classList.add(k)); },
    pop(id) { const e = c.$(id); if (!e) return; e.classList.remove('hidden'); const k = e.querySelector(':scope > .in') || e; k.classList.remove('pop'); void k.getBoundingClientRect(); k.classList.add('pop'); },
    mset(i, o) { tile(i, o, false); },
    chip(id, text, fill) { c.text(id + '-t', text); const r = c.$(id + '-r'); if (r) { if (fill) r.setAttribute('fill', fill); r.setAttribute('stroke-dasharray', /empty/.test(text) ? '5 4' : '0'); } },
    move(id, x, y, ms, from) { const e = c.$(id); const f = from || e._p || [0, 0]; e._p = [x, y]; return anim(ms, p => { const q = ease(p); e.setAttribute('transform', `translate(${f[0] + (x - f[0]) * q} ${f[1] + (y - f[1]) * q})`); }, t); },
    tween(a, b, ms, fn) { return anim(ms, p => fn(a + (b - a) * ease(p)), t); },
    node: id => NODES[id],
    fly(p, q, type = 'req', ms = 1700, o = {}) {
      const g = document.createElementNS(SVGNS, 'g');
      const ring = o.label ? 11.5 : 8;
      let shape;
      if (type === 'fill') shape = `<rect x="-8" y="-8" width="16" height="16" rx="3.5" fill="#434e61" stroke="var(--ink)" stroke-width="1.8"/>`;
      else if (type === 'inval') shape = `<circle r="9" fill="var(--paper-2)" stroke="#e5534b" stroke-width="3.2"/>`;
      else shape = `<circle r="${ring}" fill="${{ req: '#e8834d', res: '#5fae57', miss: '#e3ae3c' }[type] || '#e8834d'}" stroke="#1d1b18" stroke-width="2"/>`;
      g.innerHTML = shape + (o.label ? `<text text-anchor="middle" y="4.5" font-size="12" font-weight="800" fill="#1d1b18">${o.label}</text>` : '');
      g.setAttribute('transform', `translate(${p[0]} ${p[1]})`);
      pk().appendChild(g);
      return anim(ms, pr => { const e = ease(pr); g.setAttribute('transform', `translate(${p[0] + (q[0] - p[0]) * e} ${p[1] + (q[1] - p[1]) * e})`); if (pr >= 1 && !o.keep) g.remove(); }, t).catch(e => { g.remove(); throw e; });
    },
    hop(a, b, type = 'req', ms = 1700, o = {}) {
      /* packets ride the arrow's centreline, inset so they start/finish clear of the arrowheads */
      const [p, q] = ends(a, b, o.off ?? 0), L = Math.hypot(q[0] - p[0], q[1] - p[1]), k = L > 60 ? 15 / L : 0;
      const dx = (q[0] - p[0]) * k, dy = (q[1] - p[1]) * k;
      return c.fly([p[0] + dx, p[1] + dy], [q[0] - dx, q[1] - dy], type, ms, o);
    }
  };
  return c;
}
const realWait = (ms, t) => new Promise((res, rej) => setTimeout(() => t === token ? res() : rej('x'), ms));
async function loop(s, t, landMs = 0) {
  const c = makeCtx(s, t);
  try {
    await realWait(landMs + 350, t);
    while (t === token) {
      await s.run(c);
      await c.wait(s.rest ?? 3500);
      c.cap(null);
      renderScene(s); setTiles(s.metrics, true);
      await c.wait(900);
    }
  } catch (e) { if (e !== 'x') console.error(e); }
}

/* ---------- navigation ---------- */
function go(i, force) {
  if (i < 0 || i >= N) return;
  if (i === cur && !force) return;
  const prev = cur; cur = i;
  token++; capEl.classList.remove('on');
  const s = D.steps[i];
  visited.add(i); try { localStorage.setItem('caching-visited', JSON.stringify([...visited])); } catch (e) {}
  renderPanel(s); updateChrome();
  const landMs = renderScene(s, true);
  setTiles(s.metrics, prev !== -1 && !force);
  loop(s, token, landMs);
}
function nav(i) { if (location.hash !== '#/' + (i + 1)) location.hash = '#/' + (i + 1); else go(i, true); }
function fromHash() { const m = location.hash.match(/#\/(\d+)/); go(m ? Math.min(N, Math.max(1, +m[1])) - 1 : 0); }
window.addEventListener('hashchange', fromHash);

/* ---------- controls ---------- */
function setPaused(p) {
  paused = p;
  $('#pause-txt').textContent = p ? 'Play' : 'Pause';
  $('#pause-ic').innerHTML = p ? ICONS.play : ICONS.pause;
}
$('#replay').onclick = () => go(cur, true);
$('#pause').onclick = () => setPaused(!paused);
$('#speed').onclick = cycleSpeed;
function cycleSpeed() { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; $('#speed').textContent = 'Speed ' + speed + '×'; }
$('#back').onclick = () => nav(cur - 1);
$('#next').onclick = () => nav(cur === N - 1 ? 0 : cur + 1);
$('#fs').onclick = toggleFs;
function toggleFs() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); }
$('#theme').onclick = () => {
  const dark = document.documentElement.dataset.theme !== 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : '';
  $('#theme-ic').innerHTML = dark ? ICONS.sun : ICONS.moon;
  try { localStorage.setItem('caching-theme', dark ? 'dark' : 'light'); } catch (e) {}
};
try { if (localStorage.getItem('caching-theme') === 'dark') { document.documentElement.dataset.theme = 'dark'; $('#theme-ic').innerHTML = ICONS.sun; } } catch (e) {}
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'ArrowRight') nav(Math.min(N - 1, cur + 1));
  else if (e.key === 'ArrowLeft') nav(Math.max(0, cur - 1));
  else if (e.key === ' ') { e.preventDefault(); setPaused(!paused); }
  else if (e.key === 'r' || e.key === 'R') go(cur, true);
  else if (e.key === 's' || e.key === 'S') cycleSpeed();
  else if (e.key === 'f' || e.key === 'F') toggleFs();
});

window.addEventListener('unhandledrejection', e => { if (e.reason === 'x') e.preventDefault(); });
buildChrome();
fromHash();
})();
