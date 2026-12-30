// UI용 물건 아이콘. 그림 규격(docs/ART-SPEC.md)의 역할 클래스로 그려서 그림 스타일 25종이 그대로 먹는다.
//   → UI 테마 카드의 "art" 값(스타일 id)만 바꾸면 버튼과 아이콘의 그림체가 같이 바뀐다.
// 화면에서 작게 쓰므로 좌표를 132×132로 작게 잡아 선이 상대적으로 굵게 나오게 했다. 빛은 왼쪽 위.
import { applyStyle, ensureRoleCss, exportBaked } from './stylelab.js';

export const ICON_PALETTE = { gold: '#ffc83d', gem: '#4fc3ea', red: '#ef5a5a', wood: '#b97a40', steel: '#cdd6e2', paper: '#fff4dc', leaf: '#62bd6a', violet: '#9270e0', leather: '#8a5637', blue: '#4f7fe8' };

// 닫힌 도형 하나: 채움 → 안쪽 그림자·빛 → 외곽선 (ART-SPEC 셀 셰이딩 순서)
const P = (d, role, inside = '') => ({ d, role, inside });
const s = (d, r) => `<path d="${d}" class="s-${r}"/>`, h = (d, r) => `<path d="${d}" class="h-${r}"/>`, f = (d, r) => `<path d="${d}" class="f-${r}"/>`, ln = d => `<path d="${d}" class="ln"/>`;
const C = (x, y, r) => `M${x - r},${y}A${r},${r} 0 1 1 ${x + r},${y}A${r},${r} 0 1 1 ${x - r},${y}Z`;
const star = (x, y, r, q = .5, a0 = -Math.PI / 2) => 'M' + [...Array(10)].map((_, i) => { const a = a0 + i * Math.PI / 5, k = i % 2 ? r * q : r; return `${(x + Math.cos(a) * k).toFixed(1)},${(y + Math.sin(a) * k).toFixed(1)}`; }).join('L') + 'Z';

const ICONS = {
  coin: [P(C(66, 66, 52), 'gold', s('M30,104C76,104 104,70 100,22L130,30V130H30Z', 'gold') + `<circle cx="66" cy="66" r="37" class="ln"/>`), P(star(66, 67, 25, .5), 'paper', s(`M66,67L92,58L84,96L60,92Z`, 'paper'))],
  gem: [P('M36,24H96L122,56L66,120L10,56Z', 'gem', h('M36,24H66L46,56H10Z', 'gem') + s('M86,56H122L66,120Z', 'gem') + ln('M10,56H122M36,24L46,56L66,120L86,56L96,24M46,56L66,24L86,56'))],
  heart: [P('M66,116C22,84 9,62 13,42C18,16 50,12 66,38C82,12 114,16 119,42C123,62 110,84 66,116Z', 'red', s('M64,120C100,92 112,66 104,26L134,30V120Z', 'red') + h('M27,48C27,36 34,29 43,29C37,35 34,42 34,52C30,55 27,53 27,48Z', 'red'))],
  star: [P('M66,12L82,46L120,50L92,76L100,114L66,95L32,114L40,76L12,50L50,46Z', 'gold', s('M66,95L92,76L120,50L124,120H60Z', 'gold') + h('M63,28L53,51L30,54L42,60L58,55L64,40Z', 'gold'))],
  energy: [P('M80,8L24,74H60L46,126L110,54H72Z', 'gold', s('M72,54H110L46,126L60,74L84,70Z', 'gold') + h('M74,22L42,62H52L72,38Z', 'gold'))],
  potion: [P('M50,46H82L108,86C122,110 108,122 92,122H40C24,122 10,110 24,86Z', 'steel', f('M20,84C40,76 58,94 80,86C94,81 104,82 114,88L120,130H10Z', 'red') + s('M86,84C104,80 116,96 104,124H70C92,116 94,100 86,84Z', 'red') + `<circle cx="50" cy="102" r="6" class="h-red"/><circle cx="68" cy="110" r="3.500" class="h-red"/>`), P('M50,24H82V48H50Z', 'steel', s('M70,24H84V48H70Z', 'steel')), P('M46,10H86V27H46Z', 'wood', s('M68,10H88V28H68Z', 'wood'))],
  sword: [P('M118,8L123,42L62,99L33,70L90,10Z', 'steel', s('M118,14L48,85L62,100L126,42Z', 'steel') + ln('M112,20L52,80')), P('M20,66L34,57L75,98L66,112Z', 'gold', s('M44,80L75,98L66,112Z', 'gold')), P('M34,80L52,98L26,122L10,106Z', 'leather', s('M43,89L52,98L26,122L18,114Z', 'leather'))],
  shield: [P('M66,10C82,20 100,24 116,22C120,72 104,104 66,124C28,104 12,72 16,22C32,24 50,20 66,10Z', 'steel'), P('M66,26C78,33 90,36 102,36C103,72 92,94 66,108C40,94 29,72 30,36C42,36 54,33 66,26Z', 'blue', s('M66,20H120V120H66Z', 'blue')), P(star(66, 66, 21, .5), 'gold')],
  chest: [P('M14,58C14,28 28,20 44,20H88C104,20 118,28 118,58Z', 'wood', s('M84,14C100,28 104,44 104,62H124V14Z', 'wood') + ln('M40,20C34,30 32,44 32,58M92,20C98,30 100,44 100,58')), P('M14,58H118V112H14Z', 'wood', s('M96,54H122V116H96Z', 'wood') + s('M10,98H122V116H10Z', 'wood') + ln('M32,58V112M100,58V112')), P('M50,48H82V80C82,88 50,88 50,80Z', 'gold', s('M70,44H86V90H70Z', 'gold')), P(C(66, 65, 5.5), 'leather')],
  mail: [P('M12,30H120V104H12Z', 'paper', s('M12,104L52,66H80L120,104Z', 'paper')), P('M12,30H120L66,78Z', 'paper', s('M70,30H124L66,80Z', 'paper')), P(C(66, 74, 15), 'red', s('M66,92C80,90 82,76 76,60H90V94Z', 'red'))],
  book: [P('M24,16H100C108,16 112,20 112,28V116H32C22,116 18,110 18,102V24C18,18 20,16 24,16Z', 'violet', s('M96,10H116V120H96Z', 'violet') + s('M14,98H116V120H14Z', 'violet')), P('M30,100H112V114H32C22,114 22,100 30,100Z', 'paper', ln('M32,107H110')), P(star(68, 56, 24, .5), 'gold', s('M68,56L92,48L84,84L62,78Z', 'gold')), P('M36,10H52V44L44,37L36,44Z', 'red')],
  trophy: [P('M36,28H14C12,56 24,70 44,72L42,60C30,58 25,50 25,39H37ZM96,28H118C120,56 108,70 88,72L90,60C102,58 107,50 107,39H95Z', 'gold', s('M96,20H124V80H86Z', 'gold')), P('M56,80H76V100H56Z', 'gold', s('M66,80H78V102H66Z', 'gold')), P('M32,14H100C102,54 92,86 66,88C40,86 30,54 32,14Z', 'gold', s('M82,10C88,44 80,74 58,92H110V10Z', 'gold') + h('M41,24H50C49,44 52,56 57,66C44,58 40,42 41,24Z', 'gold')), P('M36,98H96L102,120H30Z', 'wood', s('M72,94H106V124H72Z', 'wood'))],
};
export const ICON_IDS = Object.keys(ICONS);

export function iconSvg(id) {
  const parts = ICONS[id];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 132 132"><defs>${parts.map((p, i) => `<clipPath id="ic-${id}-${i}"><path d="${p.d}"/></clipPath>`).join('')}</defs><g data-bone="root"><g class="art">${parts.map((p, i) => `<path d="${p.d}" class="f-${p.role}"/>${p.inside ? `<g clip-path="url(#ic-${id}-${i})">${p.inside}</g>` : ''}<path d="${p.d}" class="o" fill="none"/>`).join('')}</g></g></svg>`;
}

// 그림 스타일을 입혀 구운 SVG 문자열. host = 화면 밖 작업용 div, defs = lib/filters.svg의 <defs>
export function styledIcon(id, style, host, defs, lineK = 1) {
  ensureRoleCss(Object.keys(ICON_PALETTE)); host.innerHTML = iconSvg(id);
  const svg = host.querySelector('svg');
  applyStyle(svg, { palette: ICON_PALETTE }, lineK === 1 ? style : { ...style, line: { ...style.line, width: style.line.width * lineK } });
  return exportBaked(svg, defs);
}
