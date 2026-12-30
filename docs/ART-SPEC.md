# 그림 작성 규격 (ART-SPEC)

Style Lab의 모든 그림은 이 규격을 따른다. 이 규격 덕분에 **한 번 그린 그림이 모든 스타일로 바뀌고, 애니메이션이 붙고, 같은 캐릭터를 계속 같은 모습으로 다시 그릴 수 있다.**

게임 비유:
| Style Lab | 게임 엔진 |
|---|---|
| `art/<id>.svg` | 메시 (형태만, 색 하드코딩 없음) |
| 팔레트 역할 클래스 `f-fur` | 머티리얼 슬롯 |
| `styles/<id>.json` 스타일 카드 | 머티리얼 인스턴스 파라미터 + 포스트프로세스 |
| `data-bone="head"` | 본 / 소켓 |
| `art/<id>.json`의 `anims` | 애니메이션 블루프린트 (idle 상태) |
| `react` | 원샷 몽타주 |

## 1. 파일 한 쌍

그림 하나 = `art/<id>.svg` + `art/<id>.json`, 그리고 `art/index.json`에 `{ "id", "name" }`으로 등록.
git에 올리지 않을 그림(특정 게임용 등)은 `art/index.local.json`에 등록한다. 뷰어는 두 목록을 합쳐서 보여준다.

### `<id>.json`
```jsonc
{
  "id": "cat-barista", "name": "고양이 바리스타",
  "type": "character",              // character | prop | scene | icon
  "palette": { "fur": "#f8e7cf", ... },   // 역할명 → 기본색 (스타일 카드가 이걸 변환)
  "proportion": "2.2등신 ...",       // 캐릭터: 비율 메모 (다시 그릴 때 기준)
  "checklist": ["오른쪽 귀에 주황 얼룩", ...],  // 캐릭터: 일관성 체크 항목 (셀프리뷰 기준)
  "bones": { "head": { "pivot": "50% 95%" } }, // 본별 회전/스케일 기준점 (요소 bbox 기준 %)
  "anims": { "idle": { "head": "sl-bob 2.6s ease-in-out infinite" } }, // lib/anims.js 프리셋
  "react": { "bone": "root", "anim": "sl-hop .55s ease-out", "particle": "heart", "count": 3, "origin": [180,110] }
}
```

## 2. SVG 규칙

- 루트: `<svg xmlns viewBox="0 0 W H">` — width/height 속성 없음. 캐릭터 기본 360×380.
- **id는 그림 id 약어 접두사** (`cb-head`) — 여러 그림이 한 페이지에 있어도 충돌 없게.
- 레이어 순서: `data-layer="bg"` → `data-bone="root"` 안에 `<g class="art">`(본체) + `<g data-layer="fx">`(파티클 자리) → `.papertex`(종이 질감).
- 스타일 필터는 `.art` 그룹에 자동 적용됨. 배경은 필터 밖.

### 색칠 — 하드코딩 금지
| 클래스 | 의미 |
|---|---|
| `f-<역할>` | 채움 = 팔레트 색 (스타일 변환 후) |
| `s-<역할>` | 그림자 채움 = 스타일 카드의 shade 변환 적용색 |
| `s2-<역할>` | 2단 그림자 (더 깊은 곳: 접힌 주름, 앞머리 바로 아래, 겹친 부위 밑) |
| `h-<역할>` | 하이라이트 (튀어나온 곳: 어깨, 주둥이, 화분 왼쪽) |
| `k-<역할>` / `ks-<역할>` / `ks2-<역할>` | 선 색을 팔레트 색 / 그림자색 / 2단 그림자색으로 |
| `strand` + `ks-<역할>` | 털결·머리카락 결 선 (가늘고 그림자색). 다발마다 가운데 1개, 가장자리 1~2개 |
| `soft` (그룹) | 안에 든 그림자 도형 경계를 흐림 — 스타일 카드 `shade.soft: true`일 때만 작동 |
| `o` | 외곽선 (스타일의 선 색·굵기·투명도) |
| `ln` | 내부 디테일 선 (외곽선의 0.6배, 채움 없음) |
| `f-line` | 선 색으로 채움 (눈동자, 코 등) |
| `tube-o` + `tube-i` | 두께 있는 선형 부위(꼬리, 팔): 같은 d를 두 번, `tube-i`에 `style="--tc:var(--fur)"` |
| `bg-blob` | 스타일의 배경 덩어리 색 |

예외적으로 하드코딩 허용: 눈 하이라이트 `#fff`, 바닥 그림자 `#000 opacity .12`.

### 셀 셰이딩 패턴
채움 도형 → `clipPath`(같은 형태) 안에 `s-<역할>` 그림자 도형 → 맨 위에 같은 형태를 `fill="none" class="o"`로 외곽선. 형태는 `<defs>`의 `clipPath` 안에 id로 한 번만 정의하고 `<use href>`로 재사용.
빛은 기본 **왼쪽 위** → 그림자는 오른쪽 아래.
디테일을 올릴 때 순서: `s-` 큰 덩어리 → `s2-` 깊은 곳 → `h-` 튀어나온 곳 → `strand` 결. 그림자 도형들은 `<g class="soft">`로 묶는다.

### 본(리깅)
- 움직일 부위를 `<g data-bone="이름">`으로 감싼다. 중첩 가능 (`head` 안에 `eyes`, `sprout`).
- 같은 애니를 시차를 두고 여러 요소에: 각 요소에 같은 `data-bone` + `data-delay=".8s"`.
- 기준점은 json `bones.<이름>.pivot` (`"50% 100%"` = 발밑 중앙).
- **본 그룹(`data-bone`)에 `transform` 속성 금지** — CSS 애니가 덮어써서 위치가 튄다. 옮겨야 하면 안쪽 요소에 transform.
- 애니 세트는 모드별: `anims.idle`(대기), `anims.work`(작업). 없는 본/모드는 정지 자세.
- 새 애니 프리셋은 `lib/anims.js`의 `PRESETS`에 `sl-` 접두사로 추가 (뷰어 CSS와 Godot 애니가 둘 다 여기서 생성됨).
- `<defs>` 안 도형에는 클래스를 달지 않는다. 색은 그것을 쓰는 `<use class="f-…">`에서 상속받게 (내보내기 호환).

## 3. 스타일 카드 (`styles/<id>.json`)
```jsonc
{
  "id", "name", "description", "source",
  "line":   { "color", "width"(px, 캐릭터 높이≈290 기준), "opacity", "inner"?: 내부 선 굵기 배율(기본 .6), "brush"?, "self"? },
  "shape"?:  { "facet" | "eyeGrid" }, "render"?: "...", "renderOpts"?, "crisp"?: true,   // ↓ 3-1 참고
  "palette":{ "hue", "saturation", "lightness", "contrast"?, "mix"?: {"color","amount"}, "keep"?: ["역할"] },
  "shade":  { "hue", "saturation", "lightness", "soft"?: true },   // palette 변환 결과에서 한 번 더
  // line에 추가 가능: "outline": 0 (외곽선만 숨김, 내부 선은 유지), "fill": "#색" (눈동자 등 f-line 채움색), "dash": "6 5" (점선 땀)
  // "render" + "renderOpts" → lib/fillgen.js가 도형마다 실제 획을 생성 (종류는 3-1).
  //   균일 패턴·노이즈를 덮으면 'AI/필터 티'가 나므로 손 재료 스타일은 이 방식으로. 지름 minSize 미만 조각은 단색 유지
  // palette에 "inks": [별색…], "paper", "density" → 리소그래프식으로 가장 가까운 잉크 농도로 변환
  //   "white": 무채색에 가까운 밝은 색을 이 색으로. "whiteCream": 크림색 계열만 그 기준을 넓힘 (기본 12)
  // "elementFilter": "cut" → 도형마다 필터(종이 오리기 그림자), "clay" → 도형마다 조명 입체(클레이).
  //   clay는 clipPath 안 조각(그림자·무늬)엔 필터를 안 걸고 80% 불투명으로 → 아래 몸통 조명이 비침
  // "neon": { "fill", "shade", "light", "opaque" } → 네온 와이어프레임: 채움 도형마다 자기 색(하이라이트색) 발광선 + 옅은 채움.
  //   opaque면 채움을 배경색 쪽으로 섞은 불투명색(뒤 부위 안 비침). 외곽선 전용 복제(.o + fill=none)는 숨겨지므로 독립 선은 .ln(+k-역할)로
  "shade2"?:    { ... },   // shade 결과에서 한 번 더 (없으면 shade 재적용)
  "highlight"?: { ... },   // 기본 lightness +8
  "filter": "none" | lib/filters.svg의 f- 뒤 이름,
  "paper":  { "texture": 0~1 },
  "background": { "page", "blob" },
  "ui":     { "accent", "ink", "paper", "motif": "wood|brush|paper|ink" },
  "rules":  ["그릴 때 지킬 규칙 (사람/Claude가 읽음)"]
}
```
새 필터가 필요하면 `lib/filters.svg`에 `f-<이름>`으로 추가.

### 3-1. 풍을 가르는 축 (색만 바꾸면 다 같은 그림으로 보인다)
| 축 | 카드 필드 | 하는 일 | 쓰는 카드 |
|---|---|---|---|
| 선 강약 | `line.brush: { min, max, dir, noise, taper }` | 굵기 배율이 min~max로 변함. dir=빛 반대쪽이 굵어지는 정도, noise=흔들림, taper=열린 선 끝이 뾰족해지는 길이(굵기의 배수) | manga, popart, sumi, woodcut, oil, aquarelle |
| 선 색 | `line.self: { hue, saturation, lightness }` | 외곽선을 한 색이 아니라 면마다 자기 색을 어둡게 한 색으로 | glossy |
| 형태 | `shape.facet: px` | 곡선을 직선으로 깎음 (클수록 각짐). 눈은 제외 | lowpoly, woodcut |
| 형태 | `shape.eyeGrid: px` | 눈의 타원·원을 격자에 맞춘 네모로 | pixel |
| 채색 | `render` | 아래 표 | |
| 화소 | `crisp: true` | 계단 현상 유지. PNG·시트도 '가장 가까운 점'으로 확대·축소 | pixel |

| `render` | 결과 | `renderOpts` |
|---|---|---|
| `stitch` / `scribble` | 자수 땀 / 크레용 칠 | row, len, gap, bend / row, width, amp |
| `tone` | 망점. `mono`(점 색)가 있으면 흑백 스크린톤, 없으면 팝아트 점 | gap, mono, paper, white, black |
| `paint` | 유화 붓 자국 | width, len, density, contrast |
| `glass` | 유리 조각 + 납선 | cell, lead, leadWidth |
| `lowpoly` | 삼각형 면 | cell, contrast |
| `carve` | 목판 칼자국 | ink, gap, width, angle, reach |
| `gel` | 그라데이션 + 윗면 광택 | — |
| `wash` | 겹친 물감 층 (수채·수묵) | strength, loose, off, core, mid, rim |

공통 `minSize`: 지름이 이보다 작은 조각은 단색 유지. 생성은 도형 순서로 시드가 고정돼 매번 같은 그림이 나온다.
- 획은 `f-`/`s-`/`h-` 도형에만 생긴다. **꼬리·팔 같은 `tube` 선은 단색으로 남으므로**, 질감이 중요하면 닫힌 도형으로 그릴 것.
- `.art` 밖(배경 덩어리, 배경 소품)은 필터·획을 받지 않는다.
- 외곽선이 없는 풍(oil, lowpoly)은 이웃 부위의 명도 차이로만 구분된다. 색이 같은 부위끼리 붙이지 말 것.
- 획이 많은 유화·로우폴리는 뷰어 애니가 느리다(복잡한 그림은 10fps 아래). PNG로 구워 쓰는 Godot·시트에는 영향 없음.

해칭 스타일(`shade.hatch: true`, 예: drawing): `s-`/`s2-` 채움이 '그림자색 + 연필 빗금' 패턴으로 바뀐다(그림 안 `<defs data-sl-gen>`에 자동 생성).
빗금이 보이려면 그림자 도형을 너무 작게 잡지 말 것.

## 4. 검증
뷰어 URL: `http://localhost:5970/?art=<id>&style=<id>&static=1` (static=1 = 애니 정지, 스크린샷 비교용)
고해상도 셀프리뷰: 페이지에서 `await styleLab.snap('<이름>', 1.5)` → `snaps/<이름>.png` 를 Read로 확인 (`lineup=1`이면 전체 격자).
**스타일 비교**: `&sheet=1` = 지금 그림 × 모든 스타일 (정지, 누르면 그 스타일로). 새 스타일 카드는 여기서 기존 카드와 확실히 달라 보이는지 확인.
브라우저 패널 스크린샷은 작게 나와 질감 판단이 어려우니 snap을 쓸 것.

## 5. 귀여운 캐릭터 원칙
- 파츠는 적게: 몸 1 + 특징 소품 1~3 + 눈. 본 6개 안팎
- 팔다리·날개·지느러미·꼬리는 짧게. 아래로 늘어뜨린 꼬리는 다리처럼 보이므로 옆으로 뻗을 것
- 같은 얼굴 키트(세로 타원 눈 + 하이라이트 1, 볼터치, 작은 입)로 가족처럼 보이게 — 단, 성격에 따라 눈 모양은 바꿔도 됨(찡그린 웃음, 반쯤 감은 눈, 치켜올린 눈썹)
- **'AI 그림 티' 피하기 (사용자 피드백)**: 정원(正圓) 몸 + 좌우대칭 부속 조합 금지. 대신
  - 실루엣에 방향성: 기울기, 한쪽으로 쏠림, 뾰족한 끝 하나 (예: 앞으로 기운 불꽃 물방울, 머리→꼬리가 한 획인 돌풍)
  - 반복 요소는 불규칙하게 (꽃잎 길이·간격 제각각)
  - 부속은 비대칭으로 (한쪽 잎만 듦, 날개는 한쪽만 보임, 넥타이 살짝 비뚤게)
  - 얼굴을 정중앙에 두지 말 것 (원판 안에서 치우침, 옆얼굴)

## 6. 내보내기 / 다른 도구로
- 뷰어의 **SVG 내보내기** = 현재 스타일을 속성으로 구운 독립 SVG (CSS 변수·클래스 없음, 쓰인 필터만 포함).
- **Godot 4** (뷰어의 **Godot로 보내기**): 본마다 Node2D + 자식 `Anim`(AnimationPlayer, idle/work), 본의 자기 그림은
  자식 본 사이사이로 잘라 PNG(2배 해상도)로 구움 → 그리기 순서·스타일 필터까지 그대로. 반응 연출은 `React` 래퍼 + `ReactPlayer`.
  루트 스크립트 `res://stylelab/rig.gd`: `set_mode("work")`, `react()`. data-delay는 위상(metadata/phase_<모드>)으로 재현.
- **Rive**: 구운 SVG를 가져와 본 그룹 단위로 리깅.
- **Flutter**: `flutter_svg`는 SVG 필터(번짐·떨림·종이) 미지원 → 툰 스타일만 그대로. 다른 스타일은 PNG로 쓰거나 셰이더로 재구현.
