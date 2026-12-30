// 도형별 '획' 생성기: 균일한 패턴/노이즈를 덮는 대신, 각 도형 안을 실제 획으로 채운다.
//   stitch   = 자수: 벽돌처럼 엇갈린 짧은 땀이 완만하게 휜 줄을 따라 놓임 + 줄마다 실 색 미세 차이 + 광택선
//   scribble = 크레용: 왕복하며 칠한 지그재그 획 2겹(각도 다름) → 겹친 곳은 진하고, 틈으로 종이가 보임
//   tone     = 망점: 만화 스크린톤(mono) / 팝아트 벤데이 점(그림자에만, 아래로 갈수록 큰 점)
//   paint    = 유화: 형태를 따라 도는 두꺼운 붓 자국을 어두운 색 → 밝은 색 순으로 쌓음
//   glass    = 스테인드글라스: 보로노이 유리 조각 + 납선
//   lowpoly  = 삼각형 면 분할 + 면마다 빛 각도에 따른 명암
//   carve    = 목판: 그림자 쪽 가장자리에서 빛 쪽으로 가늘어지는 칼자국
//   gel      = 글로시: 도형마다 세로 그라데이션 + 윗면 광택
//   wash     = 물칠: 불투명 종이 위에 옅은 물감 층, 가장자리에 안료가 고이고 그림자 쪽은 한 겹 더
// 원래 도형은 채움을 투명(또는 옅게)하게 하고 외곽선은 그대로 위에 남긴다. 결과는 SVG 요소라 내보내기(SVG/Godot)에도 그대로 실림.
import { hexToHsl, hslToHex, hexToRgb, deepen } from './stylelab.js';
import { NS, SHAPES, rng, rgbToHex, clamp, outline, bbox, inside, jitterGrid, voronoi, toPath } from './geom.js';

const tone = (hex, dl, ds = 0) => { const [h, s, l] = hexToHsl(hex); return hslToHex(h, s + ds, l + dl); };
const n = v => +v.toFixed(1);

export function clearFill(host) {
  host.querySelectorAll('[data-sl-fill]').forEach(g => g.remove());
  host.querySelectorAll('[data-sl-hid]').forEach(el => { el.style.fillOpacity = ''; el.style.fill = ''; el.style.filter = ''; el.removeAttribute('data-sl-hid'); });
  host.querySelector('defs[data-sl-clips]')?.remove();
}

// paper: 스타일의 종이색 (물칠·망점의 바탕)
export function applyFill(host, mode, opts = {}, paper = '#ffffff') {
  clearFill(host);
  if (!mode) return;
  const pid = host.dataset.slid ||= 'h' + Math.random().toString(36).slice(2, 8);
  const defs = document.createElementNS(NS, 'defs');
  defs.setAttribute('data-sl-clips', '');
  host.insertBefore(defs, host.firstChild);

  const els = [...host.querySelectorAll(`.art :is(${SHAPES})`)].filter(el => {
    if (el.closest('defs, clipPath') || el.classList.contains('ln') || el.getAttribute('fill') === 'none') return false;
    // 눈동자·코(선 색 채움)와 흰 하이라이트는 항상 단색 — 획으로 채우면 눈이 흐려져 표정이 죽음
    if (el.classList.contains('f-line') || el.closest('[data-bone="eyes"]')) return false;
    const cs = getComputedStyle(el);
    if (/^rgb\(255, 255, 255\)/.test(cs.fill)) return false;
    return cs.fill !== 'none' && !cs.fill.startsWith('url') && +cs.fillOpacity > 0.05;
  });

  els.forEach((el, i) => {
    const parent = el.parentNode;
    if (GEN[mode]) { generate(el, i, mode, { paper, ...opts }, pid, defs); return; }
    const r = el.getBoundingClientRect();
    const inv = parent.getScreenCTM().inverse();
    const pts = [[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(inv));
    const x1 = Math.min(...pts.map(p => p.x)), x2 = Math.max(...pts.map(p => p.x));
    const y1 = Math.min(...pts.map(p => p.y)), y2 = Math.max(...pts.map(p => p.y));
    const w = x2 - x1, h = y2 - y1;
    if (Math.min(w, h) < (opts.minSize ?? 15)) return; // 눈동자 같은 작은 조각은 단색(매듭수/크레용 점)으로 남김
    const cs = getComputedStyle(el);
    const base = rgbToHex(cs.fill);
    if (!base) return;

    // 원래 도형 모양 그대로의 클립
    const cp = document.createElementNS(NS, 'clipPath');
    cp.id = `${pid}-c${i}`;
    const shape = el.cloneNode(true);
    ['class', 'style', 'data-bone', 'data-delay', 'filter', 'opacity'].forEach(a => shape.removeAttribute(a));
    cp.appendChild(shape);
    defs.appendChild(cp);

    const g = document.createElementNS(NS, 'g');
    g.setAttribute('data-sl-fill', mode);
    g.setAttribute('clip-path', `url(#${cp.id})`);
    if (+cs.opacity < 1) g.setAttribute('opacity', cs.opacity);
    const R = rng(i * 131 + 7);
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, L = Math.hypot(w, h) + 8;
    const ang = (opts.angles || [32, -38, 58, -14, 74, -62, 18])[i % 7] + (R() - .5) * 16;
    g.innerHTML = mode === 'stitch' ? stitch(R, base, L, opts) : scribble(R, base, L, w, h, opts);
    g.firstElementChild?.setAttribute('transform', `translate(${n(cx)},${n(cy)}) rotate(${n(ang)})`);
    parent.insertBefore(g, el);
    el.style.fillOpacity = mode === 'stitch' ? 0 : (opts.baseOpacity ?? .3);
    el.setAttribute('data-sl-hid', '');
  });
}

// ── 도형의 실제 윤곽(점열)을 쓰는 생성기들 ──
// GEN[mode](c) → { html, base, fill, clip, over }
//   base/fill = 원래 도형의 채움 불투명도/채움 값, clip=false면 도형 밖으로 삐져나와도 됨, over=true면 원래 도형 위에 얹음
function generate(el, i, mode, opts, pid, defs) {
  const cs = getComputedStyle(el), base = rgbToHex(cs.fill), subs = outline(el);
  if (!base || !subs.length) return;
  const b = bbox(subs), id = `${pid}-c${i}`;
  if (Math.min(b.w, b.h) < (opts.minSize ?? 10)) return;
  const kind = /(^| )s2?-/.test(el.getAttribute('class') || '') ? 'shade' : /(^| )h-/.test(el.getAttribute('class') || '') ? 'light' : 'fill';
  const out = GEN[mode]({ ...b, b, el, subs, base, id, kind, o: opts, R: rng(i * 131 + 7), d: subs.map(s => toPath(s.pts)).join('') });
  if (!out) return;
  if (out.defs) defs.insertAdjacentHTML('beforeend', out.defs);
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('data-sl-fill', mode);
  if (out.clip !== false) {
    defs.insertAdjacentHTML('beforeend', `<clipPath id="${id}"><path d="${subs.map(s => toPath(s.pts)).join('')}" clip-rule="evenodd"/></clipPath>`);
    g.setAttribute('clip-path', `url(#${id})`);
  }
  if (+cs.opacity < 1) g.setAttribute('opacity', cs.opacity);
  g.innerHTML = out.html;
  if (out.html) out.over ? el.after(g) : el.before(g);
  el.style.fillOpacity = out.base ?? 0;
  if (out.fill) el.style.fill = out.fill;
  if (out.filter) el.style.filter = out.filter;
  el.setAttribute('data-sl-hid', '');
}
const lum = hex => { const [r, g, b] = hexToRgb(hex); return (r * .3 + g * .59 + b * .11) / 255; };
const poly = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
const dot = (x, y, r) => `M${n(x - r)},${n(y)}a${n(r)},${n(r)} 0 1 0 ${n(r * 2)},0a${n(r)},${n(r)} 0 1 0 ${n(-r * 2)},0`;
// 빛이 왼쪽 위에서 올 때 도형 안 위치의 밝기: -1(그늘) ~ 1(빛)
const lit = (c, x, y) => clamp(-((x - c.cx) / (c.w / 2) * .55 + (y - c.cy) / (c.h / 2) * .83), -1, 1);

const GEN = {
  // 45° 격자 점. 격자 원점을 좌표 원점에 고정 → 겹친 도형끼리도 점이 어긋나지 않음
  tone(c) {
    const gap = c.o.gap ?? 7, L = lum(c.base), mono = c.o.mono;
    const solid = !mono && c.kind === 'fill'; // 색 모드의 큰 면: 그늘진 가장자리에만 작은 점 (그림자 도형이 없는 그림도 망점이 보이게)
    if (!mono && (c.kind === 'light' || (solid && Math.min(c.w, c.h) < 40))) return null;
    if (mono && L > (c.o.white ?? .86)) return { html: '', fill: c.o.paper, base: 1 };
    if (mono && L < (c.o.black ?? .3)) return { html: '', fill: mono, base: 1 };
    let d = '';
    const s = gap / Math.SQRT2, u1 = Math.floor((c.x1 + c.y1) / s / 2) - 1, u2 = Math.ceil((c.x2 + c.y2) / s / 2) + 1, v1 = Math.floor((c.x1 - c.y2) / s / 2) - 1, v2 = Math.ceil((c.x2 - c.y1) / s / 2) + 1;
    for (let u = u1; u <= u2; u++) for (let v = v1; v <= v2; v++) {
      const x = (u + v) * s, y = (u - v) * s;
      if (x < c.x1 - gap || x > c.x2 + gap || y < c.y1 - gap || y > c.y2 + gap) continue;
      const cover = mono ? (1 - L) * 1.05 : solid ? -.06 - lit(c, x, y) * .3 : .34 - lit(c, x, y) * .3;
      const r = gap * Math.sqrt(Math.max(0, cover) / Math.PI);
      if (r > .45) d += dot(x, y, r);
    }
    // mono: 종이 위 검은 점 / 색: 원래 면 색 위에 그림자색 점 (면 색은 아래 도형이 이미 칠해 둠)
    const ink = mono || (solid ? deepen(c.base, c.o.dot || { hue: -14, saturation: 12, lightness: -20 }) : c.base);
    return { html: (mono ? poly(c.d, c.o.paper) : solid ? poly(c.d, c.base) : '') + poly(d, ink), base: 0 };
  },

  paint(c) {
    const k = clamp(Math.min(c.w, c.h) / 70, .38, 1), W = (c.o.width ?? 9) * k, L = (c.o.len ?? 24) * k;
    const count = Math.min(900, Math.round(c.w * c.h / (W * L) * (c.o.density ?? 3.2)));
    const S = [];
    for (let i = 0; i < count; i++) {
      const x = c.x1 + R2(c, i, 0) * c.w, y = c.y1 + R2(c, i, 1) * c.h;
      const edge = c.kind === 'fill' ? lit(c, x, y) : 0;
      const t = clamp(edge + (c.R() - .5) * .7, -1, 1);
      // 붓 방향: 중심을 감싸 도는 방향 + 흔들림 → 둥근 물체가 둥글게 읽힌다
      const a = Math.atan2((y - c.cy) / c.h, (x - c.cx) / c.w) + Math.PI / 2 + (c.R() - .5) * .7;
      S.push({ x, y, a, t, q: Math.round(t * 3), l: L * (.6 + c.R() * .8), bend: (c.R() - .5) * L * .35, h: Math.round((c.R() - .5) * 2) });
    }
    // 어두운 획부터 깔고 밝은 획을 위에. 단, 완전히 정렬하면 층이 보이므로 순서를 조금 섞음
    S.sort((a, b) => a.t - b.t + (a.x * 7 % 1 - .5) * .5);
    const [h, s, l] = hexToHsl(c.base), amp = c.o.contrast ?? 15;
    let html = poly(c.d, hslToHex(h - 4, s, l - 7)), cur = null, d = '', ridge = '';
    const flush = () => {
      if (!d) return;
      const [q, dh] = cur.split('/').map(Number), dark = q < 0;
      const col = hslToHex(h + dh * 5 + (dark ? -10 : 5), s + (dark ? 6 : 0) + dh * 3, l + q / 3 * (dark ? amp : amp * .75));
      html += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${n(W)}" stroke-linecap="round"/>`
        + `<path d="${ridge}" fill="none" stroke="${tone(col, 9)}" stroke-width="${n(W * .16)}" stroke-linecap="round" stroke-opacity=".4"/>`
        + `<path d="${ridge}" fill="none" stroke="${tone(col, -10)}" stroke-width="${n(W * .14)}" stroke-linecap="round" stroke-opacity=".3" transform="translate(${n(W * .28)},${n(W * .42)})"/>`;
      d = ridge = '';
    };
    S.forEach((p, i) => {
      const key = `${p.q}/${p.h}`;
      if (key !== cur && i % 5 === 0) { flush(); cur = key; } // 5획씩은 같은 색으로 (붓에 묻은 물감을 다 쓸 때까지)
      cur ??= key;
      const dx = Math.cos(p.a) * p.l / 2, dy = Math.sin(p.a) * p.l / 2, bx = -Math.sin(p.a) * p.bend, by = Math.cos(p.a) * p.bend, o = W * .22;
      d += `M${n(p.x - dx)},${n(p.y - dy)}Q${n(p.x + bx)},${n(p.y + by)} ${n(p.x + dx)},${n(p.y + dy)}`;
      ridge += `M${n(p.x - dx - o * .5)},${n(p.y - dy - o)}Q${n(p.x + bx - o * .5)},${n(p.y + by - o)} ${n(p.x + dx - o * .5)},${n(p.y + dy - o)}`;
    });
    flush();
    return { html };
  },

  glass(c) {
    if (c.kind === 'light') return { html: '' };
    const cell = clamp(Math.sqrt(c.w * c.h) / 3.2, 17, c.o.cell ?? 30);
    const grid = jitterGrid(c.R, c.b, cell, .95).flat();
    const lead = c.o.lead ?? '#17130f', [h, s, l] = hexToHsl(c.base);
    let html = '', edges = '', glint = '';
    voronoi(grid, c.b, cell * 3.2).forEach((P, i) => {
      if (P.length < 3) return;
      const [x, y] = grid[i], t = lit(c, x, y);
      html += poly(toPath(P), hslToHex(h + (c.R() - .5) * 16, s + (c.R() - .3) * 14, l + t * 7 + (c.R() - .5) * 13));
      edges += toPath(P);
      if (c.R() < .4) { const a = cell * (.16 + c.R() * .14); glint += `M${n(x - a)},${n(y + a * .5)}L${n(x + a * .4)},${n(y - a)}`; }
    });
    return { html: html + `<path d="${glint}" stroke="#fff" stroke-width="${n(cell * .09)}" stroke-linecap="round" stroke-opacity=".42" fill="none"/>`
      + `<path d="${edges}" fill="none" stroke="${lead}" stroke-width="${c.o.leadWidth ?? 2.2}" stroke-linejoin="round"/>` };
  },

  lowpoly(c) {
    if (c.kind === 'light') return { html: '' };
    const G = jitterGrid(c.R, c.b, clamp(Math.min(c.w, c.h) / 2.4, 9, c.o.cell ?? 36), .75), amp = c.o.contrast ?? 13, [h, s, l] = hexToHsl(c.base);
    const by = new Map(); // 색 → 삼각형들. 밝기를 단계로 끊어 같은 색끼리 path 하나로 (삼각형마다 따로 그리면 복잡한 그림에서 애니가 버벅임)
    const tri = (...T) => {
      const x = (T[0][0] + T[1][0] + T[2][0]) / 3, y = (T[0][1] + T[1][1] + T[2][1]) / 3;
      const v = Math.round((lit(c, x, y) * amp + (c.R() - .5) * amp * .75) / 2) * 2, col = hslToHex(h - (v < 0 ? 6 : -4), s + (v < 0 ? 3 : -2), l + v);
      by.set(col, (by.get(col) || '') + toPath(T));
    };
    for (let j = 0; j < G.length - 1; j++) for (let i = 0; i < G[0].length - 1; i++) {
      const [a, b, d, e] = [G[j][i], G[j][i + 1], G[j + 1][i], G[j + 1][i + 1]];
      if ((i + j) % 2) { tri(a, b, d); tri(b, e, d); } else { tri(a, b, e); tri(a, e, d); }
    }
    return { html: [...by].map(([col, d]) => `<path d="${d}" fill="${col}" stroke="${col}" stroke-width=".7" stroke-linejoin="round"/>`).join('') }; // 같은 색 선 = 면 사이 실금 방지
  },

  carve(c) {
    const ink = c.o.ink ?? '#1f1a17', gap = c.o.gap ?? 6, W = (c.o.width ?? 4) * (c.kind === 'shade' ? 1.15 : 1);
    if (c.kind === 'light') return { html: '' };
    if (lum(c.base) < .28) return { html: '', base: 1 };
    // u = 그림자 쪽으로 가는 방향, v = 줄을 쌓는 방향
    const a = (c.o.angle ?? 24) * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), H = (Math.abs(c.w * uy) + Math.abs(c.h * ux)) / 2, U = (Math.abs(c.w * ux) + Math.abs(c.h * uy)) / 2;
    let d = '';
    const at = (u, v) => [c.cx + ux * u - uy * v, c.cy + uy * u + ux * v];
    for (let v = -H + gap * .3; v < H; v += gap) {
      let start = null;
      for (let u = -U - 3; u <= U + 6; u += 3) {
        const hit = inside(c.subs, ...at(u, v));
        if (hit && start === null) start = u;
        if (!hit && start !== null) { // 구간 [start, u] : u가 그림자 쪽 끝
          const span = u - start, len = span * (c.kind === 'shade' ? .82 + c.R() * .3 : (c.o.reach ?? .3) + c.R() * .2), w = Math.min(W, gap * .9) * (.75 + c.R() * .4) / 2;
          if (span > 7) {
            const bow = (c.R() - .5) * 3, p = [at(u + 2, v - w), at(u - len * .45, v - w * .75 + bow), at(u - len, v + bow), at(u - len * .45, v + w * .75 + bow), at(u + 2, v + w)];
            d += `M${pt(p[0])}Q${pt(p[1])} ${pt(p[2])}Q${pt(p[3])} ${pt(p[4])}Z`;
          }
          start = null;
        }
      }
    }
    return { html: (c.kind === 'fill' ? poly(c.d, c.base) : '') + poly(d, ink) };
  },

  gel(c) {
    if (c.kind !== 'fill') return null;
    const l = hexToHsl(c.base)[2], big = Math.min(c.w, c.h) > 26, k = l > 85 ? .6 : 1;
    const st = (o, dl, dh, ds) => `<stop offset="${o}" stop-color="${deepen(c.base, { lightness: dl, hue: dh, saturation: ds })}"/>`;
    const defs = `<linearGradient id="${c.id}-g" x1=".32" y1="0" x2=".68" y2="1">${st(0, 11 * k, 6, 4)}${st(.42, 1, 0, 4)}${st(.82, -13 * k, -9, 6)}${st(1, -6 * k, -4, 8)}</linearGradient>`;
    // 윗면 광택: 도형 윤곽을 줄여 왼쪽 위로 민 것에서 다시 아래로 민 것을 뺀 초승달 → 형태를 그대로 따라가는 하이라이트
    const S = (k, dx, dy) => c.subs.map(s => toPath(s.pts.map(([x, y]) => [c.cx + (x - c.cx) * k + dx, c.cy + (y - c.cy) * k + dy]))).join('');
    const m = Math.min(c.w, c.h);
    const html = big ? `<mask id="${c.id}-m" maskUnits="userSpaceOnUse" x="${n(c.x1 - 9)}" y="${n(c.y1 - 9)}" width="${n(c.w + 18)}" height="${n(c.h + 18)}"><path d="${S(.84, 0, 0)}" fill="#fff"/><path d="${S(.86, m * .045, m * .07)}" fill="#000"/></mask>`
      + `<rect x="${n(c.x1)}" y="${n(c.y1)}" width="${n(c.w)}" height="${n(c.h * .55)}" fill="#fff" opacity="${l > 85 ? .9 : .5}" mask="url(#${c.id}-m)"/>` : '';
    // 안쪽 빛 테두리는 크기에 맞는 것으로 (작은 부위에 큰 테두리를 쓰면 하얗게 뜬다). 무늬 조각은 몸에 붙어 있으니 제외
    const filter = c.el.closest('[clip-path]') || c.el.classList.contains('f-blush') || m < 16 ? '' : `url(#f-gel${m < 44 ? '-s' : ''})`;
    return { defs, html, filter, base: 1, fill: `url(#${c.id}-g)`, over: true };
  },

  wash(c) {
    const o = c.o, k = o.strength ?? 1, pale = hexToHsl(c.base)[2] > 84;
    const deep = (dl, dh = 0, ds = 0) => deepen(c.base, { hue: dh, saturation: ds, lightness: -dl });
    const wob = (amp, dx = 0, dy = 0, k = 1) => { // 윤곽을 물 번지듯 느슨하게 다시 그린 것
      const p1 = c.R() * 6.28, p2 = c.R() * 6.28;
      return c.subs.map(s => toPath(s.pts.map(([x, y]) => [c.cx + (x - c.cx) * k + dx + amp * Math.sin(y * .07 + p1) + amp * .5 * Math.sin(x * .16 + p2), c.cy + (y - c.cy) * k + dy + amp * Math.sin(x * .06 + p2) + amp * .5 * Math.sin(y * .15 + p1)]))).join('');
    };
    if (c.kind !== 'fill') return { html: `<path d="${c.d}" fill="${c.base}" fill-opacity="${.42 * k}"/><path d="${wob(3, c.w * .06, c.h * .07)}" fill="${c.base}" fill-opacity="${.32 * k}"/>` };
    // 물이 많은 쪽(빛)은 옅고, 마르며 밀려난 쪽은 진하다
    const defs = `<radialGradient id="${c.id}-g" cx="${n(.3 + c.R() * .15)}" cy="${n(.26 + c.R() * .12)}" r=".85"><stop offset="0" stop-color="${deep(-6)}" stop-opacity="${o.core ?? (pale ? .4 : .26)}"/><stop offset=".55" stop-color="${deep(0, -3)}" stop-opacity="${o.mid ?? .66}"/><stop offset="1" stop-color="${deep(12, -10, 8)}" stop-opacity="${o.rim ?? .95}"/></radialGradient>`;
    let bloom = '';
    if (Math.min(c.w, c.h) > 40) for (let i = 0; i < 3; i++) { // 물방울이 떨어져 안료를 밀어낸 자국
      const x = c.x1 + c.w * (.15 + c.R() * .7), y = c.y1 + c.h * (.15 + c.R() * .7), r = Math.min(c.w, c.h) * (.09 + c.R() * .13), m = 14, ph = c.R() * 6;
      const P = [...Array(m)].map((_, j) => { const a = j / m * 6.283, q = r * (1 + .22 * Math.sin(a * 3 + ph) + .14 * Math.sin(a * 5 - ph)); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
      bloom += `<path d="${toPath(P)}" fill="${o.paper}" fill-opacity=".2" stroke="${deep(12)}" stroke-width="1.6" stroke-opacity="${(.1 * k).toFixed(2)}" stroke-linejoin="round"/>`;
    }
    return { defs, clip: false, html: poly(c.d, o.paper) // 뒤쪽 부위가 비치지 않게 종이색을 먼저
      + poly(wob(o.loose ?? 1.6, o.off ?? 0, o.off ?? 0, .985), `url(#${c.id}-g)`)
      + bloom + `<path d="${wob(o.loose ?? 1.6, o.off ?? 0, o.off ?? 0, .98)}" fill="none" stroke="${deep(18, -8, 6)}" stroke-width="${n(1.5)}" stroke-opacity="${n((pale ? .3 : .5) * k)}" stroke-linejoin="round"/>` };
  },
};
const pt = p => `${n(p[0])},${n(p[1])}`;
// 저불일치 수열: 난수보다 고르게 퍼져서 획이 뭉치거나 비지 않음
const R2 = (c, i, axis) => (.5 + (i + 1) * (axis ? .5698402909980532 : .7548776662466927)) % 1;

// 자수: 줄 간격 sp, 땀 길이 len. 한 path 안에서 줄마다 시작점을 밀어 '벽돌 엇갈림' (대시 패턴은 하위 경로마다 새로 시작)
function stitch(R, base, L, o) {
  const sp = o.row ?? 2.8, len = o.len ?? 8, gap = o.gap ?? 1.3, bend = L * (o.bend ?? .07);
  const shades = [tone(base, -3), base, tone(base, 3)];
  const rows = [[], [], []], sheen = [];
  let k = 0;
  for (let y = -L / 2; y <= L / 2; y += sp, k++) {
    const shift = ((k * 0.43) % 1) * (len + gap) + R() * 1.2;
    const xs = -L / 2 - shift, xe = L / 2;
    const d = `M${n(xs)},${n(y)} Q0,${n(y + bend)} ${n(xe)},${n(y)}`;
    rows[Math.floor(R() * 3)].push(d);
    sheen.push(`M${n(xs)},${n(y - sp * .2)} Q0,${n(y - sp * .2 + bend)} ${n(xe)},${n(y - sp * .2)}`);
  }
  const dash = `${len} ${gap}`;
  return `<g>${rows.map((r, j) => `<path d="${r.join('')}" fill="none" stroke="${shades[j]}" stroke-width="${n(sp * .95)}" stroke-linecap="round" stroke-dasharray="${dash}"/>`).join('')}`
    + `<path d="${sheen.join('')}" fill="none" stroke="${tone(base, 14, -6)}" stroke-width="${n(sp * .28)}" stroke-linecap="round" stroke-dasharray="${dash}" stroke-opacity=".75"/>`
    + `<path d="${sheen.join('')}" fill="none" stroke="${tone(base, -14)}" stroke-width=".5" stroke-opacity=".3" stroke-dasharray="${dash}" transform="translate(0,${n(sp * .55)})"/></g>`;
}

// 크레용: 짧게 왕복하는 지그재그를 띠(band)로 쌓아 칠함 — 사람이 색칠할 때처럼 손목 폭만큼씩.
// 1겹(주 방향) + 2겹(약 70° 돌린 방향, 옅게)
function scribble(R, base, L, w, h, o) {
  const sp = o.row ?? 5, sw = o.width ?? 3.6, A = o.amp ?? 14;
  const pass = (step, jitter) => {
    let d = '';
    for (let by = -L / 2; by <= L / 2; by += A * 1.45) {
      const p = [];
      let up = R() < .5;
      for (let x = -L / 2 - R() * step; x <= L / 2; x += step * (0.75 + R() * 0.55)) {
        p.push(`${n(x + (R() - .5) * jitter)},${n(by + (up ? -A : A) * (0.7 + R() * 0.35))}`);
        up = !up;
      }
      d += 'M' + p.join(' L');
    }
    return d;
  };
  const c1 = tone(base, -2, 4), c2 = tone(base, -8, 2);
  return `<g>`
    + `<path d="${pass(sp, 2.4)}" fill="none" stroke="${c1}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".82"/>`
    + `<path d="${pass(sp * 1.3, 3)}" fill="none" stroke="${c2}" stroke-width="${n(sw * .8)}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".38" transform="rotate(72)"/>`
    + `</g>`;
}
