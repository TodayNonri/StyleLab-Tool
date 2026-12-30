// 도형 → 점열 변환과 기하 유틸. 선 생성(linegen)·칠 생성(fillgen)·형태 변형이 함께 쓴다.
// 게임 비유: 곡선(스플라인)을 폴리라인으로 테셀레이션해서, 그 위에서 두께·면 분할·안팎 판정을 계산하는 단계.

export const NS = 'http://www.w3.org/2000/svg';
export const SHAPES = 'path, ellipse, circle, use, rect, polygon';
export const n1 = v => +v.toFixed(1);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function rng(seed) { let s = (seed * 9301 + 49297) % 233280 || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
export const rgbToHex = c => { const m = c.match(/\d+(\.\d+)?/g); return m ? '#' + m.slice(0, 3).map(v => Math.round(+v).toString(16).padStart(2, '0')).join('') : null; };
export const el = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

const own = e => e.transform?.baseVal.consolidate()?.matrix; // 요소 자신의 transform 속성 (CSS 애니는 제외 → 재생 중에도 안정)
const target = e => (e.tagName === 'use' ? e.ownerSVGElement.querySelector(e.getAttribute('href')) : e);

// 도형 → [{ pts:[[x,y]…], closed }]. local=false면 부모 좌표계(자기 transform 적용), true면 자기 좌표계.
// 닫힌 도형의 pts는 끝점을 반복하지 않는다.
export function outline(e, step = 2, local = false) {
  const geo = target(e);
  if (!geo) return [];
  if (!geo.getTotalLength) { // use가 그룹을 가리키는 경우(눈송이 등): 안쪽 도형들을 모아 하나로
    const m = local ? null : own(e), put = p => (m ? [m.a * p[0] + m.c * p[1] + m.e, m.b * p[0] + m.d * p[1] + m.f] : p);
    return [...geo.querySelectorAll(SHAPES)].flatMap(k => outline(k, step)).map(s => ({ ...s, pts: s.pts.map(put) }));
  }
  const mats = local ? [] : [e !== geo && own(geo), own(e)].filter(Boolean);
  const place = p => { for (const m of mats) p = { x: m.a * p.x + m.c * p.y + m.e, y: m.b * p.x + m.d * p.y + m.f }; return [p.x, p.y]; };
  let parts = [geo];
  if (geo.tagName === 'path') {
    const ds = geo.getAttribute('d').match(/[Mm][^Mm]*/g) || [];
    // 하위 경로가 전부 절대좌표 M이면 따로 샘플링 (이어서 재면 사이를 건너뛰는 선이 생김)
    if (ds.length > 1 && ds.slice(1).every(d => d[0] === 'M')) parts = ds.map(d => el('path', { d }));
  }
  return parts.map(p => {
    const L = p.getTotalLength(), d = p.getAttribute('d');
    const a = p.getPointAtLength(0), b = p.getPointAtLength(L);
    const closed = !d || /z\s*$/i.test(d) || (L > 6 && Math.hypot(a.x - b.x, a.y - b.y) < .5);
    const n = Math.max(closed ? 8 : 4, Math.ceil(L / step));
    const pts = [];
    for (let i = 0; i < n + (closed ? 0 : 1); i++) pts.push(place(p.getPointAtLength(L * i / n)));
    return { pts, closed, len: L };
  }).filter(s => s.len > .5);
}

export function bbox(subs) {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const s of subs) for (const [x, y] of s.pts) { x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y); }
  return { x1, y1, x2, y2, w: x2 - x1, h: y2 - y1, cx: (x1 + x2) / 2, cy: (y1 + y2) / 2 };
}

// 점이 도형 안인지 (짝홀 규칙)
export function inside(subs, x, y) {
  let c = false;
  for (const { pts: P } of subs) for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  return c;
}

export const area = P => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return a / 2; };
export const toPath = (P, closed = true) => 'M' + P.map(p => `${n1(p[0])},${n1(p[1])}`).join('L') + (closed ? 'Z' : '');

// 점 솎기(Douglas–Peucker): 모서리는 남기고 완만한 곡선만 직선으로 → 각진 형태
export function simplify(P, eps, closed) {
  const dp = (a, b) => {
    const [x1, y1] = P[a % P.length], [x2, y2] = P[b % P.length], L = Math.hypot(x2 - x1, y2 - y1) || 1e-6;
    let far = -1, fd = eps;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = P[i % P.length], d = L < 1e-3 ? Math.hypot(x - x1, y - y1) : Math.abs((x2 - x1) * (y1 - y) - (x1 - x) * (y2 - y1)) / L;
      if (d > fd) { fd = d; far = i; }
    }
    return far < 0 ? [a] : [...dp(a, far), ...dp(far, b)];
  };
  if (!closed) return [...dp(0, P.length - 1), P.length - 1].map(i => P[i]);
  let far = 0, fd = 0; // 닫힌 도형: 시작점에서 가장 먼 점으로 둘로 나눠 처리
  P.forEach((p, i) => { const d = Math.hypot(p[0] - P[0][0], p[1] - P[0][1]); if (d > fd) { fd = d; far = i; } });
  return [...dp(0, far), ...dp(far, P.length)].map(i => P[i % P.length]);
}

// 볼록 다각형을 반평면으로 자르기: 점 a에 더 가까운 쪽만 남김 (보로노이 셀용)
function clipNearer(poly, a, b) {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1];
  const f = p => (p[0] - mx) * dx + (p[1] - my) * dy, out = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], fp = f(p), fq = f(q);
    if (fp <= 0) out.push(p);
    if ((fp < 0 && fq > 0) || (fp > 0 && fq < 0)) { const t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  });
  return out;
}

// 흔들린 격자 점 (행·열 접근용으로 2차원 배열)
export function jitterGrid(R, b, cell, amt = .7) {
  const nx = Math.max(1, Math.round(b.w / cell)) + 2, ny = Math.max(1, Math.round(b.h / cell)) + 2, sx = b.w / (nx - 2), sy = b.h / (ny - 2);
  return [...Array(ny + 1)].map((_, j) => [...Array(nx + 1)].map((_, i) => [b.x1 + (i - 1 + (R() - .5) * amt) * sx, b.y1 + (j - 1 + (R() - .5) * amt) * sy]));
}

export function voronoi(sites, b, reach) {
  const box = [[b.x1 - 4, b.y1 - 4], [b.x2 + 4, b.y1 - 4], [b.x2 + 4, b.y2 + 4], [b.x1 - 4, b.y2 + 4]];
  return sites.map((s, i) => {
    let poly = box;
    sites.forEach((t, j) => { if (i !== j && poly.length && Math.hypot(s[0] - t[0], s[1] - t[1]) < reach) poly = clipNearer(poly, s, t); });
    return poly;
  });
}
