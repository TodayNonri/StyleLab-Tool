// Style Lab 코어: 스타일 카드 적용, 리깅(본 애니메이션), 반응 연출, 내보내기.
// 게임 비유: 그림(SVG) = 메시, 팔레트 역할 클래스 = 머티리얼 슬롯, 스타일 카드 = 머티리얼 인스턴스 파라미터.

import { applyFill, clearFill } from './fillgen.js';
import { applyLine, clearLine, applyShape, clearShape, wrapBones, unwrapBones } from './linegen.js';

const NS = 'http://www.w3.org/2000/svg';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ── 색 유틸 ──
export function hexToRgb(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map(c => c + c).join('');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}
export function hexToHsl(hex) {
  const [r, g, b] = hexToRgb(hex).map(v => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0; const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > .5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [h, s * 100, l * 100];
}
export function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100;
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}
export function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
// 스타일 카드의 palette/shade 변환 {hue, saturation, lightness, contrast, mix:{color,amount}}
export function shift(hex, t = {}) {
  if (t.inks) return toInk(hex, t);
  let [h, s, l] = hexToHsl(hex);
  h += t.hue || 0; s += t.saturation || 0; l += t.lightness || 0;
  if (t.contrast) l = 50 + (l - 50) * t.contrast;
  let out = hslToHex(h, s, l);
  if (t.mix) out = mixHex(out, t.mix.color, t.mix.amount);
  return out;
}

// 색을 어둡게 하되 '색 세기(chroma)'가 튀지 않게. HSL에서 크림색을 그냥 어둡게 하면 채도 수치가 그대로라 형광 주황이 된다
export function deepen(hex, t) {
  const C = (s, l) => s * (1 - Math.abs(2 * l / 100 - 1));
  const [, s0, l0] = hexToHsl(hex), [h, s, l] = hexToHsl(shift(hex, t));
  const cap = C(s0, l0) * 1.6 + 4, room = 1 - Math.abs(2 * l / 100 - 1);
  return hslToHex(h, room > 0 ? Math.min(s, cap / room) : s, l);
}

// 리소그래프식 별색 매핑: 원래 색을 색상(hue)이 가장 가까운 잉크로 바꾸고, 원래 명도만큼 종이색으로 옅게(망점 농도).
// 무채색(채도 낮음)은 가장 어두운 잉크의 옅은 농도로.
function toInk(hex, t) {
  const [h, s, l] = hexToHsl(hex);
  // 밝은 무채색(구름·흰 털 등)은 '흰 안료'로 (민화의 호분처럼) — 없으면 가장 어두운 잉크의 옅은 농도
  // 판정은 HSL 채도가 아니라 '실제 색 세기(chroma)'로 — 아주 밝은 하늘색도 HSL 채도는 높게 나오기 때문
  const chroma = s * (1 - Math.abs(2 * l / 100 - 1));
  // whiteCream: 크림색(따뜻한 색상)만 기준을 넓혀 흰색으로 침 — 옅은 하늘·민트는 색으로 남겨야 하므로
  const lim = t.whiteCream && h > 15 && h < 65 ? t.whiteCream : 12;
  if (t.white && chroma < lim && l > 68) return mixHex(t.white, t.paper || '#f6f1e6', Math.max(0, (88 - l) / 40));
  const inks = t.inks.map(c => [c, ...hexToHsl(c)]);
  const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
  let ink = s < 18 ? inks.reduce((a, b) => (b[3] < a[3] ? b : a)) : inks.reduce((a, b) => (hueDist(b[1], h) < hueDist(a[1], h) ? b : a));
  const density = Math.max(0.12, Math.min(1, (100 - l) / (100 - ink[3]) * (t.density ?? 1)));
  return mixHex(t.paper || '#f6f1e6', ink[0], density);
}

// ── 팔레트 역할 클래스: .f-<역할>(채움) .s-<역할>(그림자 채움) .k-<역할>(선) ──
let roleStyleEl; const roleDone = new Set();
export function ensureRoleCss(roles) {
  if (!roleStyleEl) { roleStyleEl = document.createElement('style'); document.head.appendChild(roleStyleEl); }
  for (const r of roles) {
    if (roleDone.has(r)) continue;
    roleDone.add(r);
    // --<역할>-sfill: 해칭 스타일일 때 그림자 채움을 패턴으로 바꾸는 훅 (없으면 단색 그림자)
    roleStyleEl.append(`.f-${r}{fill:var(--${r})}.s-${r}{fill:var(--${r}-sfill,var(--${r}-shade))}.s2-${r}{fill:var(--${r}-sfill2,var(--${r}-shade2))}.h-${r}{fill:var(--${r}-light)}`
      + `.k-${r}{stroke:var(--${r})}.ks-${r}{stroke:var(--${r}-shade)}.ks2-${r}{stroke:var(--${r}-shade2)}`
      // 네온 와이어프레임: 채움 도형마다 '자기 색의 밝은 선' (외곽선 한 색으로 통일하지 않음)
      + `svg[data-neon] .art .f-${r}:not(.ln){stroke:var(--${r}-light);fill:var(--${r}-nfill,var(--${r}))}\n`);
  }
}

// 스타일 카드를 그림(host svg)에 적용
export function applyStyle(host, meta, style) {
  const keep = style.palette?.keep || [];
  // 이전 스타일이 끼워 넣은 획·선·형태를 걷어내고 원본 도형으로 되돌린 뒤 시작
  clearLine(host); clearFill(host); clearShape(host); unwrapBones(host);
  // 새 획이 끼어들면 본의 bbox가 커져 기준점이 밀린다 → 원본 상태의 bbox를 기억해 두고 rig·Godot가 그걸 쓴다
  const gen = !!(style.shape || style.render || style.line.brush);
  if (gen) wrapBones(host);
  host.querySelectorAll('[data-bone]').forEach(el => { el.slBox = gen ? el.getBBox() : null; });
  for (const [role, hex] of Object.entries(meta.palette)) {
    const base = keep.includes(role) ? hex : shift(hex, style.palette);
    host.style.setProperty(`--${role}`, base);
    const shade = shift(base, style.shade);
    host.style.setProperty(`--${role}-shade`, shade);
    host.style.setProperty(`--${role}-shade2`, shift(shade, style.shade2 || style.shade));
    host.style.setProperty(`--${role}-light`, shift(base, style.highlight || { lightness: 8, saturation: -4 }));
  }
  // 부드러운 그림자 경계 (.soft 그룹): 스타일 카드 shade.soft = true 일 때만
  host.style.setProperty('--soft', style.shade?.soft ? 'url(#f-soft)' : 'none');
  applyShape(host, style.shape); // 각진 형태 등: 칠·선보다 먼저 (둘 다 바뀐 윤곽을 따라가야 함)
  applyHatch(host, meta, style, keep);
  applyFill(host, style.render, style.renderOpts, style.background.page); // 도형별 획·면 생성
  host.style.setProperty('--line', style.line.color);
  host.style.setProperty('--lw', style.line.width + 'px');
  host.style.setProperty('--lo', style.line.opacity ?? 1);
  const setOrClear = (k, v) => v == null ? host.style.removeProperty(k) : host.style.setProperty(k, v);
  setOrClear('--oo', style.line.outline);        // 외곽선 투명도 (없으면 --lo)
  setOrClear('--line-fill', style.line.fill);    // 눈동자 등 '선 색 채움' 색
  setOrClear('--li', style.line.inner);          // 내부 선(.ln) 굵기 배율 (기본 .6)
  setOrClear('--dash', style.line.dash);         // 점선 외곽선 (자수의 홈질 땀 등)
  // 네온: 반투명 채움 + 도형별 발광 선. style.neon = { fill, shade, light } (채움/그림자/하이라이트 불투명도)
  if (style.neon) {
    host.dataset.neon = '';
    host.style.setProperty('--nfo', style.neon.fill ?? .2);
    host.style.setProperty('--nso', style.neon.shade ?? .25);
    host.style.setProperty('--nho', style.neon.light ?? .45);
    // opaque: 채움을 '배경색 쪽으로 섞은 불투명 색'으로 → 겉보기는 반투명과 같지만 뒤쪽 부위가 비치지 않음 (캐릭터용)
    for (const r of Object.keys(meta.palette)) {
      const base = keep.includes(r) ? meta.palette[r] : shift(meta.palette[r], style.palette);
      if (style.neon.opaque) host.style.setProperty(`--${r}-nfill`, mixHex(style.background.page, base, style.neon.fill ?? .2));
      else host.style.removeProperty(`--${r}-nfill`);
    }
    if (style.neon.opaque) host.style.setProperty('--nfo', 1);
  } else delete host.dataset.neon;
  if (style.elementFilter) host.dataset.efilter = style.elementFilter; else delete host.dataset.efilter;
  host.querySelectorAll('.art').forEach(g => {
    if (style.crisp) g.setAttribute('shape-rendering', 'crispEdges'); else g.removeAttribute('shape-rendering'); // 도트: 가장자리 중간색 없애기
    g.style.filter = !style.filter || style.filter === 'none' ? 'none' : `url(#f-${style.filter})`;
  });
  host.querySelectorAll('.papertex').forEach(p => { p.style.opacity = style.paper?.texture ?? 0; });
  applyLine(host, style.line); // 붓 강약·자기 색 선: 선 색/굵기 변수가 정해진 뒤
  host.style.setProperty('--page', style.background.page); // 스타일 비교 화면처럼 한 페이지에 여러 스타일이 있을 때
  host.style.setProperty('--blob', style.background.blob);
  const root = document.documentElement.style;
  root.setProperty('--page', style.background.page);
  root.setProperty('--blob', style.background.blob);
  root.setProperty('--accent', style.ui.accent);
  root.setProperty('--ui-ink', style.ui.ink);
  root.setProperty('--ui-paper', style.ui.paper);
  host.dataset.style = style.id;
}

// 해칭 그림자 (스타일 카드 shade.hatch = true): 역할마다 '그림자색 바탕 + 연필 빗금' 패턴을 그림 안 <defs>에 생성.
// 그림 안에 두는 이유: 라인업처럼 한 페이지에 여러 그림이 있어도 각자 색이 다르고, 내보내기(SVG/Godot)에 그대로 실림.
function applyHatch(host, meta, style, keep) {
  host.querySelector('defs[data-sl-gen]')?.remove();
  const roles = Object.keys(meta.palette);
  roles.forEach(r => { host.style.removeProperty(`--${r}-sfill`); host.style.removeProperty(`--${r}-sfill2`); });
  if (!style.shade?.hatch) return;
  const pid = host.dataset.slid ||= 'h' + Math.random().toString(36).slice(2, 8);
  const ink = style.line.color, gap = style.shade.hatchGap || 6.5, op = style.shade.hatchOpacity ?? .42;
  const line = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${ink}" stroke-width="1.3" stroke-opacity="${op}" stroke-linecap="round"/>`;
  let html = '';
  for (const r of roles) {
    const base = keep.includes(r) ? meta.palette[r] : shift(meta.palette[r], style.palette);
    const s1 = shift(base, style.shade), s2 = shift(s1, style.shade2 || style.shade);
    html += `<pattern id="${pid}-${r}" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">`
      + `<rect width="${gap}" height="${gap}" fill="${s1}"/>${line(1, 0, 1, gap)}</pattern>`
      + `<pattern id="${pid}-${r}-2" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">`
      + `<rect width="${gap}" height="${gap}" fill="${s2}"/>${line(1, 0, 1, gap)}${line(0, 1, gap, 1)}</pattern>`;
    host.style.setProperty(`--${r}-sfill`, `url(#${pid}-${r})`);
    host.style.setProperty(`--${r}-sfill2`, `url(#${pid}-${r}-2)`);
  }
  const defs = document.createElementNS(NS, 'defs');
  defs.setAttribute('data-sl-gen', '');
  defs.innerHTML = html;
  host.insertBefore(defs, host.firstChild);
}

// ── 리깅: [data-bone] 요소에 기준점 + idle 애니메이션 연결 ──
// mode: anims의 키 (idle=대기, work=작업 …). 없는 모드면 idle.
export function rig(host, meta, { animate = true, mode = 'idle' } = {}) {
  const set = meta.anims?.[mode] || meta.anims?.idle || {};
  host.querySelectorAll('[data-bone]').forEach(el => {
    const b = el.dataset.bone, bone = meta.bones?.[b] || {};
    const pivot = bone.pivot || '50% 50%', B = el.slBox;
    if (B) {
      const [px, py] = pivot.split(/\s+/).map(v => parseFloat(v) / 100);
      el.style.transformBox = 'view-box';
      el.style.transformOrigin = `${B.x + B.width * px - host.viewBox.baseVal.x}px ${B.y + B.height * py - host.viewBox.baseVal.y}px`;
    } else {
      el.style.transformBox = 'fill-box';
      el.style.transformOrigin = pivot;
    }
    const a = animate && set[b];
    el.style.animation = a || 'none';
    if (a && el.dataset.delay) el.style.animationDelay = el.dataset.delay;
  });
}

// ── 원샷 반응 연출 (필케어 healTrigger와 같은 패턴) ──
const PARTICLES = {
  heart: 'M0,-4 C-4,-11 -13,-7 -11,0 C-9,5 0,10 0,10 C0,10 9,5 11,0 C13,-7 4,-11 0,-4Z',
  star: 'M0,-11 L3,-3 L11,-3 L5,2 L7,10 L0,5 L-7,10 L-5,2 L-11,-3 L-3,-3Z',
  drop: 'M0,-11 C4,-4 8,0 8,4 C8,9 4,11 0,11 C-4,11 -8,9 -8,4 C-8,0 -4,-4 0,-11Z',
};
export function react(host, meta, { animate = true, mode = 'idle' } = {}) {
  const R = meta.react; if (!R) return;
  const el = host.querySelector(`[data-bone="${R.bone}"]`);
  if (el) {
    el.style.animation = 'none'; void el.getBBox();
    el.style.animation = R.anim;
    el.addEventListener('animationend', () => {
      const set = meta.anims?.[mode] || meta.anims?.idle || {};
      el.style.animation = (animate && set[R.bone]) || 'none';
    }, { once: true });
  }
  const fx = host.querySelector('[data-layer="fx"]') || host;
  const [ox, oy] = R.origin || [180, 110];
  for (let i = 0; i < (R.count || 3); i++) {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('transform', `translate(${ox - 40 + i * 40 + Math.random() * 10},${oy - Math.random() * 20})`);
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', PARTICLES[R.particle] || PARTICLES.heart);
    p.style.fill = 'var(--accent)';
    p.style.transformBox = 'fill-box'; p.style.transformOrigin = '50% 50%';
    p.style.animation = `sl-particle 1.2s ease-out ${i * .12}s forwards`;
    p.style.opacity = 0;
    g.appendChild(p); fx.appendChild(g);
    setTimeout(() => g.remove(), 1700);
  }
}

// ── 내보내기: 현재 스타일을 속성으로 '구워서' 독립 SVG로 (Rive/Figma/Flutter용) ──
const PROPS = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'opacity'];
export function exportBaked(host, filterDefs) {
  const clone = host.cloneNode(true);
  const src = [host, ...host.querySelectorAll('*')], dst = [clone, ...clone.querySelectorAll('*')];
  src.forEach((el, i) => {
    const d = dst[i], tag = el.tagName.toLowerCase();
    const inDefs = el.closest('defs,clipPath,mask,symbol,filter');
    if (tag === 'stop') { // 그라데이션 색도 CSS 변수 → 실제 색으로
      d.setAttribute('stop-color', getComputedStyle(el).stopColor);
      d.removeAttribute('style');
    } else if (!inDefs && tag !== 'defs') {
      const cs = getComputedStyle(el);
      const props = tag === 'g' || tag === 'svg' ? ['opacity'] : PROPS;
      for (const p of props) { const v = cs.getPropertyValue(p); if (v) d.setAttribute(p, v.replace(/url\(["']?[^#"')]*#([^"')]+)["']?\)/g, 'url(#$1)')); }
      const f = cs.filter;
      if (f && f !== 'none') d.setAttribute('filter', f.replace(/url\(["']?[^#"')]*#([^"')]+)["']?\)/g, 'url(#$1)'));
      d.removeAttribute('style');
      if (cs.mixBlendMode && cs.mixBlendMode !== 'normal') d.setAttribute('style', `mix-blend-mode:${cs.mixBlendMode}`);
    }
    d.removeAttribute('class'); d.removeAttribute('data-bone'); d.removeAttribute('data-delay');
  });
  clone.querySelector('[data-layer="fx"]')?.replaceChildren();
  // 페이지 공용 defs(필터·패턴) 중 사용된 것만 복사
  const used = new Set([...clone.outerHTML.matchAll(/url\(#([\w-]+)\)/g)].map(m => m[1]).filter(id => !clone.querySelector('#' + CSS.escape(id))));
  if (used.size && filterDefs) {
    const defs = document.createElementNS(NS, 'defs');
    used.forEach(id => { const f = filterDefs.querySelector('#' + id); if (f) defs.appendChild(f.cloneNode(true)); });
    clone.insertBefore(defs, clone.firstChild);
  }
  const vb = clone.viewBox.baseVal;
  clone.setAttribute('width', vb.width); clone.setAttribute('height', vb.height);
  clone.setAttribute('xmlns', NS);
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(clone);
}

// 도트 스타일은 정수 배율로 먼저 그린 뒤 '가장 가까운 점'으로 줄이거나 늘린다 (어중간한 배율로 바로 그리면 도트가 뭉개짐)
export const isCrisp = svgText => svgText.includes('shape-rendering="crispEdges"');
export function drawSvg(img, w, h, crisp) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (!crisp) { g.drawImage(img, 0, 0, w, h); return c; }
  const k = Math.max(1, Math.ceil(w / img.naturalWidth)), t = document.createElement('canvas');
  t.width = img.naturalWidth * k; t.height = img.naturalHeight * k;
  t.getContext('2d').drawImage(img, 0, 0, t.width, t.height);
  g.imageSmoothingEnabled = false; g.drawImage(t, 0, 0, w, h);
  return c;
}
export async function svgToPng(svgText, scale = 2) {
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText);
  await img.decode();
  return drawSvg(img, img.naturalWidth * scale, img.naturalHeight * scale, isCrisp(svgText)).toDataURL('image/png');
}

export function download(name, href) {
  const a = document.createElement('a'); a.download = name; a.href = href; a.click();
}
