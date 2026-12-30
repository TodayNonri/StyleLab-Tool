// UI 키트: 네모/동그라미 대신 나무판·붓터치·찢긴 종이·먹물.
// 전부 시드 기반 → 같은 시드면 항상 같은 모양 (일관성). 반환값은 SVG 문자열.
// 필터(f-brush, f-rough)는 페이지에 filters.svg가 로드돼 있어야 적용됨.

export function rng(seed) {
  let s = (Math.abs(Math.floor(seed)) * 9301 + 49297) % 233280 || 1;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
const n = v => +v.toFixed(1);
const pathOf = P => 'M' + P.map(([x, y]) => `${n(x)},${n(y)}`).join(' L') + 'Z';
let uid = 0;

// 먹물 튐: 큰 방울 + 튀어나간 줄기 + 작은 방울
export function splatter(r, cx, cy, size, color) {
  let out = `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(size)}" fill="${color}"/>`;
  const cnt = 10 + Math.floor(r() * 8);
  for (let i = 0; i < cnt; i++) {
    const a = r() * Math.PI * 2, d = size * (0.9 + r() * 1.9);
    const rr = Math.max(1, size * (0.06 + r() * 0.22) * (1.6 - d / (size * 2.8)));
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
    if (r() < 0.35) {
      const mx = (cx + x) / 2, my = (cy + y) / 2;
      out += `<ellipse cx="${n(mx)}" cy="${n(my)}" rx="${n(d / 2)}" ry="${n(Math.max(1.2, rr * .7))}" transform="rotate(${n(a * 180 / Math.PI)} ${n(mx)} ${n(my)})" fill="${color}"/>`;
    }
    out += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(rr)}" fill="${color}"/>`;
  }
  return out;
}

// 부서진 나무판. broken: 'right' | 'left' | 'both' | 'none'
export function woodPlank({ w = 380, h = 96, seed = 1, broken = 'right', wood = '#b97a48', dark = '#5a3420', grain = '#8e5630' } = {}) {
  const r = rng(seed), j = a => (r() - .5) * a, P = [];
  const L = 8, T = 8, R = w - 8, B = h - 8, depth = Math.min(26, w * .08);
  const jag = (xBase, dir) => { const pts = []; let y = T; while (y < B - 4) { pts.push([xBase - dir * r() * depth, y]); y += 6 + r() * 12; } pts.push([xBase - dir * r() * depth * .5, B]); return pts; };
  const step = Math.max(24, w / 10);
  for (let x = L + 6; x < R - depth; x += step) P.push([x, T + j(4)]);
  if (broken === 'right' || broken === 'both') P.push(...jag(R, 1)); else P.push([R - 3, T + 3], [R + 1, h / 2], [R - 3, B - 3]);
  for (let x = R - depth; x > L + 6; x -= step) P.push([x, B + j(4)]);
  if (broken === 'left' || broken === 'both') P.push(...jag(L, -1).reverse()); else P.push([L - 1, h / 2]);
  const d = pathOf(P), id = `wp${++uid}`;
  let grains = '';
  const lines = Math.max(2, Math.round(h / 22));
  for (let k = 1; k <= lines; k++) {
    const y = T + (B - T) * k / (lines + 1) + j(4), x0 = L + 10 + r() * 20, x1 = R - r() * w * .25;
    grains += `<path d="M${n(x0)},${n(y)} C${n(x0 + (x1 - x0) * .3)},${n(y + j(8))} ${n(x0 + (x1 - x0) * .7)},${n(y + j(8))} ${n(x1)},${n(y + j(4))}" fill="none" stroke="${grain}" stroke-width="2" stroke-linecap="round"/>`;
  }
  const kx = L + 40 + r() * (w - 100), ky = T + 14 + r() * (B - T - 28);
  const nails = [[L + 16, T + 14], [L + 16, B - 14]].concat(broken === 'right' || broken === 'both' ? [] : [[R - 16, T + 14], [R - 16, B - 14]])
    .filter(() => h > 50).map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="3.8" fill="#6b6b6b" stroke="#3a2a20" stroke-width="1.8"/>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true" style="overflow:visible">
    <defs><clipPath id="${id}"><path d="${d}"/></clipPath></defs>
    <path d="${d}" fill="${dark}" transform="translate(2,4)"/>
    <path d="${d}" fill="${wood}"/>
    <g clip-path="url(#${id})">${grains}<ellipse cx="${n(kx)}" cy="${n(ky)}" rx="12" ry="4.5" fill="none" stroke="${grain}" stroke-width="2"/></g>
    <path d="${d}" fill="none" stroke="${dark}" stroke-width="3.5" stroke-linejoin="round"/>${nails}</svg>`;
}

// 붓터치 한 획: 들쭉날쭉한 띠 + 끝의 갈라진 붓결 + 튄 방울
export function brushStroke({ w = 190, h = 56, seed = 1, color = 'var(--accent)' } = {}) {
  const r = rng(seed), j = a => (r() - .5) * a, top = [], bot = [];
  for (let x = 16; x <= w - 18; x += 16) { top.push([x, h * .24 + j(6)]); bot.push([x, h * .78 + j(6)]); }
  const P = [[5, h * .55 + j(4)], ...top, [w - 4, h * .45 + j(8)], ...bot.reverse()];
  let bristles = '';
  for (let k = 0; k < 5; k++) {
    const y = h * (.3 + .4 * k / 4) + j(3), x0 = w - 30 - r() * 20, x1 = w + 2 + r() * 12;
    bristles += `<path d="M${n(x0)},${n(y)} L${n(x1)},${n(y + j(4))}" stroke="${color}" stroke-width="${n(1.5 + r() * 2.5)}" stroke-linecap="round"/>`;
  }
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true" style="overflow:visible">
    <g filter="url(#f-brush)"><path d="${pathOf(P)}" fill="${color}"/>${bristles}
    <circle cx="${n(w - 2 + r() * 8)}" cy="${n(6 + r() * 6)}" r="${n(2 + r() * 2)}" fill="${color}"/>
    <circle cx="${n(4 + r() * 8)}" cy="${n(h - 6 + r() * 4)}" r="${n(1.5 + r() * 2)}" fill="${color}"/></g></svg>`;
}

// 찢긴 종이: 가장자리 미세 지터 + 가끔 깊은 찢김
export function tornPaper({ w = 360, h = 220, seed = 1, fill = 'var(--ui-paper)', pad = 10 } = {}) {
  const r = rng(seed), P = [];
  const edge = (x0, y0, x1, y1, nx, ny) => {
    const len = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(4, Math.round(len / 9));
    for (let i = 0; i < steps; i++) {
      const t = i / steps, tear = r() < .06 ? 6 + r() * 6 : r() * 3;
      P.push([x0 + (x1 - x0) * t + nx * tear, y0 + (y1 - y0) * t + ny * tear]);
    }
  };
  edge(pad, pad, w - pad, pad, 0, 1); edge(w - pad, pad, w - pad, h - pad, -1, 0);
  edge(w - pad, h - pad, pad, h - pad, 0, -1); edge(pad, h - pad, pad, pad, 1, 0);
  const d = pathOf(P);
  return `<path d="${d}" fill="rgba(0,0,0,.12)" transform="translate(3,5)"/><path d="${d}" fill="${fill}"/>`;
}

// 먹물 카드 = 찢긴 종이 + 모서리 먹물 + 붓 밑줄
export function inkCard({ w = 360, h = 220, seed = 1, color = 'var(--accent)' } = {}) {
  const r = rng(seed * 31 + 7);
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true" style="overflow:visible">
    ${tornPaper({ w, h, seed })}
    <g opacity=".9">${splatter(r, w - 26, 24, 12, color)}${splatter(r, 22, h - 22, 8, color)}</g>
    <path d="M30,${h - 18} C${n(w * .35)},${h - 26} ${n(w * .6)},${h - 10} ${w - 56},${h - 20}" stroke="${color}" stroke-width="3" fill="none" opacity=".35" filter="url(#f-brush)"/></svg>`;
}

// 먹물만 단독
export function inkSplash({ w = 200, h = 110, seed = 1, color = 'var(--accent)' } = {}) {
  const r = rng(seed * 17 + 3);
  return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true" style="overflow:visible"><g filter="url(#f-rough)">${splatter(r, w / 2, h / 2, Math.min(w, h) * .2, color)}</g></svg>`;
}
