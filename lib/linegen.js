// 선과 형태 생성기 — 필터로는 못 바꾸는 '선의 굵기 변화'와 '도형의 생김새'를 스타일 카드로 바꾼다.
//   line.brush = 붓/펜촉 강약: 선을 짧은 구간으로 쪼개 구간마다 굵기를 다르게 (빛 반대쪽이 굵고, 열린 선은 끝이 뾰족)
//   line.self  = 외곽선을 한 색으로 통일하지 않고 면마다 '자기 색을 어둡게 한 선'으로
//   shape.facet = 곡선을 직선으로 깎아 각진 실루엣으로, shape.eyeGrid = 눈을 도트 격자에 맞춘 네모로
// 전부 SVG 요소를 만들어 끼우는 방식이라 애니·내보내기(SVG/PNG/Godot/시트)에 그대로 실린다.
import { deepen } from './stylelab.js';
import { SHAPES, outline, bbox, area, simplify, toPath, rng, rgbToHex, el, n1, clamp } from './geom.js';

const TAU = Math.PI * 2;
const LIGHT = [.55, .835]; // 빛(왼쪽 위)의 반대 방향
const savedShape = new WeakMap(), savedLine = new WeakMap(); // 요소 → 원래 값 (스타일을 바꿀 때 되돌림)

// ── 형태 ──
export function clearShape(host) {
  host.querySelectorAll('[data-sl-shape]').forEach(e => {
    const s = savedShape.get(e);
    if (s.swap) e.replaceWith(s.swap); else { e.setAttribute('d', s.d); e.removeAttribute('data-sl-shape'); }
  });
}
const swap = (e, p) => { p.setAttribute('data-sl-shape', ''); savedShape.set(p, { swap: e }); e.replaceWith(p); };

// 도트 눈: 격자에 안 맞는 타원은 찍힐 때마다 모양이 깨진다 → 눈동자·반사광을 격자 칸에 맞춘 네모로
function gridEyes(host, G) {
  const snap = v => Math.round(v / G) * G, eyes = [];
  // 머리가 기울어진 그림(부모 그룹에 rotate)에서도 눈은 화면 격자에 맞아야 함 → 화면 좌표로 계산하고 부모 변환을 되돌리는 transform을 단다
  const all = [...host.querySelectorAll('[data-bone="eyes"] :is(ellipse, circle)')].map(e => {
    let M = new DOMMatrix();
    for (let p = e.parentElement; p !== host; p = p.parentElement) { const m = p.transform?.baseVal.consolidate()?.matrix; if (m) M = new DOMMatrix([m.a, m.b, m.c, m.d, m.e, m.f]).multiply(M); }
    const subs = outline(e).map(s => ({ pts: s.pts.map(([x, y]) => { const q = M.transformPoint({ x, y }); return [q.x, q.y]; }) }));
    return { e, b: bbox(subs), back: M.isIdentity ? {} : { transform: M.inverse().toString() } };
  });
  for (const { e, b, back } of all) if (e.classList.contains('f-line')) {
    const w = Math.max(G * 2, snap(b.w * .85)), h = Math.max(G * 2, snap(b.h * .95)), x = snap(b.cx - w / 2), y = snap(b.cy - h / 2);
    eyes.push({ x, y, w, h, cx: b.cx, cy: b.cy });
    swap(e, el('rect', { class: 'f-line', x, y, width: w, height: h, ...back }));
  }
  // 반사광: 눈마다 같은 칸에 하나씩 (원래 좌표로 반올림하면 양쪽 눈이 짝짝이가 된다). 작은 점은 생략
  for (const { e, b, back } of all) if (/^#fff/i.test(e.getAttribute('fill') || '')) {
    const eye = eyes.find(k => Math.hypot(k.cx - b.cx, k.cy - b.cy) < Math.max(k.w, k.h)), lit = eye && !eye.lit;
    if (lit) eye.lit = true;
    swap(e, el('rect', { fill: '#fff', x: lit ? eye.x + Math.floor((eye.w / G - 1) / 2) * G : 0, y: lit ? eye.y + (eye.h > G * 2 ? G : 0) : 0, width: lit ? G : 0, height: lit ? G : 0, ...back }));
  }
}
export function applyShape(host, shape) {
  if (shape?.eyeGrid) gridEyes(host, shape.eyeGrid);
  if (!shape?.facet) return;
  const GEOM = ['cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'width', 'height', 'points'];
  host.querySelectorAll('path, ellipse, circle, rect, polygon').forEach(e => {
    // 눈·코는 그대로: 표정은 각지게 깎으면 바로 무너진다
    if (e.closest('[data-bone="eyes"], [data-layer]') || e.matches('.f-line, .papertex, .strand')) return;
    const subs = outline(e, 1.5, true), b = bbox(subs), size = Math.max(b.w, b.h);
    if (!subs.length || size < 16) return;
    const eps = Math.min(shape.facet, size * .07);
    const d = subs.map(s => toPath(simplify(s.pts, eps, s.closed), s.closed)).join('');
    if (e.tagName === 'path') { savedShape.set(e, { d: e.getAttribute('d') }); e.setAttribute('d', d); e.setAttribute('data-sl-shape', ''); return; }
    const p = el('path', { d });
    for (const a of e.attributes) if (!GEOM.includes(a.name)) p.setAttribute(a.name, a.value);
    swap(e, p);
  });
}

// ── 본이 달린 도형 감싸기: 도형 자신이 본이면 옆에 끼운 획이 안 따라 움직임 → 본을 부모 그룹으로 올린다 ──
export function wrapBones(host) {
  host.querySelectorAll('.art :is(path, ellipse, circle, use, rect, polygon)[data-bone]').forEach(e => {
    const g = el('g', { 'data-sl-wrap': '', 'data-bone': e.dataset.bone });
    if (e.dataset.delay) { g.setAttribute('data-delay', e.dataset.delay); e.removeAttribute('data-delay'); }
    e.removeAttribute('data-bone'); e.style.animation = '';
    e.replaceWith(g); g.appendChild(e);
  });
}
export function unwrapBones(host) {
  host.querySelectorAll('[data-sl-wrap]').forEach(g => {
    const e = g.firstElementChild;
    e.setAttribute('data-bone', g.dataset.bone);
    if (g.dataset.delay) e.setAttribute('data-delay', g.dataset.delay);
    g.replaceWith(e);
  });
}

// ── 선 ──
export function clearLine(host) {
  host.querySelectorAll('[data-sl-brush]').forEach(g => g.remove());
  host.querySelectorAll('[data-sl-ln]').forEach(e => {
    const s = savedLine.get(e);
    e.style.stroke = s.stroke; e.style.strokeOpacity = s.opacity;
    e.removeAttribute('data-sl-ln');
  });
}

const roleOf = e => [...e.classList].map(c => c.match(/^(?:f|s|s2|h)-(.+)$/)?.[1]).find(r => r && r !== 'line' && r !== 'blush');
// 이 선이 둘러싼 면의 색 역할: 자기 클래스 → 같은 도형을 칠한 형제 → 바로 앞에 그려진 면
function fillRole(e) {
  if (roleOf(e)) return roleOf(e);
  const key = e.getAttribute('href') || e.getAttribute('d');
  for (let s = e.previousElementSibling; s; s = s.previousElementSibling) if ((s.getAttribute('href') || s.getAttribute('d')) === key && roleOf(s)) return roleOf(s);
  for (let p = e; p && !p.classList.contains('art'); p = p.parentElement)
    for (let s = p.previousElementSibling; s; s = s.previousElementSibling) if (roleOf(s)) return roleOf(s);
  return null;
}

export function applyLine(host, line) {
  if (!line.brush && !line.self) return;
  const hostCs = getComputedStyle(host);
  // 선 클래스가 그룹에 달려 있으면(털결 묶음 등) 안쪽 도형 하나하나가 대상
  const list = [...new Set([...host.querySelectorAll('.art :is(.o, .ln, .strand, .tube-o)')].flatMap(e => (e.tagName === 'g' ? [...e.querySelectorAll(SHAPES)] : e)))].filter(e => !e.closest('defs') && getComputedStyle(e).stroke !== 'none');
  list.forEach((e, i) => {
    const s0 = { stroke: e.style.stroke, opacity: e.style.strokeOpacity };
    const tube = e.classList.contains('tube-o');
    // 자기 색 선: 면을 두르는 외곽선만. 수염·입 같은 내부 선(.ln)은 스타일 선 색 그대로여야 표정이 안정적
    if (line.self && !s0.stroke && !e.closest('.ln, .strand')) {
      const role = fillRole(e);
      const base = tube ? rgbToHex(getComputedStyle(e.nextElementSibling).stroke) : role && hostCs.getPropertyValue('--' + role).trim();
      if (base) e.style.stroke = deepen(base, line.self);
    }
    savedLine.set(e, s0); e.setAttribute('data-sl-ln', '');
    if (!line.brush) return;

    const cs = getComputedStyle(e), W = parseFloat(cs.strokeWidth), op = +cs.strokeOpacity;
    if (op < .05 || !W) return;
    // 튜브(꼬리·팔): 굵은 획 하나가 외곽선 역할 → 안쪽 폭(tw)은 두고 테두리 몫만 강약을 준다
    const tw = tube ? parseFloat(getComputedStyle(e.nextElementSibling).strokeWidth) : 0;
    const g = el('g', { 'data-sl-brush': '', fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    if (op < 1) g.setAttribute('opacity', op);
    g.innerHTML = outline(e, tube ? 2.5 : 2).map((s, j) => brush(s, tube ? (W - tw) / 2 : W, tw, line.brush, i * 37 + j + 3, rgbToHex(cs.stroke))).join('');
    e.after(g);
    e.style.strokeOpacity = 0;
  });
}

// 한 줄기 → 굵기별 path 묶음. 굵기를 0.35px 단위로 나눠 같은 굵기끼리 한 path로 (둥근 끝이라 이음매가 안 보임)
function brush(s, W, tw, o, seed, color) {
  const P = s.pts, N = P.length, R = rng(seed), a1 = R() * TAU, a2 = R() * TAU;
  const k1 = Math.max(1, Math.round(s.len / 120)), k2 = Math.max(2, Math.round(s.len / 47));
  const min = o.min ?? .3, max = o.max ?? 1.7, dir = o.dir ?? .6, noise = o.noise ?? .3;
  const sg = s.closed && area(P) < 0 ? -1 : 1, taper = Math.min(s.len * .5, W * (o.taper ?? 6));
  const at = i => P[s.closed ? (i + N) % N : clamp(i, 0, N - 1)];
  const w = [], C = [];
  for (let i = 0; i < N; i++) {
    const a = at(i - 2), b = at(i + 2), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = i / (s.closed ? N : N - 1);
    const nx = (b[1] - a[1]) / L * sg, ny = -(b[0] - a[0]) / L * sg, d = nx * LIGHT[0] + ny * LIGHT[1];
    const wob = noise * (.65 * Math.sin(TAU * k1 * t + a1) + .35 * Math.sin(TAU * k2 * t + a2));
    const f = v => clamp(1 + dir * v + wob, min, max) * W;
    if (tw) { const l = f(d), r = f(-d); w.push(tw + l + r); C.push([P[i][0] + nx * (l - r) / 2, P[i][1] + ny * (l - r) / 2]); continue; }
    // 열린 선은 방향이 없으니 '펜촉 각도'로: 가로획은 가늘고 세로획은 굵게
    let v = f(s.closed ? d : Math.abs(nx) * .9 - .35);
    if (!s.closed && s.len > W * 1.5) v *= Math.max(.12, Math.min(1, t * s.len / taper, (1 - t) * s.len / taper)) ** .65;
    w.push(v); C.push(P[i]);
  }
  const Q = .35, runs = new Map(), M = s.closed ? N : N - 1;
  for (let i = 0; i < M;) {
    const q = Math.round(w[i] / Q);
    let j = i + 1;
    while (j < M && Math.round(w[j] / Q) === q) j++;
    if (q > 0) { // 0이면 붓을 뗀 자리
      const pts = []; for (let k = i; k <= j; k++) pts.push(C[k % N]);
      runs.set(q, (runs.get(q) || '') + toPath(pts, false));
    }
    i = j;
  }
  return [...runs].map(([q, d]) => `<path d="${d}" stroke="${color}" stroke-width="${n1(q * Q * 10) / 10}"/>`).join('');
}
