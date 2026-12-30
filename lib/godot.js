// Godot 4 내보내기: 그림 1개 → 파트별 PNG + .tscn 씬 (본 = Node2D, 본마다 AnimationPlayer).
//
// 게임 비유: SVG의 data-bone 그룹이 그대로 본 계층이 된다. 각 본의 '자기 그림'은 자식 본 사이사이로
// 잘라서(세그먼트) PNG로 굽기 때문에 SVG의 그리기 순서가 Godot에서도 정확히 유지된다.
// 스타일 필터(수채·먹 등)는 브라우저가 렌더한 PNG에 이미 구워져 있으므로 Godot에서도 같은 모습.
import { PRESETS, key, parseSpec } from './anims.js';
import { exportBaked, svgToPng } from './stylelab.js';

const SKIP_TAGS = new Set(['defs', 'clipPath', 'linearGradient', 'radialGradient', 'filter', 'mask', 'title', 'desc', 'style', 'script']);
const f = n => +(+n).toFixed(3);
const v2 = (x, y) => `Vector2(${f(x)}, ${f(y)})`;

// artDir: 대상 Godot 프로젝트 안의 폴더 (res:// 기준). 파일은 res://<artDir>/<id>/ 에 놓인다.
export async function exportGodot(host, meta, filterDefs, { scale = 2, pad = 16, artDir = 'art' } = {}) {
  // 1) 라이브 DOM ↔ 구운 SVG 매핑용 인덱스
  const live = [host, ...host.querySelectorAll('*')];
  live.forEach((el, i) => el.setAttribute('data-sl-idx', i));
  let bakedRoot;
  try {
    const baked = exportBaked(host, filterDefs);
    bakedRoot = new DOMParser().parseFromString(baked, 'image/svg+xml').documentElement;
  } finally {
    live.forEach(el => el.removeAttribute('data-sl-idx'));
  }
  const idxOf = new Map(live.map((el, i) => [el, String(i)]));

  // 2) 본 트리 + 세그먼트 수집
  const used = new Map();
  const uniq = base => { const n = (used.get(base) || 0) + 1; used.set(base, n); return n === 1 ? base : base + n; };
  const isBone = el => el.hasAttribute('data-bone');
  const skip = el => SKIP_TAGS.has(el.tagName) || el.getAttribute('data-layer') === 'fx';
  // 기준점: 본 자신의 좌표계(getBBox)에서 잡은 뒤 루트 SVG 좌표로 변환 — 회전된 그룹 안의 본도 정확하게
  const rootInv = host.getScreenCTM().inverse();
  const pivotOf = el => {
    const b = el.slBox || el.getBBox(); // slBox = 획을 끼워 넣기 전의 원본 bbox
    const [px, py] = (meta.bones?.[el.dataset.bone]?.pivot || '50% 50%').split(/\s+/).map(s => parseFloat(s) / 100);
    const p = new DOMPoint(b.x + b.width * px, b.y + b.height * py).matrixTransform(el.getScreenCTM()).matrixTransform(rootInv);
    return [p.x, p.y];
  };
  function collect(container, node) {
    let seg = null;
    for (const c of container.children) {
      if (skip(c)) continue;
      if (isBone(c)) { seg = null; node.items.push({ type: 'bone', node: build(c) }); }
      else if (c.querySelector('[data-bone]')) { seg = null; collect(c, node); }
      else if (c.classList.contains('papertex')) { seg = null; node.items.push({ type: 'seg', els: [c], multiply: true }); }
      else { if (!seg) { seg = { type: 'seg', els: [] }; node.items.push(seg); } seg.els.push(c); }
    }
  }
  function build(el) {
    const node = { bone: el.dataset.bone, name: uniq(el.dataset.bone), el, pivot: pivotOf(el), delay: parseFloat(el.dataset.delay || 0), items: [] };
    collect(el, node);
    return node;
  }
  const top = { bone: null, name: '.', el: host, pivot: [0, 0], items: [] };
  collect(host, top);

  // 3) 세그먼트 → PNG
  const inv = host.getScreenCTM().inverse();
  const toSvg = (x, y) => new DOMPoint(x, y).matrixTransform(inv);
  const files = {};
  let imgN = 0;
  async function renderSeg(seg) {
    if (seg.multiply && seg.els.every(el => +getComputedStyle(el).opacity === 0)) return null; // 종이 질감을 안 쓰는 스타일
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const el of seg.els) {
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) continue;
      const a = toSvg(r.left, r.top), b = toSvg(r.right, r.bottom);
      x1 = Math.min(x1, a.x, b.x); y1 = Math.min(y1, a.y, b.y); x2 = Math.max(x2, a.x, b.x); y2 = Math.max(y2, a.y, b.y);
    }
    if (!isFinite(x1)) return null;
    x1 = Math.floor(x1 - pad); y1 = Math.floor(y1 - pad); x2 = Math.ceil(x2 + pad); y2 = Math.ceil(y2 + pad);
    const clone = bakedRoot.cloneNode(true);
    const roots = seg.els.map(el => clone.querySelector(`[data-sl-idx="${idxOf.get(el)}"]`)).filter(Boolean);
    const keep = new Set();
    roots.forEach(r => { for (let p = r.parentElement; p && p !== clone; p = p.parentElement) keep.add(p); });
    for (const e of [...clone.querySelectorAll('*')]) {
      // 분리된 클론이라 isConnected는 항상 false → contains로 '이미 지운 부모 밑인지' 판별
      if (!clone.contains(e) || e.closest('defs')) continue;
      if (keep.has(e) || roots.some(r => r === e || r.contains(e))) continue;
      e.remove();
    }
    const w = x2 - x1, h = y2 - y1;
    // 필터 영역은 '그룹 bbox의 ±10%'라서 작은 파트에선 굵은 선·번짐이 네모나게 잘린다 → 이 파트의 캔버스 전체로 넓힘
    for (const p of keep) {
      const f = clone.querySelector('#' + (p.getAttribute('filter')?.match(/#([\w-]+)/)?.[1] || '_'));
      if (f && !f.hasAttribute('filterUnits')) Object.entries({ filterUnits: 'userSpaceOnUse', x: x1, y: y1, width: w, height: h }).forEach(([k, v]) => f.setAttribute(k, v));
    }
    clone.setAttribute('viewBox', `${x1} ${y1} ${w} ${h}`);
    clone.setAttribute('width', w * scale); clone.setAttribute('height', h * scale);
    let png = await svgToPng(new XMLSerializer().serializeToString(clone), 1);
    if (seg.multiply) png = await onWhite(png);
    const file = `img${imgN++}.png`;
    files[file] = png.split(',')[1];
    return { file, x: x1, y: y1 };
  }

  // Godot의 곱하기 블렌드는 알파를 무시하고 RGB만 곱함 → 투명한 곳(0,0,0,0)이 새까맣게 나온다. 흰 바탕에 합쳐 '곱해도 그대로'로
  async function onWhite(png) {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = png; });
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
    return c.toDataURL('image/png');
  }

  // 4) .tscn 작성
  const ext = [`[ext_resource type="Script" path="res://stylelab/rig.gd" id="rig"]`];
  const subs = [], nodes = [];
  let texN = 0, subN = 0, needMul = false;
  const modes = Object.keys(meta.anims || { idle: {} });
  const [vw, vh] = [host.viewBox.baseVal.width, host.viewBox.baseVal.height];

  nodes.push(`[node name="${meta.id}" type="Node2D"]\nscript = ExtResource("rig")\nsize = ${v2(vw, vh)}\nmodes = PackedStringArray(${modes.map(m => `"${m}"`).join(', ')})`);

  function animRes(name, spec, rest, delay) {
    const id = `a${++subN}`;
    let len = 1, keys = [key({ t: 0 })], tr = 1, loop = 1;
    if (spec) {
      const s = parseSpec(spec);
      const P = PRESETS[s.name];
      if (P) { len = s.dur; keys = P.map(key); loop = s.loop ? 1 : 0; tr = s.ease === 'linear' ? 1 : s.ease === 'ease-out' ? .4 : s.ease === 'ease-in' ? 2.5 : -2; }
    }
    const times = `PackedFloat32Array(${keys.map(k => f(k.t * len)).join(', ')})`;
    const trs = `PackedFloat32Array(${keys.map(() => tr).join(', ')})`;
    const track = (i, prop, vals) => `tracks/${i}/type = "value"\ntracks/${i}/imported = false\ntracks/${i}/enabled = true\ntracks/${i}/path = NodePath(".:${prop}")\ntracks/${i}/interp = 1\ntracks/${i}/loop_wrap = true\ntracks/${i}/keys = {\n"times": ${times},\n"transitions": ${trs},\n"update": 0,\n"values": [${vals.join(', ')}]\n}`;
    subs.push(`[sub_resource type="Animation" id="${id}"]\nresource_name = "${name}"\nlength = ${f(len)}\nloop_mode = ${loop}\n` + [
      track(0, 'position', keys.map(k => v2(rest[0] + k.x, rest[1] + k.y))),
      track(1, 'rotation', keys.map(k => f(k.r * Math.PI / 180))),
      track(2, 'scale', keys.map(k => v2(k.sx, k.sy))),
      track(3, 'modulate', keys.map(k => `Color(1, 1, 1, ${f(k.a)})`)),
    ].join('\n'));
    return id;
  }
  function player(parentPath, name, anims, meta2 = '') {
    const lib = `l${++subN}`;
    subs.push(`[sub_resource type="AnimationLibrary" id="${lib}"]\n_data = {\n${anims.map(([n, id]) => `&"${n}": SubResource("${id}")`).join(',\n')}\n}`);
    nodes.push(`[node name="${name}" type="AnimationPlayer" parent="${parentPath}"]\nlibraries = {\n&"": SubResource("${lib}")\n}${meta2}`);
  }

  async function emit(node, path, parentPivot) {
    const childPath = p => path === '.' ? p : `${path}/${p}`;
    let myPath = path, rest = [0, 0];
    if (node.bone) {
      const pos = [node.pivot[0] - parentPivot[0], node.pivot[1] - parentPivot[1]];
      const reactHere = meta.react?.bone === node.bone && !node.reactDone;
      if (reactHere) {
        node.reactDone = true;
        nodes.push(`[node name="React" type="Node2D" parent="${path}"]\nposition = ${v2(...pos)}`);
        // 반응 연출은 래퍼(React)가 맡는다 → 본 자체의 idle 애니와 같은 속성을 두고 싸우지 않음
        player(childPath('React'), 'ReactPlayer', [['react', animRes('react', meta.react.anim, pos, 0)], ['RESET', animRes('RESET', null, pos, 0)]]);
        path = childPath('React');
        nodes.push(`[node name="${node.name}" type="Node2D" parent="${path}"]`);
        myPath = `${path}/${node.name}`;
      } else {
        nodes.push(`[node name="${node.name}" type="Node2D" parent="${path}"]\nposition = ${v2(...pos)}`);
        myPath = childPath(node.name);
        rest = pos;
      }
      const specs = modes.map(m => meta.anims?.[m]?.[node.bone]);
      if (specs.some(Boolean)) {
        const list = modes.map((m, i) => [m, animRes(m, specs[i], rest, node.delay)]);
        const phases = node.delay ? modes.map(m => `\nmetadata/phase_${m} = ${f(node.delay)}`).join('') : '';
        player(myPath, 'Anim', list, phases);
      }
    }
    const P = node.pivot;
    for (const it of node.items) {
      if (it.type === 'bone') { await emit(it.node, myPath, P); continue; }
      const img = await renderSeg(it);
      if (!img) continue;
      const tid = `t${++texN}`;
      ext.push(`[ext_resource type="Texture2D" path="res://${artDir}/${meta.id}/${img.file}" id="${tid}"]`);
      let s = `[node name="${img.file.replace('.png', '')}" type="Sprite2D" parent="${myPath}"]\ntexture = ExtResource("${tid}")\ncentered = false\nposition = ${v2(img.x - P[0], img.y - P[1])}\nscale = ${v2(1 / scale, 1 / scale)}`;
      if (it.multiply) { needMul = true; s += `\nmaterial = SubResource("mul")`; }
      nodes.push(s);
    }
  }
  await emit(top, '.', [0, 0]);
  if (needMul) subs.unshift(`[sub_resource type="CanvasItemMaterial" id="mul"]\nblend_mode = 3`);

  files[`${meta.id}.tscn`] = btoa(unescape(encodeURIComponent(
    `[gd_scene load_steps=${ext.length + subs.length + 1} format=3]\n\n${ext.join('\n')}\n\n${subs.join('\n\n')}\n\n${nodes.join('\n\n')}\n`)));
  return files;
}
