// 애니메이션 프리셋 — 단일 원본. 뷰어(CSS @keyframes)와 Godot(Animation 트랙) 양쪽이 이걸로 생성된다.
// 키: t(0~1 진행률), x/y(이동 px), r(회전 deg), sx/sy(스케일), a(투명도).
// 생략한 값은 기본(0, 1). 'a'를 쓰는 프리셋은 모든 키에 a를 적는다.
// 그림 json의 anims: { "<모드>": { "<본>": "sl-이름 시간 이징 반복" } } — 모드는 idle(대기), work(작업) 등.

export const PRESETS = {
  'sl-breathe':  [{ t: 0 }, { t: .5, sx: 1.025, sy: .975 }, { t: 1 }],
  'sl-bob':      [{ t: 0 }, { t: .5, y: 3, r: -1.5 }, { t: 1 }],
  'sl-float':    [{ t: 0 }, { t: .5, y: -6 }, { t: 1 }],
  'sl-drift':    [{ t: 0 }, { t: .5, x: 10 }, { t: 1 }],
  'sl-sway':     [{ t: 0 }, { t: .5, r: -12 }, { t: 1 }],
  'sl-swing':    [{ t: 0, r: -8 }, { t: .5, r: 10 }, { t: 1, r: -8 }],
  'sl-ear':      [{ t: 0, r: -3 }, { t: .5, r: 4 }, { t: 1, r: -3 }],
  'sl-wiggle':   [{ t: 0 }, { t: .25, r: -4 }, { t: .75, r: 4 }, { t: 1 }],
  'sl-wave':     [{ t: 0 }, { t: .25, r: -25 }, { t: .5 }, { t: .75, r: -25 }, { t: 1 }],
  'sl-flapL':    [{ t: 0 }, { t: .5, r: 22 }, { t: 1 }],   // 왼쪽 날개/지느러미: 끝이 위로
  'sl-flapR':    [{ t: 0 }, { t: .5, r: -22 }, { t: 1 }],  // 오른쪽
  'sl-blink':    [{ t: 0 }, { t: .9 }, { t: .93, sy: .1 }, { t: .96 }, { t: 1 }],
  'sl-squash':   [{ t: 0 }, { t: .3, sx: 1.12, sy: .88 }, { t: .6, sx: .94, sy: 1.08, y: -6 }, { t: 1 }],
  'sl-pulse':    [{ t: 0 }, { t: .5, sx: 1.08, sy: 1.08 }, { t: 1 }],
  'sl-spin':     [{ t: 0, r: 0 }, { t: 1, r: 360 }],
  'sl-dash':     [{ t: 0 }, { t: .35, x: 8, r: 6 }, { t: .7, x: -2, r: -2 }, { t: 1 }],
  'sl-shake':    [{ t: 0 }, { t: .2, x: -2 }, { t: .4, x: 2 }, { t: .6, x: -2 }, { t: .8, x: 2 }, { t: 1 }],
  'sl-steam':    [{ t: 0, a: 0, y: 4 }, { t: .3, a: .8, y: -3.8 }, { t: 1, a: 0, y: -22 }],
  'sl-fall':     [{ t: 0, a: 0, y: -4 }, { t: .2, a: 1, y: 2 }, { t: 1, a: 0, y: 30 }],
  'sl-flash':    [{ t: 0, a: 1 }, { t: .1, a: .2 }, { t: .2, a: 1 }, { t: .3, a: .3 }, { t: .4, a: 1 }, { t: 1, a: 1 }],
  'sl-hop':      [{ t: 0, sx: 1.08, sy: .9 }, { t: .4, y: -26, sx: .95, sy: 1.06 }, { t: .75, sx: 1.06, sy: .94 }, { t: 1 }],
  'sl-particle': [{ t: 0, a: 0, sx: .4, sy: .4 }, { t: .2, a: 1, y: -10, sx: 1.1, sy: 1.1 }, { t: 1, a: 0, y: -70, sx: .9, sy: .9 }],
};

export const key = k => ({ x: 0, y: 0, r: 0, sx: 1, sy: 1, a: 1, ...k });
export const usesAlpha = name => PRESETS[name].some(k => 'a' in k);

// "sl-bob 2.6s ease-in-out infinite" → { name, dur, ease, loop }
export function parseSpec(spec) {
  const parts = spec.trim().split(/\s+/);
  const dur = parseFloat(parts.find(p => /^[\d.]+m?s$/.test(p)) || '1s') * (/\dms$/.test(spec) ? .001 : 1);
  const ease = parts.find(p => /^(linear|ease|ease-in|ease-out|ease-in-out)$/.test(p)) || 'ease';
  return { name: parts[0], dur, ease, loop: parts.includes('infinite') };
}

// 뷰어용 CSS 생성
export function presetsCss() {
  return Object.entries(PRESETS).map(([name, keys]) => {
    const alpha = usesAlpha(name);
    const frames = keys.map(k0 => {
      const k = key(k0);
      return `${+(k.t * 100).toFixed(2)}%{transform:translate(${k.x}px,${k.y}px) rotate(${k.r}deg) scale(${k.sx},${k.sy})${alpha ? `;opacity:${k.a}` : ''}}`;
    }).join('');
    return `@keyframes ${name}{${frames}}`;
  }).join('\n');
}
