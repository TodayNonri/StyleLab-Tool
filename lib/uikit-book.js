// 동화책풍 UI 조각: 연필로 두 번 그은 테두리 + 수채 물칠 채움. 전부 시드 기반(같은 시드 = 같은 모양).
// 필터 f-wash(수채 물칠), f-graphite(연필 결)가 페이지에 로드돼 있어야 함 (lib/filters.svg).
// Godot에서는 이 SVG를 PNG로 구워 NinePatchRect/StyleBoxTexture로 쓰면 됨.
import { rng } from './uikit.js';

const n = v => +v.toFixed(1);

// 둥근 사각형 둘레를 일정 간격으로 샘플링 (모서리는 호)
export function roundRectPts(x, y, w, h, r, step = 11) {
  const pts = [];
  const seg = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), k = Math.max(1, Math.round(L / step)); for (let i = 0; i < k; i++) pts.push([x0 + (x1 - x0) * i / k, y0 + (y1 - y0) * i / k]); };
  const arc = (cx, cy, a0) => { for (let i = 0; i < 4; i++) { const a = (a0 + i * 22.5) * Math.PI / 180; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  seg(x + r, y, x + w - r, y); arc(x + w - r, y + r, -90);
  seg(x + w, y + r, x + w, y + h - r); arc(x + w - r, y + h - r, 0);
  seg(x + w - r, y + h, x + r, y + h); arc(x + r, y + h - r, 90);
  seg(x, y + h - r, x, y + r); arc(x + r, y + r, 180);
  return pts;
}
export const jitter = (pts, R, amp) => pts.map(([x, y]) => [x + (R() - .5) * amp * 2, y + (R() - .5) * amp * 2]);

// Catmull-Rom → 부드러운 손그림 곡선
export function smooth(pts, closed = true) {
  const P = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
  let d = `M${n(P[1][0])},${n(P[1][1])}`;
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    d += ` C${n(p1[0] + (p2[0] - p0[0]) / 6)},${n(p1[1] + (p2[1] - p0[1]) / 6)} ${n(p2[0] - (p3[0] - p1[0]) / 6)},${n(p2[1] - (p3[1] - p1[1]) / 6)} ${n(p2[0])},${n(p2[1])}`;
  }
  return closed ? d + 'Z' : d;
}

// 연필 테두리 2번 긋기: 1번은 닫힌 선, 2번은 다른 지점에서 시작해 85%만 + 끝이 살짝 넘침
export function pencil(pts, R, ink, lw) {
  const a = smooth(jitter(pts, R, 1.3));
  const s = Math.floor(R() * pts.length), m = Math.floor(pts.length * .85);
  const open = [];
  for (let i = 0; i < m; i++) open.push(pts[(s + i) % pts.length]);
  const b = smooth(jitter(open, R, 2), false);
  return `<g filter="url(#f-graphite)" fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">`
    + `<path d="${a}" stroke-width="${lw}"/><path d="${b}" stroke-width="${n(lw * .7)}" stroke-opacity=".45"/></g>`;
}
const wrap = (w, h, inner) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true" style="overflow:visible;display:block">${inner}</svg>`;

// 상자(버튼·카드·패널 공용)
export function bookBox({ w = 160, h = 52, seed = 1, r = 14, wash = '#f2c27a', washOpacity = .9, ink = '#3b2f2a', lw = 2.2 } = {}) {
  const R = rng(seed);
  const fill = wash ? `<path d="${smooth(jitter(roundRectPts(4, 4, w - 8, h - 8, r - 2), R, 2.2))}" fill="${wash}" fill-opacity="${washOpacity}" filter="url(#f-wash)"/>` : '';
  return wrap(w, h, fill + pencil(roundRectPts(2, 2, w - 4, h - 4, r), R, ink, lw));
}

// 가격표 모양 꼬리표 (재화 표시)
export function priceTag({ w = 112, h = 38, seed = 1, wash = '#fbf3df', ink = '#3b2f2a' } = {}) {
  const R = rng(seed);
  const pts = [[14, 2], [w - 4, 3], [w - 3, h - 3], [14, h - 2], [2, h / 2]];
  const dense = [];
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; const k = Math.max(2, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 12)); for (let j = 0; j < k; j++) dense.push([p[0] + (q[0] - p[0]) * j / k, p[1] + (q[1] - p[1]) * j / k]); });
  return wrap(w, h, `<path d="${smooth(jitter(dense, R, 1.6))}" fill="${wash}" filter="url(#f-wash)"/>`
    + pencil(dense, R, ink, 2) + `<circle cx="14" cy="${h / 2}" r="3.4" fill="#f6f1e6" stroke="${ink}" stroke-width="1.4"/>`);
}

// 마스킹테이프 (지그재그로 찢긴 양 끝, 반투명)
export function tape({ w = 74, h = 20, seed = 1, color = '#f3b9a8' } = {}) {
  const R = rng(seed), P = [];
  for (let y = 0; y <= h; y += h / 5) P.push([(R() * 4), y]);
  P.push([w * .3, h + .5], [w * .7, h - .5]);
  for (let y = h; y >= 0; y -= h / 5) P.push([w - R() * 4, y]);
  const d = 'M' + P.map(p => p.map(n).join(',')).join(' L') + 'Z';
  let stripes = '';
  for (let x = 8; x < w - 6; x += 9) stripes += `<path d="M${x},2 L${x - 5},${h - 2}" stroke="#fff" stroke-opacity=".35" stroke-width="2.5"/>`;
  return wrap(w, h, `<path d="${d}" fill="${color}" fill-opacity=".78"/>${stripes}`);
}

// 책갈피 리본 탭 (아래에서 솟고 위쪽이 V자 홈). active면 키 크고 바느질 선
export function bookmark({ w = 58, h = 74, seed = 1, wash = '#d98c6a', active = false, ink = '#3b2f2a' } = {}) {
  const R = rng(seed), v = 11, pts = [];
  const line = (a, b, k) => { for (let i = 0; i < k; i++) pts.push([a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k]); };
  line([3, h], [3, 3], 6); line([3, 3], [w / 2, v + 3], 3); line([w / 2, v + 3], [w - 3, 3], 3); line([w - 3, 3], [w - 3, h], 6); line([w - 3, h], [3, h], 4);
  const stitch = active ? `<path d="M10,${h - 4} L10,14 M${w - 10},14 L${w - 10},${h - 4}" stroke="#fff" stroke-width="1.6" stroke-dasharray="4 3" stroke-opacity=".8"/>` : '';
  return wrap(w, h, `<path d="${smooth(jitter(pts, R, 1.4))}" fill="${wash}" filter="url(#f-wash)"/>${stitch}` + pencil(pts, R, ink, 2));
}

// 진행 막대: 연필 테두리 + 채워진 만큼 수채 물칠
export function progress({ w = 180, h = 18, seed = 1, pct = .5, wash = '#7fb2e5', ink = '#3b2f2a' } = {}) {
  const R = rng(seed);
  const fw = Math.max(10, (w - 8) * pct);
  return wrap(w, h, `<path d="${smooth(jitter(roundRectPts(4, 4, fw, h - 8, (h - 8) / 2, 8), R, 1.2))}" fill="${wash}" filter="url(#f-wash)"/>`
    + pencil(roundRectPts(2, 2, w - 4, h - 4, (h - 4) / 2, 9), R, ink, 1.8));
}

// 낙서 아이콘 (재화·탭용). 28×28 기준
export function doodle(kind, { seed = 1, ink = '#3b2f2a', size = 28 } = {}) {
  const R = rng(seed);
  const s = size / 28, c = 14;
  const circle = (cx, cy, r, fill) => { const pts = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return { d: smooth(jitter(pts, R, .6)), pts, fill }; };
  const shapes = {
    coin: () => { const o = circle(c, c, 10); return `<path d="${o.d}" fill="#f2c94c" filter="url(#f-wash)"/>${pencil(o.pts, R, ink, 1.6)}<path d="M14,9 L14,19 M11,11.5 Q14,9.5 17,11.5" stroke="${ink}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`; },
    dew: () => { const pts = [[14, 3], [19, 12], [21, 17], [18, 23], [14, 25], [10, 23], [7, 17], [9, 12]]; return `<path d="${smooth(jitter(pts, R, .6))}" fill="#8cc6ee" filter="url(#f-wash)"/>${pencil(pts, R, ink, 1.6)}<path d="M11,16 Q11,13 13,11" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>`; },
    seed: () => { const pts = [[14, 4], [20, 10], [21, 18], [14, 25], [7, 18], [8, 10]]; return `<path d="${smooth(jitter(pts, R, .6))}" fill="#a8d27a" filter="url(#f-wash)"/>${pencil(pts, R, ink, 1.6)}<path d="M14,8 Q12,15 14,22" stroke="${ink}" stroke-width="1.1" fill="none"/>`; },
    island: () => { const pts = [[3, 13], [8, 9], [20, 9], [25, 13], [19, 20], [14, 25], [9, 20]]; return `<path d="${smooth(jitter(pts, R, .6))}" fill="#9ccf80" filter="url(#f-wash)"/>${pencil(pts, R, ink, 1.6)}`; },
    spirit: () => { const pts = [[6, 18], [5, 11], [10, 6], [16, 5], [22, 9], [24, 16], [20, 21], [12, 22]]; return `<path d="${smooth(jitter(pts, R, .6))}" fill="#e9eef8" filter="url(#f-wash)"/>${pencil(pts, R, ink, 1.6)}<circle cx="11.5" cy="14" r="1.4" fill="${ink}"/><circle cx="17" cy="14" r="1.4" fill="${ink}"/>`; },
    order: () => { const pts = [[5, 5], [23, 5], [23, 24], [5, 24]]; const d = []; pts.forEach((p, i) => { const q = pts[(i + 1) % 4]; for (let j = 0; j < 3; j++) d.push([p[0] + (q[0] - p[0]) * j / 3, p[1] + (q[1] - p[1]) * j / 3]); }); return `<path d="${smooth(jitter(d, R, .7))}" fill="#fbf3df" filter="url(#f-wash)"/>${pencil(d, R, ink, 1.6)}<path d="M9,11 L19,11 M9,15 L19,15 M9,19 L15,19" stroke="${ink}" stroke-width="1.2" stroke-linecap="round"/>`; },
    book: () => `<path d="M4,7 Q9,5 14,8 Q19,5 24,7 L24,22 Q19,20 14,23 Q9,20 4,22Z" fill="#e7a88a" filter="url(#f-wash)"/><path d="M4,7 Q9,5 14,8 Q19,5 24,7 L24,22 Q19,20 14,23 Q9,20 4,22Z M14,8 L14,23" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round" filter="url(#f-graphite)"/>`,
    shop: () => `<path d="M5,11 L23,11 L21,24 L7,24Z" fill="#f2c27a" filter="url(#f-wash)"/><path d="M5,11 L23,11 L21,24 L7,24Z M10,11 Q10,4 14,4 Q18,4 18,11" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round" filter="url(#f-graphite)"/>`,
  };
  return `<svg viewBox="0 0 28 28" width="${28 * s}" height="${28 * s}" aria-hidden="true" style="overflow:visible;display:block">${(shapes[kind] || shapes.coin)()}</svg>`;
}
