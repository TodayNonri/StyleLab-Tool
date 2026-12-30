// Style Lab 뷰어: 그림 + 스타일 카드를 조합해 보여주고, 내보내기(SVG/PNG/Godot)·라인업·UI 키트 제공.
// URL: ?art=<id>&style=<id>&mode=idle|work&static=1&lineup=1|sheet=1&seed=<n>
//   lineup=1 모든 그림 × 지금 스타일, sheet=1 지금 그림 × 모든 스타일
import { applyStyle, ensureRoleCss, rig, react, exportBaked, svgToPng, download } from './stylelab.js';
import { woodPlank, brushStroke, inkCard, tornPaper, inkSplash } from './uikit.js';
import { presetsCss } from './anims.js';
import { exportGodot } from './godot.js';

const q = new URLSearchParams(location.search);
const state = {
  art: q.get('art'), style: q.get('style'), mode: q.get('mode') || 'idle',
  animate: q.get('static') !== '1', lineup: q.get('lineup') === '1', sheet: q.get('sheet') === '1', seed: +(q.get('seed') || 7),
};
const $ = id => document.getElementById(id);
const getJson = u => fetch(u, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error(`${u} ${r.status}`); return r.json(); });
const getText = u => fetch(u, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error(`${u} ${r.status}`); return r.text(); });
const status = t => { $('status').textContent = t; };

let styles = {}, styleIds = [], arts = [], meta = null, host = null;
const lineupItems = []; // { host, meta }
let sheetItems = []; // { host, meta, style } — 지금 그림을 스타일마다 하나씩

async function init() {
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: presetsCss() }));
  $('fx').innerHTML = await getText('lib/filters.svg');
  styleIds = await getJson('styles/index.json');
  for (const id of styleIds) styles[id] = await getJson(`styles/${id}.json`);
  arts = [...await getJson('art/index.json'), ...await getJson('art/index.local.json').catch(() => [])]; // local = git에 안 올리는 내 그림 (없어도 됨)
  if (!styles[state.style]) state.style = styleIds[0];
  if (!arts.some(a => a.id === state.art)) state.art = arts[0].id;

  buildButtons();
  $('bSvg').onclick = () => download(`${state.art}--${state.style}.svg`,
    URL.createObjectURL(new Blob([exportBaked(host, fxDefs())], { type: 'image/svg+xml' })));
  $('bPng').onclick = async () => download(`${state.art}--${state.style}.png`, await svgToPng(exportBaked(host, fxDefs()), 2));
  $('bAnim').onclick = () => { state.animate = !state.animate; reRig(); };
  $('bMode').onclick = () => { state.mode = state.mode === 'idle' ? 'work' : 'idle'; reRig(); };
  $('bLineup').onclick = () => { state.lineup = !state.lineup; state.sheet = false; showLineup().then(reveal); };
  $('bSheet').onclick = () => { state.sheet = !state.sheet; state.lineup = false; showLineup().then(reveal); };
  $('bGodot').onclick = sendToGodot;
  $('seedPrev').onclick = () => { state.seed = Math.max(1, state.seed - 1); drawUi(); syncUrl(); };
  $('seedNext').onclick = () => { state.seed++; drawUi(); syncUrl(); };
  let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(drawUi, 120); });

  await loadArt();
  if (state.lineup || state.sheet) await showLineup();
}

const fxDefs = () => $('fx').querySelector('defs');

function brushBtn(label, key, seed, color, onClick) {
  const b = document.createElement('button');
  b.className = 'bbtn'; b.dataset.k = key;
  b.innerHTML = `<span class="bg">${brushStroke({ seed, color })}</span><span class="lbl">${label}</span>`;
  b.onclick = onClick;
  return b;
}

function buildButtons() {
  $('artBtns').replaceChildren(...arts.map((a, i) =>
    brushBtn(a.name, a.id, 20 + i, 'var(--ui-ink)', async () => { state.art = a.id; state.lineup = false; await loadArt(); showLineup(); })));
  $('styleBtns').replaceChildren(...styleIds.map((id, i) =>
    brushBtn(styles[id].name, id, 3 + i, styles[id].ui.accent, () => { state.style = id; if (state.sheet) { state.sheet = false; showLineup(); } else apply(); })));
}

async function loadSvg(id) {
  const [svg, m] = await Promise.all([getText(`art/${id}.svg`), getJson(`art/${id}.json`)]);
  ensureRoleCss(Object.keys(m.palette));
  return { svg, meta: m };
}

async function loadArt() {
  const r = await loadSvg(state.art);
  meta = r.meta;
  $('stage').innerHTML = r.svg;
  host = $('stage').querySelector('svg');
  host.addEventListener('click', () => react(host, meta, state));
  apply();
}

function reRig() {
  rig(host, meta, state);
  lineupItems.forEach(it => rig(it.host, it.meta, state));
  sheetItems.forEach(it => rig(it.host, it.meta, { ...state, animate: false })); // 스타일마다 필터가 달라 동시에 움직이면 무거움 → 비교는 정지로
  $('animLbl').textContent = state.animate ? '애니 정지' : '애니 재생';
  $('modeLbl').textContent = state.mode === 'idle' ? '대기 애니' : '작업 애니';
  syncUrl();
}

function apply() {
  const s = styles[state.style];
  sheetItems.forEach(it => applyStyle(it.host, it.meta, it.style));
  applyStyle(host, meta, s); // 페이지 배경색은 마지막에 적용한 스타일을 따르므로 비교 화면 뒤에
  lineupItems.forEach(it => applyStyle(it.host, it.meta, s));
  reRig();
  $('sName').textContent = s.name;
  $('sDesc').textContent = s.description;
  $('sRules').replaceChildren(...(s.rules || []).map(r => Object.assign(document.createElement('li'), { textContent: r })));
  const ck = meta.checklist || [];
  $('ckHead').hidden = !ck.length;
  $('checklist').replaceChildren(...ck.map(r => Object.assign(document.createElement('li'), { textContent: r })));
  document.querySelectorAll('#artBtns .bbtn').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === state.art && !state.lineup));
  document.querySelectorAll('#styleBtns .bbtn').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === state.style));
  drawUi();
}

// 라인업(모든 그림 × 지금 스타일)과 스타일 비교(지금 그림 × 모든 스타일). 그림마다 id 접두사가 달라 한 페이지에 공존 가능
async function showLineup() {
  document.body.classList.toggle('lineup-mode', state.lineup || state.sheet);
  const box = $('lineup'), sheet = $('sheet');
  box.hidden = !state.lineup; sheet.hidden = !state.sheet;
  const add = (parent, svg, title, sub, m, onPick) => {
    const fig = document.createElement('figure');
    fig.innerHTML = `<div>${svg}</div><figcaption>${title}<small>${sub}</small></figcaption>`;
    parent.appendChild(fig);
    const h = fig.querySelector('svg');
    h.addEventListener('click', onPick || (() => react(h, m, state)));
    return { fig, host: h, meta: m };
  };
  if (state.lineup && !lineupItems.length)
    for (const a of arts) {
      const r = await loadSvg(a.id);
      lineupItems.push(add(box, r.svg, a.name, r.meta.role || a.id, r.meta));
    }
  sheet.replaceChildren(); sheetItems = [];
  if (state.sheet) {
    const r = await loadSvg(state.art);
    for (const id of styleIds) {
      const it = add(sheet, r.svg, styles[id].name, id, r.meta, () => { state.style = id; state.sheet = false; showLineup(); });
      it.style = styles[id];
      it.fig.style.background = styles[id].background.page; it.fig.style.color = styles[id].ui.ink;
      sheetItems.push(it);
    }
  }
  apply();
}

const reveal = () => (state.sheet ? $('sheet') : state.lineup ? $('lineup') : $('stage')).scrollIntoView({ behavior: 'smooth' });

async function sendToGodot() {
  try {
    status('Godot용 파트를 굽는 중…');
    const cfg = await getJson('/api/config');
    const anim = state.animate;
    state.animate = false; rig(host, meta, state);           // 정지 포즈에서 측정
    await new Promise(r => setTimeout(r, 50)); // rAF는 백그라운드 탭에서 멈추므로 타이머 사용
    const files = await exportGodot(host, meta, fxDefs(), { artDir: cfg.artDir });
    state.animate = anim; rig(host, meta, state);
    const res = await fetch(`/api/godot/${meta.id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ files }) });
    if (!res.ok) throw new Error(await res.text());
    const out = await res.json();
    status(`보냄: ${out.files.length}개 파일 → ${out.dir}`);
    return out;
  } catch (e) {
    status('실패: ' + e.message);
    throw e;
  }
}
// 셀프리뷰 캡처: 현재 그림(또는 라인업 전체)을 고해상도 PNG로 snaps/<name>.png 저장
async function snap(name, scale = 2) {
  const items = state.sheet ? sheetItems : state.lineup && lineupItems.length ? lineupItems : [{ host }];
  const imgs = [];
  for (const { host: h } of items) { // 순차 + onload (백그라운드 탭에서 병렬 decode()가 멈추는 경우가 있음)
    const src = await svgToPng(exportBaked(h, fxDefs()), scale);
    imgs.push(await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }));
  }
  const cols = Math.min(state.sheet ? 5 : 4, imgs.length), cw = Math.max(...imgs.map(i => i.width)), ch = Math.max(...imgs.map(i => i.height));
  const c = document.createElement('canvas'); c.width = cw * cols; c.height = ch * Math.ceil(imgs.length / cols);
  const g = c.getContext('2d');
  g.fillStyle = styles[state.style].background.page; // 계산값은 배경 전환(transition) 중간색일 수 있음
  g.fillRect(0, 0, c.width, c.height);
  if (state.sheet) items.forEach((it, k) => { g.fillStyle = it.style.background.page; g.fillRect((k % cols) * cw, Math.floor(k / cols) * ch, cw, ch); });
  imgs.forEach((im, k) => g.drawImage(im, (k % cols) * cw + (cw - im.width) / 2, Math.floor(k / cols) * ch + (ch - im.height) / 2));
  const res = await fetch(`/api/snap/${name}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ png: c.toDataURL('image/png').split(',')[1] }) });
  return (await res.json()).file;
}
window.styleLab = { sendToGodot, snap, state }; // 자동화(Claude)용

function syncUrl() {
  const p = new URLSearchParams({ art: state.art, style: state.style });
  if (state.mode !== 'idle') p.set('mode', state.mode);
  if (!state.animate) p.set('static', '1');
  if (state.lineup) p.set('lineup', '1');
  if (state.sheet) p.set('sheet', '1');
  if (state.seed !== 7) p.set('seed', state.seed);
  history.replaceState(null, '', '?' + p);
}

// 크기 의존 UI(간판, 카드, 나무 버튼, 키트) 다시 그리기
function drawUi() {
  const sign = $('sign');
  sign.querySelector('.bg').innerHTML = woodPlank({ w: sign.clientWidth, h: sign.clientHeight, seed: 3, broken: 'right' });
  const card = $('info'), cw = card.clientWidth + 20, ch = card.clientHeight + 20;
  card.querySelector('.bg').innerHTML = inkCard({ w: cw, h: ch, seed: state.seed });
  ['bMode', 'bAnim', 'bLineup', 'bSheet', 'bGodot', 'bSvg', 'bPng', 'bUi'].forEach((id, i) => {
    $(id).querySelector('.bg').innerHTML = woodPlank({ w: 116, h: 46, seed: 11 + i, broken: i % 2 ? 'left' : 'right' });
  });
  $('seedVal').textContent = state.seed;

  const s = state.seed, items = [
    [woodPlank({ w: 300, h: 90, seed: s, broken: 'right' }), `woodPlank({seed:${s}, broken:'right'})`],
    [woodPlank({ w: 300, h: 70, seed: s + 1, broken: 'both', wood: '#a7703f' }), `woodPlank({seed:${s + 1}, broken:'both'})`],
    [brushStroke({ w: 260, h: 70, seed: s, color: 'var(--accent)' }), `brushStroke({seed:${s}})`],
    [inkCard({ w: 280, h: 110, seed: s }), `inkCard({seed:${s}})`],
    [`<svg viewBox="0 0 280 110" aria-hidden="true" style="overflow:visible">${tornPaper({ w: 280, h: 110, seed: s + 2 })}</svg>`, `tornPaper({seed:${s + 2}})`],
    [inkSplash({ w: 220, h: 110, seed: s }), `inkSplash({seed:${s}})`],
  ];
  $('kit').innerHTML = items.map(([svg, code]) => `<div class="kit-item"><div class="demo">${svg}</div><code>${code}</code></div>`).join('');
}

init().catch(e => { document.body.insertAdjacentHTML('afterbegin', `<pre style="color:#b00">${e.message}</pre>`); console.error(e); });
