# UI 테마 카드 규격 (ui/themes/<id>.json)

같은 부품 목록(버튼·카드·패널·게이지·리본·조이스틱 등 125개 + 아이콘 12개 + 바탕)을 테마 카드만 갈아끼워 다른 느낌으로 뽑는다.
부품 = 메시, 테마 카드 = 머티리얼 인스턴스. 단, 색뿐 아니라 **형태·재질·테두리·장식**까지 파라미터다.

- 보기: `http://localhost:5970/ui/themes.html?theme=<id>` / 전부 비교 `?sheet=1`
- 뽑기: 화면의 **PNG 묶음 내보내기** → `export/ui/<id>/` (PNG + `ui_slices.json` + `README.txt`). 자동화: `await uiThemes.exportPack()`
- 새 테마: 느낌이 가장 가까운 카드를 복사 → `index.json`에 id 추가 → 새로고침. 코드는 고칠 필요 없음

## 느낌을 바꾸는 축
색만 바꾸면 "같은 UI의 색 변형"으로 보인다. **shape · material · edge 중 최소 둘**을 기존 테마와 다르게 고르고, 글꼴과 `art`(아이콘 그림체)를 맞춘다.

| 키 | 고를 수 있는 값 |
|---|---|
| `shape` 형태 | round, squircle(말랑), cut(모따기, `cut:[왼위,오위,오아래,왼아래]` 배율), notch(안으로 파임), pixel(계단), quad(삐뚤한 칸), slant(기울임), rough(손으로 자른, `wob` 흔들림), plank(널빤지), stone(깨진 돌), brush(붓 한 획) |
| `material` 재질 | flat(`grad`), plastic, jelly, wood, metal, stone, paper(`age` 바랜 색, `ageK`, `fiber`), felt, enamel(칠보), pixel, glass(`alpha`), ink, halftone(망점) |
| `edge` 테두리 | none, outline(`inner:[간격,굵기,색,불투명도]` 안쪽 줄), bevel(`bevel` 굵기, `bevelK`), gilt(금선), glow(네온), stitch(바늘땀, `thread`), inkline(붓선) |
| `frame` 액자 | `["gold"·"silver"·"white"·색, 두께]` |
| `deco` 장식 | net, nails, bolts, hazard(안전 빗금), gems, flourish(덩굴), ticks(꺾쇠·눈금), runes, moss, seal(낙관), splat(먹 튐), zip(집중선), buttons(단추) |
| 두께·그림자 | `lip`(아래 두께), `r`(모서리), `lw`(선 굵기), `shadow`: soft(`sh:[내림,번짐,진하기]`)·hard(어긋난 그림자)·none, `sunk`(파인 정도) |
| 선 색 `line` | 색 이름·색값, `"self"`(자기 색을 어둡게, `lineK`), `"col"`(자기 색을 밝게) |

`base` = 모든 부품 공통. `roles` = 부품별 덮어쓰기:
button, button.s, button.neutral, free, tab(tab.on/tab.off), round(round.knob), card, panel, panel_dark, head, chip, title, tag, dot, slot, bubble, track, fill, ribbon, joybase.
우선순위: 엔진 기본 < `base` < 부품 기본(색·모서리) < `roles` < 부품 고정값.

## 나머지 키
- `colors`: primary, accent, neutral, danger, good, gold, sky, coral, violet, paper(패널), night(어두운 패널), track, slot, line, deep(그늘 색), off(비활성). 부품은 색 이름이 아니라 **역할 이름**으로 저장돼서 게임 쪽 코드를 고치지 않고 테마를 바꿀 수 있다
- `text`: 역할별 `[글자색, 외곽선색]` (외곽선 생략 가능), `font`: title/body/titleWeight/weight/titleK(크기 보정)/css(웹폰트 주소)
- `art`: 아이콘과 캐릭터에 쓸 그림 스타일 id (`styles/`). `icon`: sticker(흰 테두리 두께), line(선 색), lineK(굵기 배율), style(스타일 카드 값 덮어쓰기)
- `ribbon`: curved, strap, brush, bang / `ribbonTrim`, `ribbonLine`, `ribbonEdge:false`, `ribbonDeco`, `ribbonR`
- 카드 그림 칸: `pattern`(none, arcs, rays, dots, checker, gingham, grid, bubbles, planks, bricks, hills, plates, damask, blobs), `patternK` 크기, `patternA` 진하기, `cardShape`, `cardLine`, `cardLw`, `cardLite`, `cardDark`, `cardGap`, `glassCard`
- `head: "sign"` 제목을 간판처럼 걸침, `headDeco`, `headLine` / `bar.gap` 게이지 안쪽 틈 / `sym` 기호 선(w, cap, join)
- `bg`: from, to, layers `[[무늬, 크기, 진하기]…]`, glow, glowK, vignette
- `px: 4` 도트로 뽑기 (부품 크기·여백이 모두 4의 배수여야 함), `tile: true` 가운데를 늘리지 않고 반복

## 9-슬라이스 규칙 (엔진에 새 재질·장식을 더할 때)
1. 가운데 띠(가로 8, `tile`이면 24)만 늘어난다. 무늬는 모서리 구역에만: 가로 `c.zone(난수)`, 세로 `c.zoneY(난수)`, 가로줄 무늬는 `c.free(y)`일 때만
2. 세로로도 늘리는 부품(`P.xy`)에는 전체 높이에 걸친 줄무늬를 넣지 않는다
3. 크기는 4의 배수. 내보내기 배율 1.5에서 정수가 되고 도트 격자에도 맞는다
4. 미리보기 화면은 내보낼 PNG를 실제로 늘려 조립한 것. 콘솔에 "최소 크기보다 작아" 경고가 나오면 배치를 키운다

## 확인
렌더해서 보고 → 늘린 상태(큰 패널, 긴 버튼)를 보고 → Godot 등 엔진에서 한 번 확인. 글자는 부품에 굽지 않는다.
