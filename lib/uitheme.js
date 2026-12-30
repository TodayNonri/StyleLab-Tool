// UI 테마 엔진: 같은 부품 목록(버튼·카드·패널·게이지…)을 테마 카드(ui/themes/<id>.json)만 갈아끼워 다른 느낌으로 뽑는다.
//   게임 비유: 부품 = 메시, 테마 카드 = 머티리얼 인스턴스. 단, 색만이 아니라 형태·재질·테두리·장식까지 파라미터.
//   shape(형태) × material(재질) × edge(테두리) × frame(액자) × deco(장식) × shadow/lip(두께)
//
// 9-슬라이스 규칙: 가운데 띠(band)만 늘어난다 → 결·점·금 같은 무늬는 모서리 구역에만 그리거나, 늘어나는 방향으로 똑같게 그린다.
//   테마에 "tile": true 면 가운데를 늘리지 않고 반복한다 (바늘땀처럼 늘리면 안 되는 무늬용).
import { smooth, roundRectPts } from './uikit-book.js';
import { rng } from './uikit.js';

export const n = v => +(+v).toFixed(2);
const TAU = Math.PI * 2;
let uid = 0;
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 99991; return h; };
const ch = (c, i) => parseInt(c.slice(i, i + 2), 16);
export const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(ch(a, i) * (1 - k) + ch(b, i) * k).toString(16).padStart(2, '0')).join('');
const lum = c => (ch(c, 1) * .3 + ch(c, 3) * .59 + ch(c, 5) * .11) / 255;
const lite = (c, k) => mix(c, '#ffffff', k);
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}" ${extra}/>`;
const line = (d, c, w, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${n(w)}" ${extra}/>`;
const poly = P => 'M' + P.map(p => `${n(p[0])},${n(p[1])}`).join('L') + 'Z';
const circ = (x, y, r, fill, extra = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}" ${extra}/>`;

// ── 형태 ── 모두 (x,y,w,h) 상자에 꽉 차는 닫힌 path. i = 안쪽으로 들여 그릴 양 (안쪽 선·액자용)
const SHAPE = {
  round: ({ w, h, r, i }) => { const R = Math.max(1, Math.min(r, w / 2, h / 2) - i * .75), a = w - i, b = h - i; return `M${n(i + R)},${i}H${n(a - R)}A${n(R)},${n(R)} 0 0 1 ${n(a)},${n(i + R)}V${n(b - R)}A${n(R)},${n(R)} 0 0 1 ${n(a - R)},${n(b)}H${n(i + R)}A${n(R)},${n(R)} 0 0 1 ${i},${n(b - R)}V${n(i + R)}A${n(R)},${n(R)} 0 0 1 ${n(i + R)},${i}Z`; },
  // 말랑한 사각형: 모서리 곡선이 길게 이어짐
  squircle: ({ w, h, r, i }) => { const R = Math.max(2, Math.min(r * 1.45, w / 2, h / 2) - i), k = R * .22, a = w - i, b = h - i; return `M${n(i + R)},${i}H${n(a - R)}C${n(a - k)},${i} ${n(a)},${n(i + k)} ${n(a)},${n(i + R)}V${n(b - R)}C${n(a)},${n(b - k)} ${n(a - k)},${n(b)} ${n(a - R)},${n(b)}H${n(i + R)}C${n(i + k)},${n(b)} ${i},${n(b - k)} ${i},${n(b - R)}V${n(i + R)}C${i},${n(i + k)} ${n(i + k)},${i} ${n(i + R)},${i}Z`; },
  // 모따기. cut = [왼위, 오위, 오아래, 왼아래] 배율
  cut: ({ w, h, r, i, P }) => { const q = (P.cut || [1, .3, 1, .3]).map(k => Math.max(0, Math.min(r * k, h / 2, w / 2) - i * .58)), a = w - i, b = h - i; return `M${n(i + q[0])},${i}H${n(a - q[1])}L${n(a)},${n(i + q[1])}V${n(b - q[2])}L${n(a - q[2])},${n(b)}H${n(i + q[3])}L${i},${n(b - q[3])}V${n(i + q[0])}Z`; },
  // 안으로 파인 모서리 (왕실 액자·입장권)
  notch: ({ w, h, r, i }) => { const R = Math.min(r, w / 3, h / 3), a = w - i, b = h - i, s = R * .28; return `M${n(i + R + s)},${i}H${n(a - R - s)}V${n(i + s)}A${n(R)},${n(R)} 0 0 0 ${n(a - s)},${n(i + R)}H${n(a)}V${n(b - R)}H${n(a - s)}A${n(R)},${n(R)} 0 0 0 ${n(a - R - s)},${n(b - s)}V${n(b)}H${n(i + R + s)}V${n(b - s)}A${n(R)},${n(R)} 0 0 0 ${n(i + s)},${n(b - R)}H${i}V${n(i + R)}H${n(i + s)}A${n(R)},${n(R)} 0 0 0 ${n(i + R + s)},${n(i + s)}Z`; },
  // 도트 계단 모서리 (4px 격자)
  pixel: ({ w, h, r, i }) => { const p = 4, s = Math.max(0, Math.round((r - i) / p)), a = w - i, b = h - i, st = []; for (let k = 0; k < s; k++) st.push([(s - k) * p, k * p], [(s - k - 1) * p, k * p]); // 계단: (가로 들임, 세로 들임)
    const T = s ? st : [[0, 0]], f = (sx, sy, rev) => { const q = T.map(([u, v]) => [sx > 0 ? i + u : a - u, sy > 0 ? i + v : b - v]); return rev ? q.reverse() : q; };
    return poly([...f(1, 1, true), ...f(-1, 1), ...f(-1, -1, true), ...f(1, -1)]); },
  // 손으로 그은 비뚤어진 사각형 (만화 칸)
  quad: ({ w, h, r, i, R }) => { const j = r * .5, q = [0, 1, 2, 3].map(() => [R() * j, R() * j]), a = w - i, b = h - i, k = Math.min(1, h / 70); return poly([[i + q[0][0] * k, i + q[0][1] * k * .7], [a - q[1][0] * k, i + q[1][1] * k * .7], [a - q[2][0] * k, b - q[2][1] * k * .7], [i + q[3][0] * k, b - q[3][1] * k * .7]]); },
  slant: ({ w, h, r, i }) => { const k = Math.min(r, w / 4), a = w - i, b = h - i, t = i * k / h; return poly([[i + k - t, i], [a - t, i], [a - k + t, b], [i + t, b]]); },
  // 가위·연필로 둥글린 모서리: 살짝 울퉁불퉁
  rough: ({ w, h, r, i, R, P }) => smooth(roundRectPts(0, 0, w, h, Math.min(r, w / 2, h / 2), 26).map(([x, y]) => [i + (x + (R() - .5) * (P.wob ?? 2.6)) * (w - 2 * i) / w, i + (y + (R() - .5) * (P.wob ?? 2.6)) * (h - 2 * i) / h])),
  // 널빤지: 위아래는 거의 곧고 양 끝은 톱질·이 빠진 자국
  plank: ({ w, h, r, i, R }) => { const e = Math.min(r, w * .12), side = (x, s) => { const m = Math.max(3, Math.round(h / 17)), q = []; for (let k = 0; k <= m; k++) { const y = h * k / m, z = k === 0 || k === m ? R() * e * .45 + e * .2 : R() * e; q.push([x + s * z, y]); if (k < m && R() < .45) q.push([x + s * R() * e, y + h / m * .45]); } return q; };
    const rt = side(w, -1), lf = side(0, 1).reverse(), top = [[w * .3, R() * 1.6], [w * .7, R() * 1.6]], bot = [[w * .7, h - R() * 1.6], [w * .3, h - R() * 1.6]];
    return poly([...top, ...rt, ...bot, ...lf].map(([x, y]) => [i + x * (w - 2 * i) / w, i + y * (h - 2 * i) / h])); },
  // 깎은 돌: 모서리마다 다르게 깨지고 변에도 작은 이 빠짐
  stone: ({ w, h, r, i, R }) => { const q = [], C = (cx, cy, sx, sy, flip) => { const a = r * (.5 + R() * .7), b = r * (.5 + R() * .7), c = [[cx + sx * a, cy], [cx + sx * a * .45, cy + sy * b * .3], [cx, cy + sy * b]]; q.push(...(flip ? c.reverse() : c)); }, chip = (x, y, dx, dy) => { const s = 3 + R() * 5, d = 1.5 + R() * 2.5; q.push([x - Math.abs(dy) * s * (dy < 0 ? -1 : 1), y + Math.abs(dx) * s * (dx > 0 ? -1 : 1)], [x + dx * d, y + dy * d], [x + Math.abs(dy) * s * (dy < 0 ? -1 : 1), y - Math.abs(dx) * s * (dx > 0 ? -1 : 1)]); };
    C(0, 0, 1, 1, true); if (w > 90) chip(w * (.24 + R() * .1), 0, 0, 1); C(w, 0, -1, 1); if (h > 70) chip(w, h * .4, -1, 0); C(w, h, -1, -1, true); if (w > 90) chip(w * (.72 + R() * .08), h, 0, -1); C(0, h, 1, -1);
    return poly(q.map(([x, y]) => [i + x * (w - 2 * i) / w, i + y * (h - 2 * i) / h])); },
  // 붓 한 획: 시작은 뭉툭, 끝은 갈라짐
  brush: ({ w, h, i, R }) => { const top = [], bot = [], m = 7; for (let k = 0; k <= m; k++) { const t = k / m; top.push([w * (.04 + t * .92), 1 + R() * h * .07 + (t < .1 ? h * .1 : 0)]); bot.push([w * (.95 - t * .9), h - 1 - R() * h * .09 - (t > .9 ? h * .12 : 0)]); }
    const end = [], s = Math.max(5, Math.round(h / 9)); for (let k = 1; k < s; k++) end.push([w - (k % 2 ? R() * 5 : 10 + R() * Math.min(26, w * .12)), h * k / s]); // 갈라진 끝
    const st = [[w * .012, h * .74], [0, h * .5], [w * .016, h * .24]];
    return poly([...top, ...end, ...bot, ...st].map(([x, y]) => [i + x * (w - 2 * i) / w, i + y * (h - 2 * i) / h])); },
};
// 둥근 버튼: 테마마다 '원'도 다르게 (육각 너트, 깨진 돌, 먹 동그라미…)
const ring = (R, w, h, i, m, amp, sm, ph = 0) => { const P = [...Array(m)].map((_, k) => { const a = TAU * (k + ph) / m, q = 1 - R() * amp; return [w / 2 + Math.cos(a) * (w / 2 - i) * q, h / 2 + Math.sin(a) * (h / 2 - i) * q]; }); return sm ? smooth(P) : poly(P); };
const CIRCLE = {
  cut: c => ring(() => 0, c.w, c.h, c.i, 8, 0, false, .5), notch: c => { const m = 16, P = []; for (let k = 0; k < m * 4; k++) { const a = TAU * k / (m * 4), q = 1 - .035 * (1 - Math.cos(a * m)); P.push([c.w / 2 + Math.cos(a) * (c.w / 2 - c.i) * q, c.h / 2 + Math.sin(a) * (c.h / 2 - c.i) * q]); } return smooth(P); },
  quad: c => ring(c.R, c.w, c.h, c.i, 11, .05, false), slant: c => ring(c.R, c.w, c.h, c.i, 11, .05, false), rough: c => ring(c.R, c.w, c.h, c.i, 14, .035, true), plank: c => ring(c.R, c.w, c.h, c.i, 16, .04, true), stone: c => ring(c.R, c.w, c.h, c.i, 11, .085, false), brush: c => ring(c.R, c.w, c.h, c.i, 18, .075, true),
};
const oval = ({ w, h, i }) => `M${i},${n(h / 2)}A${n(w / 2 - i)},${n(h / 2 - i)} 0 1 1 ${n(w - i)},${n(h / 2)}A${n(w / 2 - i)},${n(h / 2 - i)} 0 1 1 ${i},${n(h / 2)}Z`;
const pathOf = (c, i = 0) => c.P.path ? c.P.path : (c.P.circle ? (CIRCLE[c.P.shape] || oval) : SHAPE[c.P.shape])({ w: c.w, h: c.H, r: c.P.r, i: n(i), R: rng(c.seed), P: c.P });

// ── 재질 ── clip 안을 채운다. c.zone(k) = 무늬를 그려도 되는 모서리 구역에서 고른 x (가운데 띠는 비움)
const G = (c, stops, x2 = 0, y2 = 1) => { const id = `${c.k}g${++uid}`; c.defs.push(`<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, col, a = 1]) => `<stop offset="${o}" stop-color="${col}" stop-opacity="${a}"/>`).join('')}</linearGradient>`); return `url(#${id})`; };
const blur = (c, s) => { const id = `${c.k}b${++uid}`; c.defs.push(`<filter id="${id}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${s}"/></filter>`); return `filter="url(#${id})"`; };
const full = (c, fill, extra) => rect(-6, -6, c.w + (c.P.path ? 60 : 12), c.H + 12, fill, extra); // path = 말풍선: 꼬리까지 칠함
const MAT = {
  flat: c => full(c, c.P.grad ? G(c, [[0, lite(c.col, c.P.grad)], [1, c.col]]) : c.col),

  plastic(c) { // 반들한 플라스틱 + 배구공 이음선 같은 곡선 빛
    const W = lum(c.col) > .92, H = c.H, w = c.w, s = full(c, W ? G(c, [[0, '#ffffff'], [.55, mix(c.col, c.T.colors.primary, .03)], [1, mix(c.col, c.T.colors.primary, .13)]]) : G(c, [[0, lite(c.col, .3)], [.55, c.col], [1, c.dk(.1)]]));
    if (c.P.small || c.P.circle) return s;
    const k = Math.min(1, c.Q / 110), f = W ? mix('#ffffff', c.T.colors.primary, .35) : '#ffffff';
    return s + circ(w + H * .3 * k, H * (1 + .5 * k), H * 1.6 * k, f, `fill-opacity="${W ? .2 : .13}"`) + circ(w + H * .15 * k, H * (1 + .7 * k), H * 1.32 * k, f, `fill-opacity="${W ? .22 : .15}"`);
  },

  jelly(c) { // 젤리: 아래가 환하게 비치고 윗면에 또렷한 광택
    const { w, H, r } = c, m = Math.min(w, H), g = Math.max(3, m * .09), s = full(c, G(c, [[0, lite(c.col, .28)], [.42, c.col], [.72, c.dk(.16)], [1, lite(c.col, .3)]]));
    if (H < 14) return s + rect(g, H * .16, Math.max(0, w - g * 2), H * .26, '#fff', `rx="${n(H * .13)}" fill-opacity=".6"`);
    if (c.P.circle) return s + `<ellipse cx="${n(w * .5)}" cy="${n(H * .27)}" rx="${n(w * .33)}" ry="${n(H * .19)}" fill="${G(c, [[0, '#ffffff', .95], [1, '#ffffff', .12]])}"/>` + circ(w * .74, H * .72, m * .045, '#fff', 'fill-opacity=".55"');
    const gh = c.P.xy ? 14 : Math.min(H * .36, 30);
    return s + rect(g + r * .12, g, w - g * 2 - r * .24, gh, G(c, [[0, '#ffffff', .88], [1, '#ffffff', .1]]), `rx="${n(Math.min(gh / 2, r * .7))}"`) + (c.P.small ? '' : `<ellipse cx="${n(w - r * .95)}" cy="${n(H - r * .62)}" rx="${n(r * .22)}" ry="${n(r * .12)}" fill="#fff" fill-opacity=".5" transform="rotate(-32 ${n(w - r * .95)} ${n(H - r * .62)})"/>`);
  },

  wood(c) { // 널빤지 나뭇결: 결은 모서리 구역에서만 굽이치고 가운데 띠에선 곧다
    const { w, H, R, L, Q } = c, rows = c.P.xy ? (H > 100 ? 3 : 1) : Math.max(1, Math.round(H / 62)), ph = H / rows, D = c.dk(.42); let s = full(c, c.col);
    for (let p = 0; p < rows; p++) {
      const y0 = p * ph; s += rect(-6, y0, w + 12, ph, G(c, [[0, lite(c.col, .1 + R() * .06)], [.5, mix(c.col, c.dk(.2), R() * .5)], [1, c.dk(.2)]]));
      const kn = ph > 34 && !c.P.small && !c.P.xy, kx = R() < .5 ? L * (.3 + R() * .35) : w - Q * (.3 + R() * .35), ky = y0 + ph * (.35 + R() * .3), kr = ph * .1;
      const m = Math.max(2, Math.round(ph / 7));
      for (let k = 0; k < m; k++) { const y = y0 + ph * (k + .5 + (R() - .5) * .5) / m, a = Math.min(6, ph * .09); if (!c.free(y)) continue; const bump = x => kn && Math.abs(x - kx) < 60 ? (y < ky ? -1 : 1) * kr * 1.7 * Math.exp(-((y - ky) ** 2) / (kr * kr * 9)) : 0, off = () => (R() - .5) * a;
        const P = [[-6, y + off()], [L * .3, y + off() + bump(L * .3)], [L * .62, y + off() + bump(L * .62)], [L, y], [w - Q, y], [w - Q * .62, y + off() + bump(w - Q * .62)], [w - Q * .3, y + off() + bump(w - Q * .3)], [w + 6, y + off()]];
        s += line(smooth(P, false), R() < .72 ? D : lite(c.col, .3), .8 + R() * 1.5, `stroke-opacity="${n(.28 + R() * .34)}" stroke-linecap="round"`); }
      if (kn) s += [2.1, 1.35, .7].map((q, j) => `<ellipse cx="${n(kx)}" cy="${n(ky)}" rx="${n(kr * q * 1.5)}" ry="${n(kr * q)}" fill="${j === 2 ? c.dk(.55) : 'none'}" stroke="${D}" stroke-width="1.3" stroke-opacity=".6"/>`).join('');
      if (p) s += rect(-6, y0 - 1.2, w + 12, 2.6, c.dk(.62)) + rect(-6, y0 + 1.4, w + 12, 1.4, lite(c.col, .35), 'fill-opacity=".5"');
    }
    return s;
  },

  metal(c) { // 도색 철판: 가로 헤어라인 + 가운데서 꺾이는 빛 + 긁힌 자국
    const { w, H, R, L, Q } = c; let s = full(c, G(c, [[0, lite(c.col, .22)], [.46, lite(c.col, .05)], [.48, c.dk(.07)], [1, c.dk(.2)]]));
    if (H < 20) return s;
    if (!c.P.xy) for (let y = 3; y < H; y += 3 + R() * 3) s += rect(-6, y, w + 12, .7, R() < .5 ? '#ffffff' : '#000000', `fill-opacity="${n(.03 + R() * .05)}"`);
    if (!c.P.small) for (let k = 0; k < 7; k++) { const x = c.zone(R()), y = c.zoneY(.06 + R() * .88), l = 5 + R() * 13, a = -.5 - R() * .5, x1 = x < L ? Math.max(2, x - l) : x, y1 = y > H / 2 ? y + l * .6 : y; s += line(`M${n(x1)},${n(y1)}l${n(Math.cos(a) * l)},${n(Math.sin(a) * l)}`, lite(c.col, .6), .9 + R(), 'stroke-opacity=".45" stroke-linecap="round"') + line(`M${n(x1 + 1)},${n(y1 + 1)}l${n(Math.cos(a) * l * .8)},${n(Math.sin(a) * l * .8)}`, c.dk(.5), .8, 'stroke-opacity=".5"'); }
    return s;
  },

  stone(c) { // 깎은 돌: 넓은 얼룩 + 티끌 + 가장자리에서 뻗는 금
    const { w, H, R, L, Q } = c; let s = full(c, G(c, [[0, lite(c.col, .12)], [1, c.dk(.16)]]));
    if (H < 20) return s;
    const area = (Math.min(w, L + Q) * H) / 900;
    for (let k = 0; k < area * .8; k++) { const x = c.zone(R() * .9 + .05), y = c.zoneY(R()), q = 5 + R() * 11, m = 6, P = [...Array(m)].map((_, j) => { const a = TAU * j / m, z = q * (.55 + R() * .5); return [x + Math.cos(a) * z * 1.3, y + Math.sin(a) * z * .7]; }); s += `<path d="${poly(P)}" fill="${R() < .5 ? '#ffffff' : c.dk(.6)}" fill-opacity="${n(.04 + R() * .06)}"/>`; }
    for (let k = 0; k < area * 2.6; k++) s += circ(c.zone(R()), c.zoneY(R()), .6 + R() * 1.1, R() < .4 ? lite(c.col, .5) : c.dk(.55), `fill-opacity="${n(.25 + R() * .4)}"`);
    if (!c.P.small) for (const [x0, y0, dx, dy] of [[w - Q * .22, 0, -.45, 1], [L * .16, H, .5, -1]]) { let x = x0, y = y0; const P = [[x, y]], m = c.P.xy ? 2 : 3 + Math.floor(R() * 2); for (let k = 0; k < m; k++) { x += (dx * (4 + R() * 9)) * (R() < .25 ? -1 : 1); y += dy * H * (.07 + R() * .08); P.push([x, y]); } const d = 'M' + P.map(p => p.map(n).join(',')).join('L'); s += line(d, lite(c.col, .45), 1.4, 'stroke-opacity=".6" transform="translate(1.3 1.3)" stroke-linejoin="round"') + line(d, c.dk(.72), 1.8, 'stroke-linejoin="round" stroke-linecap="round"'); }
    return s;
  },

  paper(c) { // 종이: 모서리로 갈수록 바랜 색 + 섬유
    const { w, H, R, L, Q } = c; let s = full(c, c.col); if (Math.min(w, H) < 30) return s;
    const f = blur(c, 7), old = c.P.age || c.dk(.22);
    for (const [x, y] of [[0, 0], [w, 0], [w, H], [0, H]]) s += `<ellipse cx="${x}" cy="${y}" rx="${n(L * (.4 + R() * .35))}" ry="${n(Math.min(H * .4, 46) * (.5 + R() * .5))}" fill="${old}" fill-opacity="${c.P.ageK ?? .3}" ${f}/>`;
    if (!c.P.small) for (let k = 0; k < (c.P.fiber ?? 16); k++) { const l = 4 + R() * 9, a = R() * TAU, in1 = (v, lo, hi, q) => Math.max(lo + q, Math.min(hi - q, v)), xl = R() < .5, yt = R() < .5, x = xl ? in1(R() * L, 0, L, l) : in1(w - R() * Q, w - Q, w, l), y = !c.P.xy ? R() * H : yt ? in1(R() * c.vT, 0, c.vT, l) : in1(H - R() * c.vB, H - c.vB, H, l); s += line(`M${n(x)},${n(y)}q${n(Math.cos(a) * l * .5 + 2)},${n(Math.sin(a) * l * .5 - 2)} ${n(Math.cos(a) * l)},${n(Math.sin(a) * l)}`, R() < .6 ? old : '#ffffff', .7 + R() * .6, `stroke-opacity="${n(.25 + R() * .4)}" stroke-linecap="round"`); }
    return s;
  },

  felt(c) { // 펠트 천: 짧은 털이 사방으로
    const { w, H, R } = c; let s = full(c, c.col); const m = Math.min(1500, w * H / 9), A = ['', '', ''];
    for (let k = 0; k < m; k++) { const x = R() * w, y = R() * H, a = R() * TAU, l = 2.5 + R() * 4; A[k % 3] += `M${n(x)},${n(y)}q${n(Math.cos(a + .6) * l * .6)},${n(Math.sin(a + .6) * l * .6)} ${n(Math.cos(a) * l)},${n(Math.sin(a) * l)}`; }
    return s + line(A[0], lite(c.col, .38), .8, 'stroke-opacity=".5"') + line(A[1], c.dk(.3), .8, 'stroke-opacity=".38"') + line(A[2], lite(c.col, .18), .9, 'stroke-opacity=".5"');
  },

  enamel(c) { // 칠보: 깊은 색이 가운데로 갈수록 밝고, 대각선 빛
    const { w, H, L, Q } = c, s = full(c, G(c, [[0, c.dk(.34)], [.5, lite(c.col, .1)], [1, c.dk(.42)]])); if (H < 30 || c.P.small) return s;
    return s + `<path d="M${n(L * .28)},-6h${n(L * .2)}l${n(-H * .5)},${H + 12}h${n(-L * .2)}zM${n(L * .56)},-6h${n(L * .07)}l${n(-H * .5)},${H + 12}h${n(-L * .07)}z" fill="#fff" fill-opacity=".1"/>` + rect(-6, 0, w + 12, H * .5, G(c, [[0, '#ffffff', .2], [1, '#ffffff', 0]]));
  },

  pixel(c) { // 도트: 윗줄은 밝게, 아랫줄은 어둡게. 전부 4px 격자
    const { w, H } = c, p = 4, i = c.inset; let s = full(c, c.col); if (H < 16) return s + rect(0, i, w, p, lite(c.col, .5));
    s += rect(0, H - i - p * (H > 60 ? 2 : 1), w, p * 2, c.dk(.24)) + rect(w - i - p, i, p, H, c.dk(.24)) + rect(0, i, w, p, lite(c.col, .5)) + rect(i, i, p, H - i * 2 - p, lite(c.col, .5));
    if (H > 50 && !c.P.small && !c.P.circle) s += rect(i + p * 3, i + p * 3, p * 3, p, '#ffffff', 'fill-opacity=".85"') + rect(i + p * 3, i + p * 4, p, p, '#ffffff', 'fill-opacity=".85"'); // 반사광 도트
    return s;
  },

  glass(c) { // 홀로그램 유리: 반투명 + 왼쪽 위 빛 + 주사선
    const { w, H, L } = c, a = c.P.alpha ?? 1; let s = full(c, G(c, [[0, c.col, .5 * a], [.5, c.col, .2 * a], [1, c.col, .36 * a]]));
    if (!c.P.xy) for (let y = 2; y < H; y += 4) s += rect(-6, y, w + (c.P.path ? 60 : 12), 1, '#ffffff', 'fill-opacity=".045"');
    return H < 30 || c.P.path ? s : s + `<path d="M0,0H${n(L * .8)}L${n(L * .8 - H * .6)},${H}H0Z" fill="${G(c, [[0, '#ffffff', .16], [1, '#ffffff', 0]])}"/>`;
  },

  ink(c) { // 붓 먹: 가로로 흐르는 농담 + 끝쪽 갈필(마른 붓)
    const { w, H, R, Q } = c; let s = full(c, G(c, [[0, c.dk(.25)], [.35, c.col], [1, mix(c.col, '#ffffff', .1)]]));
    for (let k = 0; k < H / 6; k++) { const y = H * (k + R()) / (H / 6); if (c.free(y)) s += rect(-6, y, w + 12, .8 + R() * 1.6, R() < .5 ? '#ffffff' : '#000000', `fill-opacity="${n(.04 + R() * .08)}"`); }
    for (let k = 0; k < H / 4; k++) { const y = H * (.06 + R() * .88), x0 = w - Q * (.12 + R() * R() * .85); if (c.free(y)) s += line(`M${n(x0)},${n(y)}L${n(w + 8)},${n(y + (R() - .5) * 3)}`, c.P.gap || c.T.colors.paper, .7 + R() * 1.7, `stroke-opacity="${n(.5 + R() * .5)}" stroke-linecap="round"`); }
    return s;
  },

  halftone(c) { // 만화 인쇄: 평평한 색 + 오른쪽 아래로 커지는 망점 + 왼쪽 위 흰 빛
    const { w, H, Q, L } = c; let s = full(c, c.col), d = ''; if (H < 24) return s;
    const g = 8, x0 = w - Q + 4; for (let y = 0, j = 0; y < H + g; y += g * .87, j++) for (let x = x0 + (j % 2) * g / 2; x < w + g; x += g) { const t = (x - x0) / Q * .75 + y / H * .45 - .3, r = Math.min(g * .56, g * .62 * t); if (r > .7) d += `M${n(x - r)},${n(y)}a${n(r)},${n(r)} 0 1 0 ${n(r * 2)},0a${n(r)},${n(r)} 0 1 0 ${n(-r * 2)},0`; }
    s += `<path d="${d || 'M0,0'}" fill="${lum(c.col) > .9 ? mix(c.col, c.T.colors.line, .2) : c.dk(.22)}"/>`;
    return c.P.small ? s : s + `<path d="M${n(L * .16)},${n(H * .42)}L${n(L * .22)},${n(H * .17)}H${n(L * .66)}L${n(L * .62)},${n(H * .24)}H${n(L * .3)}L${n(L * .25)},${n(H * .42)}Z" fill="#fff" fill-opacity=".85"/>`;
  },
};

// ── 액자(frame) 칠 ── 몸통 바깥쪽 띠
const FRAME = {
  gold: c => G(c, [[0, '#fff3b8'], [.16, '#f0c552'], [.45, '#b87a1e'], [.55, '#ffe58e'], [.8, '#c98d2b'], [1, '#7d4c10']]),
  silver: c => G(c, [[0, '#ffffff'], [.3, '#c3ccd8'], [.52, '#77839a'], [.6, '#eef2f7'], [1, '#69748a']]),
  white: () => '#ffffff',
};

// ── 테두리 선 ──
const EDGE = {
  none: () => '',
  outline: c => line(pathOf(c, c.lw / 2), c.ln, c.lw, 'stroke-linejoin="round"') + (c.P.inner && c.H > 20 ? line(pathOf(c, c.lw + c.P.inner[0]), c.P.inner[2] || '#ffffff', c.P.inner[1], `stroke-opacity="${c.P.inner[3] ?? .62}" stroke-linejoin="round"`) : ''),
  // 깎아 낸 듯: 위쪽 선은 밝게, 아래쪽 선은 어둡게
  bevel: c => { const b = c.P.bevel ?? 5, i = c.inset; return `<g clip-path="url(#${c.k}c)">${line(pathOf(c, i), G(c, [[0, '#ffffff', c.P.bevelK ?? .55], [.45, '#ffffff', .06], [.6, '#000000', .08], [1, '#000000', .5]]), b * 2, 'stroke-linejoin="round"')}</g>` + (c.lw ? line(pathOf(c, c.lw / 2), c.ln, c.lw, 'stroke-linejoin="round"') : ''); },
  // 금테: 바깥 어두운 선 + 안쪽 어두운 선 + 가는 금선
  gilt: c => line(pathOf(c, .8), '#4a2a08', 1.6, 'stroke-linejoin="round"') + line(pathOf(c, c.inset), '#4a2a08', 1.5, 'stroke-linejoin="round" stroke-opacity=".85"') + (c.H > 40 && !c.P.small ? line(pathOf(c, c.inset + 5), '#ffe08a', 1.2, 'stroke-opacity=".8" stroke-linejoin="round"') : ''),
  // 네온관: 번진 빛 + 또렷한 심
  glow: c => line(pathOf(c, 1.5), c.ln, 5, `${blur(c, 3.2)} stroke-opacity=".75"`) + line(pathOf(c, 1.2), c.ln, 1.6) + line(pathOf(c, 1.2), '#ffffff', .7, 'stroke-opacity=".75"'),
  // 천 가장자리: 안쪽 그늘 + 바늘땀 (땀 간격 12 = 반복 구간의 약수)
  stitch(c) {
    const { w, H, L, Q } = c, i = Math.min(7, H * .16), p = 12, r = Math.max(0, Math.min(c.P.r, w / 2, H / 2) - i * .75), th = c.P.thread || lite(c.col, .72); let d = '';
    let s = `<g clip-path="url(#${c.k}c)">${line(pathOf(c, 0), c.dk(.5), 7, `${blur(c, 2.4)} stroke-opacity=".6"`)}${line(pathOf(c, 1), lite(c.col, .5), 1.6, 'stroke-opacity=".55"')}</g>`; if (H < 24) return s;
    if (c.P.circle) { const q = Math.round(TAU * (w / 2 - i) / p); for (let k = 0; k < q; k++) { const a = TAU * k / q, b = a + TAU / q * .58; d += `M${n(w / 2 + Math.cos(a) * (w / 2 - i))},${n(H / 2 + Math.sin(a) * (H / 2 - i))}L${n(w / 2 + Math.cos(b) * (w / 2 - i))},${n(H / 2 + Math.sin(b) * (H / 2 - i))}`; } } else {
      const V = c.P.vL ?? H / 2 - 6;
      for (let x = L - Math.floor((L - i - r) / p) * p; x + 7 <= w - i - r + 1; x += p) d += `M${n(x + 2)},${i}h7M${n(x + 2)},${n(H - i)}h7`;
      for (let y = V - Math.floor((V - i - r) / p) * p; y + 7 <= H - i - r + 1; y += p) d += `M${i},${n(y + 2)}v7M${n(w - i)},${n(y + 2)}v7`;
      const m = Math.max(1, Math.round(r * 1.57 / p)); if (r > 5) for (const [cx, cy, a0] of [[i + r, i + r, Math.PI], [w - i - r, i + r, -Math.PI / 2], [w - i - r, H - i - r, 0], [i + r, H - i - r, Math.PI / 2]]) for (let k = 0; k < m; k++) { const a = a0 + (k + .2) * Math.PI / 2 / m, b = a + Math.PI / 2 / m * .6; d += `M${n(cx + Math.cos(a) * r)},${n(cy + Math.sin(a) * r)}L${n(cx + Math.cos(b) * r)},${n(cy + Math.sin(b) * r)}`; }
    }
    return s + line(d, c.dk(.55), 3, 'stroke-opacity=".5" stroke-linecap="round" transform="translate(0 1.3)"') + line(d, th, 2.5, 'stroke-linecap="round"');
  },
  // 붓으로 두른 선: 굵기가 변함
  inkline: c => line(pathOf(c, 1.6), c.ln, c.lw, 'stroke-opacity=".9" stroke-linejoin="round"') + `<g transform="translate(.8 1)">${line(pathOf(c, 2.2), c.ln, c.lw * .8, `stroke-opacity=".55" stroke-dasharray="${n(c.w * .5)} ${n(c.w * .13)} ${n(c.w * .3)} 9" stroke-linecap="round"`)}</g>`,
};

// ── 장식 ── 모서리 구역에만 놓는다
const screw = (c, x, y, r, col) => circ(x, y + 1, r + .8, '#000', 'fill-opacity=".45"') + circ(x, y, r, G(c, [[0, lite(col, .55)], [1, mix(col, '#000000', .35)]])) + line(`M${n(x - r * .6)},${n(y - r * .3)}L${n(x + r * .6)},${n(y + r * .3)}`, '#1b1f27', r * .36, 'stroke-opacity=".8"');
const star4 = (x, y, r) => `M${n(x)},${n(y - r)}Q${n(x + r * .16)},${n(y - r * .16)} ${n(x + r)},${n(y)}Q${n(x + r * .16)},${n(y + r * .16)} ${n(x)},${n(y + r)}Q${n(x - r * .16)},${n(y + r * .16)} ${n(x - r)},${n(y)}Q${n(x - r * .16)},${n(y - r * .16)} ${n(x)},${n(y - r)}Z`;
const corners = (c, m) => [[m, m, 1, 1], [c.w - m, m, -1, 1], [c.w - m, c.H - m, -1, -1], [m, c.H - m, 1, -1]];
const DECO = {
  net: c => { const id = c.k + 'n'; c.defs.push(`<pattern id="${id}" width="15" height="15" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0,0H15M0,0V15" stroke="#fff" stroke-width="4" stroke-opacity=".28"/></pattern><linearGradient id="${id}g"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="${id}m"><rect width="${n(c.L)}" height="${c.H}" fill="url(#${id}g)"/></mask>`); return `<g clip-path="url(#${c.k}c)">${rect(0, 0, c.L, c.H, `url(#${id})`, `mask="url(#${id}m)"`)}</g>`; },
  nails: c => { const q = c.H > 60 ? [.24, .76] : [.5], x = Math.min(17, c.L * .3); return q.flatMap(k => [x, c.w - x].map(px => circ(px + .5, c.H * k + 1.6, 4.4, '#000', 'fill-opacity=".35"') + circ(px, c.H * k, 4, G(c, [[0, '#d9dbe0'], [1, '#5c6069']]), 'stroke="#2b2521" stroke-width="1.2"') + circ(px - 1.2, c.H * k - 1.3, 1.2, '#fff', 'fill-opacity=".8"'))).join(''); },
  bolts: c => corners(c, c.P.boltAt ?? 13).map(([x, y]) => screw(c, x, y, 4.2, '#aab3c0')).join(''),
  hazard: c => { const id = c.k + 'z', w = Math.min(26, c.L * .32); c.defs.push(`<clipPath id="${id}"><path d="${pathOf(c, c.inset + 4)}"/></clipPath>`); let d = ''; for (let y = -w; y < c.H + w; y += 18) d += `M0,${y + w}L${w},${y}v9L0,${y + w + 9}Z`; return `<g clip-path="url(#${id})">${rect(0, 0, w, c.H, '#ffd23a')}<path d="${d}" fill="#22262e"/>${rect(w, 0, 2.4, c.H, '#000', 'fill-opacity=".5"')}</g>`; },
  gems: c => [[c.lw + 1, 1], [c.w - c.lw - 1, -1]].map(([x, s]) => { const y = c.H / 2, r = Math.min(12, c.H * .16), P = q => poly([[x, y - r * q], [x + r * .82 * q, y], [x, y + r * q], [x - r * .82 * q, y]]); return `<path d="${P(1.5)}" fill="${FRAME.gold(c)}" stroke="#4a2a08" stroke-width="1.5" stroke-linejoin="round"/><path d="${P(.92)}" fill="${c.T.colors.gem || '#e0405e'}" stroke="#4a2a08" stroke-width="1.2" stroke-linejoin="round"/><path d="${poly([[x, y - r * .8], [x + r * .5, y - r * .08], [x - r * .5, y - r * .08]])}" fill="#fff" fill-opacity=".5"/>`; }).join(''),
  // 금빛 덩굴 모서리
  flourish: c => corners(c, c.inset + 3).map(([x, y, sx, sy]) => `<g transform="translate(${n(x)} ${n(y)}) scale(${sx} ${sy})" fill="none" stroke-linecap="round">${['#4a2a08', '#f3cb62'].map((col, k) => { const w = k ? 2.2 : 4.6; return `<path d="M4,30C4,16 16,4 30,4M8,30C9,40 20,38 18,30C17,25 11,26 12,30M30,8C40,9 38,20 30,18C25,17 26,11 30,12M12,12C18,16 22,17 27,27" stroke="${col}" stroke-width="${w}"/>` + `<circle cx="29" cy="29" r="${k ? 2.6 : 3.8}" fill="${col}" stroke="none"/>`; }).join('')}</g>`).join(''),
  // 홀로그램: 모서리 꺾쇠 + 눈금 + 작은 표식
  ticks: c => { const { w, H, ln, L } = c, a = Math.min(18, H * .3); let s = corners(c, -4).map(([x, y, sx, sy]) => line(`M${n(x)},${n(y + sy * a)}V${n(y)}H${n(x + sx * a)}`, ln, 2.4)).join(''); if (H > 50) { for (let k = 0; k < 5; k++) s += rect(w - 14 - k * 6, H - 9, 3, k % 2 ? 3 : 5, ln, 'fill-opacity=".8"'); s += rect(10, 7, Math.min(26, L * .4), 2.4, ln) + rect(10, 12, Math.min(12, L * .2), 1.6, ln, 'fill-opacity=".6"'); } return s; },
  // 새긴 룬 문자 (빛남)
  runes: c => { const S = ['M0,-9V9M0,-9L7,-3L0,1', 'M-5,-9V9M5,-9V9M-5,-3L5,3', 'M0,-9V9M-6,-3L0,-9L6,-3', 'M-5,-8L5,0L-5,8', 'M0,-9V9M-6,-6L6,6'], g = c.T.colors.rune || '#7df0ff', f = blur(c, 2.4); return [[Math.min(22, c.L * .4), 0], [c.w - Math.min(22, c.Q * .4), 2]].map(([x, k]) => { const d = S[(k + c.seed) % S.length], t = `transform="translate(${n(x)} ${n(c.H / 2)}) scale(${n(Math.min(1.2, c.H / 80))})"`; return `<g ${t}>${line(d, '#000', 5, 'stroke-opacity=".5" transform="translate(0 -1.2)"')}${line(d, g, 5, `${f} stroke-opacity=".9"`)}${line(d, lite(g, .55), 2.4, 'stroke-linecap="round" stroke-linejoin="round"')}</g>`; }).join(''); },
  // 이끼: 윗변을 타고 자라 아래로 늘어진 덩어리
  moss: c => { const R = rng(c.seed + 5), M = c.T.colors.moss || '#6f9a4a', clump = (x0, s, len) => { const m = Math.max(3, Math.round(len / 10)), top = [], bot = []; for (let k = 0; k <= m; k++) { const t = k / m, x = x0 + s * len * t; top.push([x, -1 - R() * 2.4 * (1 - t)]); bot.push([x, 2 + (1 - t * .8) * (R() < .45 ? 8 + R() * 8 : 2 + R() * 4)]); }
      const P = [...top, ...bot.reverse()], hi = [...Array(m)].map(() => { const t = R() * R(); return [x0 + s * len * (t * .85 + .05), .8 + R() * 5 * (1 - t), .9 + R() * 1.7]; }); return `<path d="${smooth(P)}" transform="translate(0 2)" fill="${mix(M, '#10180a', .7)}" fill-opacity=".75"/><path d="${smooth(P)}" fill="${G(c, [[0, lite(M, .12)], [1, mix(M, '#14200c', .28)]])}"/>${hi.map(([x, y, r]) => circ(x, y, r, lite(M, .42), 'fill-opacity=".8"')).join('')}`; };
    return clump(c.L * .05, 1, Math.min(c.L * .55, 52)) + (R() < .65 ? clump(c.w - c.Q * .06, -1, Math.min(c.Q * .34, 34)) : ''); },
  // 낙관 (붉은 도장)
  seal: c => { const s = Math.min(26, c.H * .3), x = c.w - s - 12, y = c.H - s - 12, R = rng(c.seed + 3); return `<g transform="translate(${n(x)} ${n(y)}) rotate(-4)"><path d="${SHAPE.rough({ w: s, h: s, r: 3, i: 0, R, P: { wob: 2 } })}" fill="${c.T.colors.accent}"/>${line(`M${n(s * .25)},${n(s * .24)}H${n(s * .75)}M${n(s * .5)},${n(s * .24)}V${n(s * .76)}M${n(s * .24)},${n(s * .5)}H${n(s * .76)}M${n(s * .28)},${n(s * .76)}H${n(s * .72)}`, c.T.colors.paper, s * .09, 'stroke-linecap="round"')}</g>`; },
  splat: c => { const R = rng(c.seed + 9); let s = ''; for (let k = 0; k < 6; k++) s += circ(c.w - 4 + R() * 12, c.H * (.1 + R() * .85), .8 + R() * R() * 3.4, c.col); return s; },
  // 만화 집중선
  zip: c => { const R = rng(c.seed + 2); let s = ''; for (let k = 0; k < 7; k++) { const y = c.H * (.1 + k * .12), l = c.Q * (.1 + R() * .26); s += `<path d="M${n(c.w + 2)},${n(y)}l${n(-l)},1.6l${n(l)},1.6z" fill="#fff" fill-opacity=".7"/>`; } return `<g clip-path="url(#${c.k}c)">${s}</g>`; },
  // 천에 단 단추
  buttons: c => [Math.min(24, c.L * .42), c.w - Math.min(24, c.Q * .42)].map((x, k) => { const y = c.H / 2, r = Math.min(9, c.H * .14), b = k ? c.T.colors.gold : c.T.colors.sky; return circ(x, y + 2.4, r + .6, '#000', 'fill-opacity=".3"') + circ(x, y, r, b, `stroke="${mix(b, '#2a1a20', .4)}" stroke-width="1.4"`) + circ(x, y, r * .66, 'none', `stroke="${mix(b, '#2a1a20', .28)}" stroke-width="1.1"`) + line(`M${n(x - r * .25)},${n(y - r * .25)}L${n(x + r * .25)},${n(y + r * .25)}M${n(x + r * .25)},${n(y - r * .25)}L${n(x - r * .25)},${n(y + r * .25)}`, '#fff', 1.7, 'stroke-linecap="round"'); }).join(''),
};

// ── 판(plate) ── 모든 부품의 몸통. 그림자 → 두께 → 액자 → 재질 → 눌림 → 테두리 → 장식
const BASE = { shape: 'round', material: 'flat', edge: 'outline', lw: 2.4, lip: 5, r: 24, shadow: 'soft', shapeColor: null };
export function plate(T, role, w, h, o = {}) {
  // 우선순위: 엔진 기본 < 테마 base < 부품 기본(색·모서리) < 테마 roles < 부품 고정값
  const { color, r, ...fix } = o, soft = { ...(color ? { color } : {}), ...(r != null ? { r } : {}) };
  const P = { ...BASE, ...T.base, ...soft, ...(T.roles?.[role.split('.')[0]] || {}), ...(T.roles?.[role] || {}), ...fix, ...o.force }, C = T.colors;
  const lip = P.lip, H = h - lip, k = 'u' + (++uid), seed = P.seed ?? hash(role + w + 'x' + h) % 900 + (T.seed || 0);
  const pick = v => (v && C[v]) || v, col = P.off ? C.off : pick(P.color) || C.primary, DK = C.deep || '#1c1f3b';
  const c = { T, P, role, w, h, H, k, seed, col, defs: [], R: rng(seed + 11), lw: P.lw, r: Math.min(P.r, w / 2, H / 2), dk: q => mix(col, DK, q) };
  c.L = Math.min(P.L ?? w / 2 - 4, w / 2); c.Q = Math.min(P.Q ?? w / 2 - 4, w / 2);
  c.ln = P.off ? mix(C.off, DK, .4) : P.line === 'self' ? c.dk(P.lineK ?? .52) : P.line === 'col' ? lite(col, .3) : pick(P.line) || C.line; // self = 자기 색을 어둡게, col = 자기 색을 밝게
  c.zone = t => (t < .5 ? t * 2 * c.L * .96 : w - (t - .5) * 2 * c.Q * .96);
  // 세로로도 늘리는 부품(xy)은 세로 띠에도 무늬를 두지 않는다
  const vT = P.vL ?? H / 2, vB = Math.max(4, h - lip - vT - (T.tile ? 24 : 8)); c.vT = vT; c.vB = vB; c.free = y => !P.xy || y < vT - 3 || y > H - vB + 3; c.zoneY = t => (!P.xy ? t * H : t < .5 ? t * 2 * vT * .94 : H - (t - .5) * 2 * vB * .94);
  const fw = P.frame ? P.frame[1] : 0; c.inset = fw || (P.edge === 'outline' || P.edge === 'bevel' ? c.lw : 0);
  const outer = pathOf(c, 0), body = fw ? pathOf(c, fw) : outer;
  c.defs.push(`<clipPath id="${k}c"><path d="${body}"/></clipPath>`);
  const dy = P.press ? Math.max(0, lip - 1.5) : 0, lipCol = P.off ? mix(C.off, DK, .35) : P.lipColor ? pick(P.lipColor) : P.edge === 'none' && !P.frame ? c.dk(.3) : c.ln;
  let s = '';
  if (P.shadow === 'soft') { const id = k + 's', q = P.press ? .5 : 1; c.defs.push(`<filter id="${id}" x="-30%" y="-30%" width="160%" height="180%"><feGaussianBlur stdDeviation="${n((P.sh?.[1] ?? 4) * q)}"/></filter>`); s += `<path d="${outer}" transform="translate(0 ${n(lip + (P.sh?.[0] ?? 4) * q)})" fill="${C.shadow || DK}" fill-opacity="${P.sh?.[2] ?? .3}" filter="url(#${id})"/>`; }
  if (P.shadow === 'hard') s += `<path d="${outer}" transform="translate(${P.press ? 2 : 6} ${n(lip + (P.press ? 2 : 6))})" fill="${P.hardColor ? pick(P.hardColor) : c.ln}"/>`;
  if (lip) for (let q = 1; q <= Math.ceil(lip / 3); q++) s += `<path d="${outer}" transform="translate(0 ${n(Math.min(lip, q * 3))})" fill="${lipCol}"/>`;
  const strokeLip = lip && P.lipLine ? line(outer, c.ln, c.lw, `transform="translate(0 ${lip})"`) : '';
  let b = '';
  if (fw) b += `<path d="${outer}" fill="${(FRAME[P.frame[0]] || (() => pick(P.frame[0])))(c)}"/>`;
  b += `<g clip-path="url(#${k}c)">${(MAT[P.material] || MAT.flat)(c)}${P.press ? full(c, DK, 'fill-opacity=".16"') : ''}${P.sunk ? line(body, DK, 12, `${blur(c, 4)} stroke-opacity="${P.sunk}" transform="translate(0 3)"`) : ''}${P.fill || ''}</g>`;
  b += (EDGE[P.edge] || EDGE.none)(c);
  if (!P.off || P.offDeco) b += [].concat(P.deco || []).map(d => DECO[d]?.(c) || '').join('');
  s += strokeLip + (dy ? `<g transform="translate(0 ${n(dy)})">${b}</g>` : b);
  return `<defs>${c.defs.join('')}</defs>${s}`;
}

// ── 무늬 ── 카드 그림 칸과 화면 바탕에 까는 그림 (w×h를 채움)
const PAT = {
  none: () => '',
  arcs: (w, h, c, k) => `<g fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="${n(7 * k)}"><circle cx="${n(w * .9)}" cy="${n(h * 1.06)}" r="${n(74 * k)}"/><circle cx="${n(w)}" cy="${n(h * 1.1)}" r="${n(108 * k)}"/></g>`,
  rays: (w, h, c, k, R) => { let d = ''; const m = 18; for (let i = 0; i < m; i++) { const a = TAU * i / m, b = a + TAU / m * .5, q = w + h; d += `M${w / 2},${n(h * .52)}L${n(w / 2 + Math.cos(a) * q)},${n(h * .52 + Math.sin(a) * q)}L${n(w / 2 + Math.cos(b) * q)},${n(h * .52 + Math.sin(b) * q)}Z`; } return `<path d="${d}" fill="#fff" fill-opacity=".17"/>`; },
  dots: (w, h, c, k) => { let d = ''; const g = 9 * k; for (let y = 0, j = 0; y < h + g; y += g * .87, j++) for (let x = (j % 2) * g / 2; x < w + g; x += g) { const r = g * .6 * (y / h * .9 - .12); if (r > .6) d += `M${n(x - r)},${n(y)}a${n(r)},${n(r)} 0 1 0 ${n(r * 2)},0a${n(r)},${n(r)} 0 1 0 ${n(-r * 2)},0`; } return `<path d="${d}" fill="${mix(c, '#1a1030', .22)}"/>`; },
  checker: (w, h, c, k) => { let d = ''; const g = 16 * k; for (let y = 0, j = 0; y < h; y += g, j++) for (let x = (j % 2) * g; x < w; x += g * 2) d += `M${n(x)},${n(y)}h${g}v${g}h${-g}z`; return `<path d="${d}" fill="#fff" fill-opacity=".14"/>`; },
  gingham: (w, h, c, k) => { let s = ''; const g = 22 * k; for (let x = 0; x < w; x += g * 2) s += rect(x, 0, g, h, '#fff', 'fill-opacity=".26"'); for (let y = 0; y < h; y += g * 2) s += rect(0, y, w, g, '#fff', 'fill-opacity=".26"'); return s; },
  grid: (w, h, c, k) => { let d = ''; const g = 20 * k; for (let x = g / 2; x < w; x += g) d += `M${n(x)},0V${h}`; for (let y = g / 2; y < h; y += g) d += `M0,${n(y)}H${w}`; return line(d, '#fff', 1, 'stroke-opacity=".16"') + line(`M${w * .5},${h * .08}V${h * .92}M${w * .08},${h * .5}H${w * .92}`, '#fff', 1.4, 'stroke-opacity=".3" stroke-dasharray="4 6"') + circ(w / 2, h / 2, Math.min(w, h) * .34, 'none', 'stroke="#fff" stroke-opacity=".3" stroke-width="1.4"'); },
  bubbles: (w, h, c, k, R) => [...Array(Math.round(9 * Math.max(1, w / 300)))].map(() => { const r = (5 + R() * 17) * k, x = R() * w, y = R() * h; return circ(x, y, r, '#fff', 'fill-opacity=".18"') + circ(x - r * .35, y - r * .35, r * .24, '#fff', 'fill-opacity=".5"'); }).join(''),
  planks: (w, h, c, k, R) => { let s = ''; const g = 30 * k; for (let x = 0; x < w; x += g) { s += rect(x, 0, g, h, R() < .5 ? '#fff' : '#2a1408', `fill-opacity="${n(.03 + R() * .08)}"`) + rect(x, 0, 2 * k, h, '#2a1408', 'fill-opacity=".45"'); for (let j = 0; j < 3; j++) { const X = x + g * (.2 + R() * .65); s += line(`M${n(X)},0C${n(X + 5 * k)},${n(h * .3)} ${n(X - 5 * k)},${n(h * .6)} ${n(X + 2)},${h}`, '#2a1408', 1.1 * k, 'stroke-opacity=".22"'); } } return s; },
  bricks: (w, h, c, k, R) => { let s = ''; const bh = 30 * k; for (let y = 0, j = 0; y < h; y += bh, j++) { let x = -R() * 50 * k; while (x < w) { const bw = (44 + R() * 34) * k; s += `<path d="${SHAPE.stone({ w: bw - 4 * k, h: bh - 4 * k, r: 5 * k, i: 0, R, P: {} })}" transform="translate(${n(x)} ${n(y)})" fill="${R() < .5 ? lite(c, .05 + R() * .1) : mix(c, '#0b0d14', R() * .22)}"/>`; x += bw; } } return rect(0, 0, w, h, mix(c, '#0b0d14', .5)) + s; },
  hills: (w, h, c, k, R) => [.52, .68, .84].map((q, j) => { const P = [[-20, h * q + R() * 20]]; for (let x = 0; x <= w + 40; x += w / 6) P.push([x, h * (q - R() * .2 + .04)]); P.push([w + 30, h + 30], [-30, h + 30]); return `<path d="${smooth(P)}" fill="${mix('#ffffff', '#2b3038', .22 + j * .2)}" fill-opacity="${n(.2 + j * .1)}"/>`; }).join(''),
  plates: (w, h, c, k) => { let s = ''; const g = 74 * k; for (let y = 0, j = 0; y < h; y += g, j++) for (let x = -(j % 2) * g * .7; x < w; x += g * 1.4) { s += rect(x, y, g * 1.4, g, 'none', `stroke="#000" stroke-opacity=".32" stroke-width="${n(2.4 * k)}"`) + rect(x + 2.4 * k, y + 2.4 * k, g * 1.4 - 4.8 * k, 1.4 * k, '#fff', 'fill-opacity=".14"'); for (const [a, b] of [[9, 9], [g * 1.4 / k - 9, 9]]) s += circ(x + a * k, y + b * k, 2.2 * k, '#000', 'fill-opacity=".4"'); } return s; },
  damask: (w, h, c, k) => { let s = ''; const g = 54 * k; for (let y = 0, j = 0; y < h + g; y += g * .72, j++) for (let x = (j % 2) * g / 2; x < w + g; x += g) s += `<g transform="translate(${n(x)} ${n(y)}) scale(${n(k)})" fill="#ffe08a" fill-opacity=".1"><path d="M0,-20C9,-10 9,-4 0,4C-9,-4 -9,-10 0,-20ZM0,4C12,2 18,8 14,16C8,14 3,12 0,4ZM0,4C-12,2 -18,8 -14,16C-8,14 -3,12 0,4ZM0,8L3,18L0,24L-3,18Z"/></g>`; return s; },
  blobs: (w, h, c, k) => circ(w * .86, h * .2, Math.min(w, h) * .42, '#fff', 'fill-opacity=".14"') + circ(w * .1, h * .92, Math.min(w, h) * .5, '#fff', 'fill-opacity=".1"'),
};
export const pattern = (name, w, h, col, k = 1, seed = 4) => (PAT[name] || PAT.none)(w, h, col, k, rng(seed));

// ── 부품 목록 ── 크기는 시안 기준(1560×720), 1.5배로 뽑으면 2340×1080 화면용
export const SCALE = 1.5;
const RIB = { // 리본: 테마의 ribbon 값
  curved: (T, w, h, col) => { const e = T.ribbonLine || mix(col, T.colors.deep, .55), m = w / 2, t = Math.round(w * .11), b = h * .12, H = h - b * 2, dk = mix(col, T.colors.deep, .22), id = 'rb' + ++uid; const tail = s => { const a = s < 0 ? t + 9 : w - t - 9, o = s < 0 ? 0 : w, y = b + 7, q = s < 0 ? 9 : w - 9; return `<path d="M${a},${n(y)}L${o - s * 2},${n(y + 3)}Q${q},${n(y + H * .52)} ${o},${n(y + H)}L${a},${n(y + H - 2)}Z" fill="${dk}" stroke="${e}" stroke-width="2.4" stroke-linejoin="round"/><path d="M${s < 0 ? t : w - t},${n(H + b)}l${-s * 9},0l0,-7z" fill="${e}"/>`; }; return `<defs><linearGradient id="${id}" x2="0" y2="1"><stop offset="0" stop-color="${lite(col, .22)}"/><stop offset=".6" stop-color="${col}"/><stop offset="1" stop-color="${mix(col, T.colors.deep, .1)}"/></linearGradient></defs>${tail(-1)}${tail(1)}<path d="M${t},${n(b)}Q${m},${n(-b)} ${w - t},${n(b)}V${n(H + b)}Q${m},${n(H - b)} ${t},${n(H + b)}Z" fill="url(#${id})" stroke="${e}" stroke-width="2.4" stroke-linejoin="round"/>${line(`M${t + 4},${n(b + 4)}Q${m},${n(-b + 4)} ${w - t - 4},${n(b + 4)}`, T.ribbonTrim || '#ffffff', T.ribbonTrim ? 2.4 : 1.8, 'stroke-opacity=".75"')}${T.ribbonTrim ? line(`M${t + 4},${n(H + b - 4)}Q${m},${n(H - b - 4)} ${w - t - 4},${n(H + b - 4)}`, T.ribbonTrim, 2.4, 'stroke-opacity=".75"') : ''}`; },
  // 곧은 띠: 테마 재질 그대로. ov = 꼬리가 본띠 뒤로 겹치는 길이 (비치는 재질은 0)
  strap: (T, w, h, col) => { const t = Math.round(w * .12), H = h * .74, dk = mix(col, T.colors.deep, .28), e = T.ribbonLine || mix(col, T.colors.deep, .6), y = h - H, V = Math.round(H * .3), ov = T.glassCard ? 0 : 14, st = T.ribbonEdge === false ? 'none' : e; return [-1, 1].map(s => { const a = s < 0 ? 0 : w, x = d => a - s * d; return `<path d="M${x(0)},${n(y)}H${x(t + ov)}V${h}H${x(0)}L${x(V * .7)},${n(y + H / 2)}Z" fill="${dk}" stroke="${st}" stroke-width="2.4" stroke-linejoin="round"/>${ov ? `<path d="M${x(t)},${n(H)}H${x(t + ov)}V${h}Z" fill="${e}"/>` : ''}`; }).join('') + `<g transform="translate(${t} 0)">${plate(T, 'ribbon', w - t * 2, H, { color: col, lip: 0, shadow: 'none', r: T.ribbonR ?? 6, L: 40, Q: 40, deco: T.ribbonDeco || [] })}</g>`; },
  brush: (T, w, h, col) => plate(T, 'ribbon', w, h * .86, { color: col, shape: 'brush', material: 'ink', edge: 'none', lip: 0, shadow: 'none', L: w * .3, Q: w * .4, deco: ['splat'] }),
  bang: (T, w, h, col) => { const R = rng(w), P = [], m = 22; for (let k = 0; k < m; k++) { const a = TAU * k / m - .1, q = k % 2 ? .74 + R() * .06 : .92 + R() * .08; P.push([w / 2 + Math.cos(a) * w / 2 * q, h / 2 + Math.sin(a) * h / 2 * q]); } return `<path d="${poly(P)}" transform="translate(5 5)" fill="${T.colors.line}"/>` + plate(T, 'ribbon', w, h, { path: poly(P), color: col, lip: 0, shadow: 'none', edge: 'none', small: true, L: w / 2, Q: w * .5 }) + line(poly(P), T.colors.line, 4, 'stroke-linejoin="round"'); },
};
function bubblePath(T, w, h, tail) { // 꼬리까지 한 선. 각진 테마는 꼬리도 각지게
  const s = T.roles?.bubble?.shape || T.base.shape, ang = /cut|quad|slant|pixel|stone|notch/.test(s), t = tail, r = Math.min(ang ? 14 : 28, h * .3), x = w + (h > 80 ? 30 : 20), f = h > 80 ? 1 : .55;
  if (s === 'pixel') { const p = 4, q = [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2]].map(([a, b]) => [a * p, b * p]); const Y = Math.round(t / p) * p; return `M8,0H${w - 8}V4H${w - 4}V8H${w}V${Y - 12}H${w + 16}V${Y - 8}H${w + 12}V${Y - 4}H${w + 8}V${Y}H${w + 4}V${Y + 4}H${w}V${h - 8}H${w - 4}V${h - 4}H${w - 8}V${h}H8V${h - 4}H4V${h - 8}H0V8H4V4H8Z`; }
  const tl = ang ? `V${n(t - 14 * f)}L${x},${n(t - 4 * f)}L${w},${n(t + 14 * f)}` : `V${n(t - 12 * f)}Q${n(w + (x - w) * .5)},${n(t - 4 * f)} ${x},${n(t - 12 * f)}Q${n(w + (x - w) * .5)},${n(t + 14 * f)} ${w},${n(t + 16 * f)}`;
  const co = (a, b, c2, d) => (ang ? `L${n(c2)},${n(d)}` : `Q${n(a)},${n(b)} ${n(c2)},${n(d)}`);
  return `M${r},0H${w - r}${co(w, 0, w, r)}${tl}V${h - r}${co(w, h, w - r, h)}H${r}${co(0, h, 0, h - r)}V${r}${co(0, 0, r, 0)}Z`;
}

// 기호: 흰색 한 가지 (엔진에서 색을 곱함). 테마가 선 끝 모양과 굵기를 정함
const SYM = {
  back: 'M29,11L16,24L29,37', menu: 'M10,13H38M10,24H38M10,35H38', close: 'M13,13L35,35M35,13L13,35', plus: 'M24,10V38M10,24H38', minus: 'M10,24H38', check: 'M10,25L20,35L38,13', pause: 'M16,12V36M32,12V36', play: 'M16,11L36,24L16,37Z', auto: 'M11,13L22,24L11,35M27,13L38,24L27,35',
  up: 'M11,29L24,15L37,29', swap: 'M9,22A15.5 15.5 0 0 1 36,13M39,26A15.5 15.5 0 0 1 12,35M37,5V14H28M11,43V34H20', lock: 'M12,22H36V39H12ZM17,22V16A7,7 0 0 1 31,16V22', search: 'M30,30L40,40M8,20A12,12 0 1 0 32,20A12,12 0 1 0 8,20', attack: 'M39,9L18,30M10,23L25,38M16,32L9,39', guard: 'M24,8L38,13V24C38,33 32,38 24,41C16,38 10,33 10,24V13Z', jump: 'M24,40V14M13,24L24,12L35,24M12,42H36',
};
export const SYMBOLS = Object.keys(SYM);
export function symbol(T, k, size = 80, color = '#ffffff') { const s = T.sym || {}, w = (s.w ?? 7) * (k === 'swap' || k === 'lock' || k === 'guard' || k === 'search' || k === 'attack' ? .82 : 1); return `<g transform="scale(${n(size / 48)})">${line(SYM[k], color, w, `stroke-linecap="${s.cap || 'round'}" stroke-linejoin="${s.join || 'round'}" ${k === 'play' ? `style="fill:${color}"` : ''}`)}</g>`; }

const PADS = { btn: [16, 12, 16, 24], panel: [24, 20, 24, 32], chip: [12, 12, 12, 16], tiny: [4, 4, 4, 4], card: [16, 12, 16, 24] };
export function buildParts(T) {
  const out = [], C = T.colors, band = T.tile ? 24 : 8;
  // slice = 본체 기준 [왼, 위, 오른, 아래] 고정 구역. xy = 세로로도 늘림
  const add = (dir, name, w, h, pad, draw, slice = null, xy = false) => out.push({ dir, name, w, h, pad, draw, slice, xy });
  const states = (name, w, h, role, o, slice, xy, dir = 'buttons', pad = PADS.btn) => { const S = slice ? { L: slice[0], Q: slice[2], vL: slice[1], xy } : {}; add(dir, name, w, h, pad, () => plate(T, role, w, h, { ...S, ...o }), slice, xy); add(dir, name + '_pressed', w, h, pad, () => plate(T, role, w, h, { ...S, ...o, press: true }), slice, xy); };
  const lip = T.base.lip ?? 5;

  for (const [z, h, L] of [['l', 120, 100], ['m', 96, 84], ['s', 76, 56]]) {
    const w = L * 2 + band, sl = [L, h / 2 - 8, L, h / 2 - 4], o = { r: T.base.r * (z === 'l' ? 1.15 : z === 'm' ? 1 : .86) };
    for (const c of ['primary', 'accent', 'neutral']) states(`btn_${z}_${c}`, w, h, c === 'neutral' ? 'button.neutral' : z === 's' ? 'button.s' : 'button', { ...o, color: c, ...(z === 's' ? { deco: [] } : {}) }, sl);
    add('buttons', `btn_${z}_disabled`, w, h, PADS.btn, () => plate(T, 'button', w, h, { ...o, L, Q: L, vL: sl[1], off: true }), sl);
  }
  const fs = 32 * 2 + band, fr = [32, 32, 32, 36];
  for (const c of ['primary', 'accent', 'neutral', 'danger', 'good']) states(`btn_free_${c}`, fs, fs + 4, 'free', { color: c, r: Math.min(20, T.base.r) }, fr, true);
  add('buttons', 'btn_free_disabled', fs, fs + 4, PADS.btn, () => plate(T, 'free', fs, fs + 4, { r: Math.min(20, T.base.r), L: 32, Q: 32, vL: 32, xy: true, off: true }), fr, true);
  const tw = 52 * 2 + band; for (const [k, c] of [['on', 'primary'], ['off', 'neutral']]) add('buttons', `tab_${k}`, tw, 60, PADS.btn, () => plate(T, `tab.${k}`, tw, 60, { L: 52, Q: 52, vL: 24, color: c, r: T.base.r }), [52, 24, 52, 28]);
  const round = (name, s, c) => states(name, s, s + lip, 'round', { circle: true, color: c, r: s / 2 }, null);
  round('btn_back', 68, 'primary'); round('btn_close', 60, 'danger'); round('round_primary', 128, 'primary'); round('round_accent', 200, 'accent');
  add('buttons', 'round_disabled', 128, 128 + lip, PADS.btn, () => plate(T, 'round', 128, 128 + lip, { circle: true, off: true, r: 64 }));
  add('buttons', 'btn_plus', 36, 36, PADS.chip, () => plate(T, 'round', 36, 36, { circle: true, color: 'good', lip: 0, r: 18, small: true, deco: [], sh: [2, 2, .3], frame: T.base.frame ? [T.base.frame[0], 3] : null, lw: T.px || Math.min(2.4, T.base.lw ?? 2.4) }) + `<g transform="translate(7 7)">${symbol(T, 'plus', 22)}</g>`);

  // 카드: 테두리 판 + 색 그림 칸 + 아래 이름 자리(48)
  for (const [z, h] of [['short', 152], ['tall', 288]]) for (const c of ['sky', 'coral', 'good', 'gold']) for (const press of [false, true]) add('cards', `card_${z}_${c}${press ? '_pressed' : ''}`, 144, h, PADS.card, () => {
    const m = T.cardGap ?? 9, w2 = 144 - m * 2, h2 = h - lip - m - 48, col = T.cardDark ? mix(C[c], C.deep, T.cardDark) : C[c], id = 'cw' + ++uid, sh = T.cardShape || T.base.shape, r = Math.max(4, T.base.r * .7), d = SHAPE[sh]({ w: w2, h: h2, r, i: 0, R: rng(h + 3), P: { ...T.base } });
    const win = `<defs><clipPath id="${id}"><path d="${d}"/></clipPath><linearGradient id="${id}g" x2="0" y2="1"><stop offset="0" stop-color="${lite(col, T.cardLite ?? .5)}"/><stop offset="1" stop-color="${col}"/></linearGradient></defs><g transform="translate(${m} ${m + (press ? Math.max(0, lip - 1.5) : 0)})"><g clip-path="url(#${id})">${rect(0, 0, w2, h2, `url(#${id}g)`, T.glassCard ? 'fill-opacity=".45"' : '')}<g opacity="${T.patternA ?? 1}">${pattern(T.pattern, w2, h2, col, T.patternK ?? 1, h)}</g>${press ? rect(0, 0, w2, h2, C.deep, 'fill-opacity=".14"') : ''}</g>${T.cardLine ? line(T.px ? SHAPE[sh]({ w: w2, h: h2, r, i: T.px / 2, P: {} }) : d, T.cardLine === true ? C.line : T.cardLine, T.cardLw ?? 2.4, 'stroke-linejoin="round"') : ''}</g>`;
    return plate(T, 'card', 144, h, { color: 'neutral', L: 68, Q: 68, press, vL: h / 2 }) + win;
  });

  // 패널
  const S = 56, pw = S * 2 + band, ps = [S, S, S, S];
  add('panels', 'panel', pw, pw, PADS.panel, () => plate(T, 'panel', pw, pw, { color: 'paper', L: S, Q: S, vL: S, xy: true }), ps, true);
  add('panels', 'panel_dark', pw, pw, PADS.panel, () => plate(T, 'panel_dark', pw, pw, { color: 'night', L: S, Q: S, vL: S, xy: true }), ps, true);
  const hL = 96, hh = 72, hw = hL * 2 + band; // 머리띠 패널: 위 72가 제목 자리
  add('panels', 'panel_head', hw, hh + S + band + 4, [24, 28, 24, 32], () => {
    const h = hh + S + band + 4, sign = T.head === 'sign', x = sign ? -8 : 0, base = plate(T, 'panel', hw, h, { color: 'paper', L: hL, Q: hL, vL: hh + 4, xy: true, deco: T.headDeco || [] });
    if (sign) return base + `<g transform="translate(-10 -10)">${plate(T, 'head', hw + 20, 66, { color: 'primary', L: hL, Q: hL, vL: 27 })}</g>`; // 간판을 걸쳐 놓음
    const P = { ...BASE, ...T.base, ...(T.roles?.panel || {}) }, fi = P.frame ? P.frame[1] : P.edge === 'outline' || P.edge === 'bevel' ? P.lw : 0, H = h - P.lip, id = 'hd' + ++uid, c = { P, w: hw, H, seed: P.seed ?? hash('panel' + hw + 'x' + h) % 900 + (T.seed || 0) };
    return base + `<defs><clipPath id="${id}"><path d="${pathOf(c, fi)}"/></clipPath></defs><g clip-path="url(#${id})">${plate(T, 'head', hw + 12, 62, { color: 'primary', L: hL, Q: hL, vL: 25, shape: 'round', force: { r: .1 }, lip: 0, edge: 'none', frame: null, shadow: 'none' })}${rect(0, 60, hw, 3, T.headLine || mix(C.primary, C.deep, .45))}</g>` + (P.frame ? line(pathOf(c, fi), '#4a2a08', 1.5, 'stroke-opacity=".7"') : '');
  }, [hL, hh + 4, hL, S], true);
  const cw = 28 * 2 + band; add('panels', 'chip_currency', cw, 44, PADS.chip, () => plate(T, 'chip', cw, 44, { color: 'neutral', L: 28, Q: 28, vL: 16, r: 22, lip: 0, small: true, sh: [3, 3, .25] }), [28, 20, 28, 20]);
  const nw = 40 * 2 + band; add('panels', 'title_plate', nw, 56, PADS.chip, () => plate(T, 'title', nw, 56, { color: 'neutral', L: 40, Q: 40, vL: 22, r: 28, lip: 0, small: true, sh: [3, 4, .28] }), [40, 26, 40, 26]);
  const gw = 24 * 2 + band; for (const c of ['primary', 'accent', 'good', 'gold', 'sky', 'danger']) add('panels', `tag_${c}`, gw, 40, PADS.chip, () => plate(T, 'tag', gw, 40, { color: c, L: 24, Q: 24, vL: 14, r: 20, lip: 0, small: true, sh: [2, 2, .25] }), [24, 18, 24, 18]);
  add('panels', 'dot', 40, 32, PADS.chip, () => plate(T, 'dot', 40, 32, { color: 'danger', L: 16, Q: 16, vL: 10, r: 16, lip: 0, small: true, deco: [], sh: [2, 2, .3] }), [16, 14, 16, 14]);
  const slot = 36 * 2 + band, ss = [36, 36, 36, 36]; for (const [k, c] of [['empty', null], ['common', 'sky'], ['rare', 'good'], ['epic', 'violet'], ['legend', 'gold']]) add('panels', `slot_${k}`, slot, slot, PADS.chip, () => plate(T, 'slot', slot, slot, { color: c ? mix(C.slot || C.neutral, C[c], .55) : 'slot', L: 36, Q: 36, vL: 36, xy: true, r: Math.min(20, T.base.r * .75), lip: 0, small: true, ...(c && !T.slotKeepLine ? { line: C[c] } : {}), sh: [2, 3, .22] }), ss, true);
  add('panels', 'slot_select', slot, slot, PADS.chip, () => { const c = { P: { ...BASE, ...T.base, r: Math.min(20, T.base.r * .75), ...(T.roles?.slot || {}) }, w: slot, H: slot, seed: 7 }; return line(pathOf(c, 2), C.line, T.px ? 12 : 8, 'stroke-linejoin="round"') + line(pathOf(c, 2), C.select || '#ffffff', T.px || 4.5, 'stroke-linejoin="round"'); }, ss, true);
  for (const [z, w, h, t, sl] of [['', 72 + band, 104, 52, [36, 28, 36, 68]], ['_small', 48 + band, 52, 24, [24, 24, 24, 24]]]) for (const side of ['right', 'left']) { const R = side === 'right', pad = [R ? 12 : 48, 12, R ? 48 : 12, 28]; add('panels', `bubble${z}_${side}`, w, h, pad, () => { const g = plate(T, 'bubble', w, h, { path: bubblePath(T, w, h, t), color: 'paper', xy: !z, vL: 28, lip: 0, small: true, deco: [], frame: null, edge: /gilt|stitch|bevel/.test(T.roles?.panel?.edge || T.base.edge) ? 'outline' : T.roles?.bubble?.edge || T.base.edge, L: w / 2, Q: w / 2 }); return R ? g : `<g transform="translate(${w} 0) scale(-1 1)">${g}</g>`; }, sl, !z); }

  // 게이지: track 위에 fill을 같은 자리에 겹치고 길이만 바꿈
  for (const [z, h, L] of [['m', 28, 20], ['s', 20, 16]]) { const w = L * 2 + band, sl = [L, h / 2 - 2, L, h / 2 - 2], q = T.bar || {}, i = q.gap ?? 4; add('bars', `bar_${z}_track`, w, h, PADS.tiny, () => plate(T, 'track', w, h, { color: 'track', lip: 0, small: true, shadow: 'none', deco: [], r: h / 2, L, Q: L }), sl);
    for (const c of ['primary', 'accent', 'danger', 'good', 'gold', 'sky']) add('bars', `bar_${z}_fill_${c}`, w, h, PADS.tiny, () => `<g transform="translate(${i} ${i})">${plate(T, 'fill', w - i * 2, h - i * 2, { color: c, lip: 0, small: true, shadow: 'none', deco: [], edge: 'none', frame: null, r: (h - i * 2) / 2, L: L - i, Q: L - i })}</g>`, sl); }

  for (const c of ['primary', 'accent', 'gold']) for (const [z, w, h] of [['l', 264, 80], ['s', 164, 60]]) add('ribbons', `ribbon_${z}_${c}`, w, h, PADS.chip, () => RIB[T.ribbon || 'curved'](T, w, h, C[c]));

  // 조작·설정
  add('hud', 'joystick_base', 220, 220, PADS.tiny, () => plate(T, 'joybase', 220, 220, { circle: true, color: 'night', r: 110, lip: 0, shadow: 'none', small: true, deco: [], L: 100, Q: 100 }) + [0, 90, 180, 270].map(a => `<g transform="rotate(${a} 110 110)">${line('M99,30L110,20L121,30', '#ffffff', 7, `stroke-linecap="${T.sym?.cap || 'round'}" stroke-linejoin="${T.sym?.join || 'round'}" stroke-opacity=".85"`)}</g>`).join(''));
  states('joystick_knob', 100, 100 + lip, 'round.knob', { circle: true, color: 'neutral', r: 50 }, null, false, 'hud');
  for (const [k, c] of [['on', 'good'], ['off', 'track']]) add('hud', `toggle_${k}`, 92, 48, PADS.chip, () => plate(T, 'track', 92, 48, { color: c, lip: 0, small: true, shadow: 'none', deco: [], r: 24, L: 40, Q: 40 }) + `<g transform="translate(${k === 'on' ? 48 : 4} 4)">${plate(T, 'round.knob', 40, 40, { circle: true, color: 'neutral', lip: 0, r: 20, small: true, deco: [], sh: [2, 2, .3], frame: T.base.frame ? [T.base.frame[0], 4] : null, lw: T.px || Math.min(2.4, T.base.lw ?? 2.4) })}</g>`);
  for (const k of ['on', 'off']) add('hud', `check_${k}`, 48, 48, PADS.chip, () => plate(T, 'slot', 48, 48, { color: k === 'on' ? 'good' : 'slot', lip: 0, small: true, deco: [], r: Math.min(14, T.base.r * .6), L: 20, Q: 20, vL: 20, sh: [2, 2, .2] }) + (k === 'on' ? `<g transform="translate(6 5)">${symbol(T, 'check', 36)}</g>` : ''));
  for (const k of SYMBOLS) add('symbols', `sym_${k}`, 80, 80, PADS.tiny, () => symbol(T, k, 80));
  return out;
}

// 화면 바탕 1560×720
export function background(T, w = 1560, h = 720) {
  const b = T.bg, id = 'bg' + ++uid, lay = b.layers || [[b.pattern || T.pattern, b.k ?? 4, 1]];
  return `<defs><linearGradient id="${id}" x2="${b.tilt ?? .25}" y2="1"><stop offset="0" stop-color="${b.from}"/><stop offset="1" stop-color="${b.to}"/></linearGradient><radialGradient id="${id}r" cx=".36" cy=".34" r=".75"><stop offset="0" stop-color="${b.glow || '#ffffff'}" stop-opacity="${b.glowK ?? .5}"/><stop offset="1" stop-color="${b.glow || '#ffffff'}" stop-opacity="0"/></radialGradient><radialGradient id="${id}v" cx=".5" cy=".45" r=".8"><stop offset=".55" stop-color="${T.colors.deep}" stop-opacity="0"/><stop offset="1" stop-color="${T.colors.deep}" stop-opacity="${b.vignette ?? .25}"/></radialGradient></defs>${rect(0, 0, w, h, `url(#${id})`)}`
    + lay.map(([p, k, a = 1], i) => `<g opacity="${a}">${pattern(p, w, h, b.from, k, 7 + i)}</g>`).join('') + rect(0, 0, w, h, `url(#${id}r)`) + rect(0, 0, w, h, `url(#${id}v)`);
}

// ── 굽기 ── 부품 → 캔버스. px가 있는 테마는 1/px 크기로 줄여 그린 뒤 그대로 키워 진짜 도트로 만든다
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('SVG를 그리지 못함')); i.src = src; });
export async function rasterize(T, inner, w, h, scale = SCALE) {
  const px = T.px || 0, W = Math.round(w * scale), H = Math.round(h * scale), svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${px ? w / px : W}" height="${px ? h / px : H}"${px ? ' shape-rendering="crispEdges"' : ''}>${inner}</svg>`;
  const img = await load(URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); URL.revokeObjectURL(img.src);
  if (!px) { g.drawImage(img, 0, 0, W, H); return c; }
  const s = document.createElement('canvas'); s.width = Math.ceil(w / px); s.height = Math.ceil(h / px); const q = s.getContext('2d', { willReadFrequently: true }); q.drawImage(img, 0, 0, s.width, s.height);
  const d = q.getImageData(0, 0, s.width, s.height); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 200 ? 255 : d.data[i] > 40 && d.data[i] < 110 ? (T.pxShadow ?? 0) : d.data[i] >= 110 ? 255 : 0; q.putImageData(d, 0, 0);
  g.imageSmoothingEnabled = false; g.drawImage(s, 0, 0, W, H); return c;
}
export async function renderPart(T, p, scale = SCALE) { const [l, t, r, b] = p.pad; return rasterize(T, `<g transform="translate(${l} ${t})">${p.draw()}</g>`, p.w + l + r, p.h + t + b, scale); }

// ui_slices.json 한 줄
export function sliceInfo(T, p) {
  const k = v => Math.round(v * SCALE), [l, t, r, b] = p.pad, W = k(p.w + l + r), H = k(p.h + t + b), o = { file: `${p.dir}/${p.name}.png`, size: [W, H], body: [k(p.w), k(p.h)], shadow: p.pad.map(k) };
  if (!p.slice) return o;
  const s = p.slice.map((v, i) => k(v + p.pad[i])), min = [p.slice[0] + p.slice[2], p.xy ? p.slice[1] + p.slice[3] : p.h].map(k);
  return { ...o, slice: s, unreal_margin: [s[0] / W, s[1] / H, s[2] / W, s[3] / H].map(v => +v.toFixed(5)), resize: p.xy ? 'both' : 'width', mode: T.tile ? 'tile' : 'stretch', min_body: min };
}
