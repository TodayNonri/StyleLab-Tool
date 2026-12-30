# Style Lab — Claude가 그리는 벡터 일러스트 도구

Claude가 SVG로 그림을 그리고, 스타일(툰/수채화/동화책/먹 …)을 갈아끼우고, 애니메이션을 붙이고, 네모 아닌 게임풍 UI(나무판·붓터치·찢긴 종이·먹물)를 만드는 작업장.

대화는 한국어. 개인 설정과 내 PC 경로, 게임별 작업은 `CLAUDE.local.md`(git 제외)에 적는다.

## 실행
- **사용자용 원클릭**: `open-stylelab.bat`(서버 + 브라우저), `open-godot-preview.bat`(Godot 라인업 실행). 배치 echo는 ASCII만
- 서버: preview 이름 `stylelab` = `node tools/server.mjs 5970` (의존성 없음. 정적 서빙 + Godot 내보내기 수신)
- 뷰어: `http://localhost:5970/?art=<그림id>&style=<스타일id>&static=1`
  - `static=1` 애니 정지(셀프리뷰용), `mode=work` 작업 애니, `lineup=1` 전체 그림 한 화면, `sheet=1` 지금 그림 × 모든 스타일, `seed=<n>` UI 키트 시드
- 빌드 단계 없음 (순수 HTML + ES 모듈). 파일 고치고 새로고침.

## Godot 연동
- 뷰어 **Godot로 보내기** → `<Godot프로젝트>/<art-dir>/<id>/` 에 파트 PNG + `<id>.tscn`. 자동화: 페이지에서 `await styleLab.sendToGodot()`
- 기본 대상 = `godot/` (미리보기 프로젝트, `res://art/`). 게임에 바로 넣으려면 서버를
  `node tools/server.mjs 5970 --godot <게임 프로젝트> --art-dir assets/characters` 로 실행 (대상에 `stylelab/rig.gd` 자동 복사)
- 검증(엔진 실제 렌더): `godot --headless --path godot --import` 후
  `godot --path godot --write-movie <dir>\f.png --fixed-fps 30 --quit-after 25 -- --mode=work` → 마지막 PNG 확인
- Godot 4.7 기준. **경고=에러** 빌드에서도 돌도록 GDScript 타입을 명시할 것. `open-godot-preview.bat`은 환경변수 `GODOT`(실행 파일 경로)을 먼저 본다
- 함정: Godot 곱하기 블렌드는 알파를 무시 → 종이 질감 PNG는 흰 바탕에 합쳐서 내보냄 (안 그러면 검은 사각형)
- 함정: 백그라운드 탭에선 requestAnimationFrame이 멈춤 → 내보내기 대기는 setTimeout. 분리된 DOM 클론은 isConnected가 항상 false

## 스킬
- `/draw` — 그림 그리기 (규격 준수 + 렌더→스크린샷→셀프리뷰 루프)
- `/extract-style` — 레퍼런스 이미지 → 스타일 카드

## 구조
```
index.html            뷰어 (그림 × 스타일 조합, 내보내기, UI 키트 갤러리)
lib/stylelab.js       코어: 스타일 적용(색 변환), 리깅, 반응 연출, 구워서 내보내기
lib/uikit.js          시드 기반 UI 조각 (woodPlank, brushStroke, tornPaper, inkCard, inkSplash)
lib/uikit-book.js     동화책풍 UI 조각 (bookBox 버튼/패널, priceTag, tape, bookmark 탭, progress, doodle 아이콘)
lib/fillgen.js        도형별 획 생성 (자수·크레용·망점·유화·유리·로우폴리·목판·글로시·물칠) ← 카드의 render
lib/linegen.js        선 강약·자기 색 외곽선·형태 깎기 ← 카드의 line.brush / line.self / shape
lib/geom.js           위 둘이 쓰는 도형 계산 (윤곽 추출, 보로노이 등)
lib/frames.js         애니를 프레임 PNG로 굽기
ui/sprite-sheet.html  정지·아이콘·애니 시트 PNG 뽑기 (?art=<id,id>&style=<id>) ← lib/frames.js
lib/uitheme.js        UI 테마 엔진: 테마 카드 → 부품 125개 (형태 × 재질 × 테두리 × 장식), 9-슬라이스 정보
lib/ui-icons.js       UI 물건 아이콘 12개 (그림 스타일이 그대로 먹음)
ui/themes/<id>.json   UI 테마 카드 12종 (index.json에 등록) ← docs/UI-THEME.md
ui/themes.html        UI 테마 뷰어 + PNG 묶음 내보내기 (?theme=<id>, ?sheet=1 전부 비교)
lib/filters.svg       스타일 필터 (f-wc 수채, f-pencil 연필, f-ink 먹, f-neon 네온 발광, f-rough, f-brush, f-paper, f-pixel 도트, f-oil, f-glass, f-wet, f-sumi, f-block 목판, f-gel)
lib/anims.js          애니 프리셋 단일 원본 (CSS·Godot 둘 다 생성)
lib/godot.js          Godot 4 내보내기 (파트 PNG + .tscn)
tools/server.mjs      로컬 서버 (정적 + /api/godot, /api/ui)
godot/                Godot 미리보기 프로젝트 (lineup.tscn: 전체 캐릭터, Space=대기/작업)
lib/base.css          그림 공용 클래스 + 뷰어 레이아웃
styles/<id>.json      스타일 카드 (index.json에 등록)
art/<id>.svg + .json  그림 + 메타(팔레트, 체크리스트, 본, 애니) (index.json에 등록. git에 안 올릴 그림은 index.local.json)
references/           레퍼런스 이미지 넣는 곳
docs/ART-SPEC.md      그림 작성 규격 ← 그리기 전에 반드시
docs/UI-THEME.md      UI 테마 카드 규격 ← 새 UI 느낌을 만들 때 (uikit*.js에 손으로 새로 짜지 말고 카드부터)
```

## 규칙
1. 그림은 `docs/ART-SPEC.md` 규격대로 — 색 하드코딩 금지, 역할 클래스 사용
2. 그린 뒤에는 반드시 렌더해서 직접 보고 고친다 (코드만 보고 "완성" 금지)
3. 같은 캐릭터는 기존 json의 palette·checklist·proportion을 이어받는다
4. 레퍼런스에서는 그림체 경향만 추출 — 특정 작품 캐릭터/로고 복제 금지
5. `.bg-blob` 등 색에 CSS transition 넣지 말 것 (내보내기가 전환 중간색을 구움)
6. git에는 그리기 도구만. `art/`와 `ui/`는 `.gitignore`가 기본으로 막으므로, 새 견본 그림이나 도구 페이지를 올리려면 예외(`!`)를 추가한다

## 알려진 한계
- `flutter_svg`는 SVG 필터 미지원 → Flutter 앱에는 툰 스타일만 벡터 그대로, 나머지는 PNG/셰이더
- 복잡한 배경·회화적 디테일은 코드 벡터로 한계. 캐릭터·소품·아이콘·UI에 강함
- 내보내기 SVG는 정지 포즈 (애니는 Rive 등에서 본 그룹 단위로 다시 연결)
