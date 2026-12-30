// 애니메이션을 프레임 PNG로 굽기 (스프라이트 시트용).
// 원리: 리깅된 그림의 모든 CSS 애니메이션을 같은 '진행률'에서 일시정지 → 각 본의 현재 변환 행렬을 읽어
//       구운 SVG의 본 그룹에 transform 속성으로 기록 → PNG. 각 애니가 루프 1번 = 시트 1바퀴라 이음매 없이 반복됨.
import { exportBaked, rig, drawSvg, isCrisp } from './stylelab.js';
import { PRESETS } from './anims.js';

const NS = 'http://www.w3.org/2000/svg';

// 그림 전체를 정사각형 캔버스에 맞추는 viewBox (crop = 'canvas' 원본 화면 기준 | 'tight' 캐릭터에 딱 맞게)
export function squareBox(host, crop = 'canvas', pad = .06) {
  let x, y, w, h;
  if (crop === 'tight') {
    const b = host.querySelector('[data-bone="root"]').getBBox();
    ({ x, y, width: w, height: h } = b);
  } else {
    ({ x, y, width: w, height: h } = host.viewBox.baseVal);
  }
  const s = Math.max(w, h) * (1 + pad * 2);
  return [x + w / 2 - s / 2, y + h / 2 - s / 2, s, s];
}

// 현재 포즈를 구운 SVG 문자열로 (본 변환 포함)
export function bakePose(host, filterDefs, vb) {
  const live = [host, ...host.querySelectorAll('*')];
  live.forEach((el, i) => el.setAttribute('data-sl-idx', i));
  let doc, crisp;
  try { const t = exportBaked(host, filterDefs); crisp = isCrisp(t); doc = new DOMParser().parseFromString(t, 'image/svg+xml').documentElement; }
  finally { live.forEach(el => el.removeAttribute('data-sl-idx')); }
  live.forEach((el, i) => {
    if (!el.hasAttribute('data-bone')) return;
    const m = el.parentNode.getCTM().inverse().multiply(el.getCTM()); // 부모 기준 본 자신의 (애니 포함) 변환
    // 도트: 감은 눈(세로 .1배)은 한 도트보다 얇아 한쪽만 사라지곤 함 → 기준점은 그대로 두고 최소 두께 보장
    if (crisp && el.dataset.bone === 'eyes' && Math.abs(m.b) + Math.abs(m.c) < 1e-3 && m.d < .25) { m.f *= .75 / (1 - m.d); m.d = .25; }
    const d = doc.querySelector(`[data-sl-idx="${i}"]`) || (i === 0 ? doc : null);
    if (d) d.setAttribute('transform', `matrix(${[m.a, m.b, m.c, m.d, m.e, m.f].map(v => +v.toFixed(4)).join(' ')})`);
  });
  if (vb && crisp) vb = vb.map(Math.round); // 격자가 픽셀 경계에 맞도록
  if (vb) { doc.setAttribute('viewBox', vb.join(' ')); doc.setAttribute('width', vb[2]); doc.setAttribute('height', vb[3]); }
  return new XMLSerializer().serializeToString(doc);
}

export async function svgPng(svgText, size) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText); });
  return drawSvg(img, size, size, isCrisp(svgText));
}

const frac = v => ((v % 1) + 1) % 1;
// 깜빡임처럼 '프레임 간격보다 짧은 동작'은 샘플 사이로 빠져 시트에서 사라진다 → 그 동작의 정점이 프레임에 딱 걸리도록 밀어줄 양
function snapShift(name, frames) {
  const K = PRESETS[name] || [];
  const k = K.find((k, i) => i > 0 && i < K.length - 1 && K[i + 1].t - K[i - 1].t < 1 / frames);
  return k ? k.t - Math.round(k.t * frames) / frames : 0;
}

// mode 애니를 frames장으로 → 가로 시트 캔버스
export async function sheet(host, meta, filterDefs, { mode = 'idle', frames = 8, size = 256, vb } = {}) {
  rig(host, meta, { animate: true, mode });
  await new Promise(r => setTimeout(r, 30));
  const anims = host.getAnimations({ subtree: true });
  const out = document.createElement('canvas'); out.width = size * frames; out.height = size;
  const g = out.getContext('2d');
  for (let i = 0; i < frames; i++) {
    const p = i / frames;
    // delay(data-delay)는 빗방울·김 같은 반복 요소의 시차 → 위상으로 남겨야 전부 동시에 움직이지 않는다
    anims.forEach(a => {
      a.pause();
      const t = a.effect.getTiming(), delay = t.delay || 0;
      a.currentTime = delay + frac(p + snapShift(a.animationName, frames) - delay / t.duration) * t.duration;
    });
    const c = await svgPng(bakePose(host, filterDefs, vb), size);
    g.drawImage(c, i * size, 0);
  }
  rig(host, meta, { animate: false });
  return out;
}
