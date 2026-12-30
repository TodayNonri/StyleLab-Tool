# Style Lab

그림 하나를 그려 두면 스타일 카드만 바꿔서 여러 그림체로 바꾸는 벡터(SVG) 그리기 도구입니다. 게임 UI 부품도 같은 방식으로 테마 카드를 바꿔 뽑습니다.

게임 엔진에 비유하면 그림은 메시, 스타일 카드는 머티리얼 인스턴스입니다. [Claude Code](https://claude.com/claude-code)에게 그림을 시키는 것을 전제로 만들어서, 그리는 절차가 `.claude/skills/`에 들어 있습니다.

## 그림 스타일 25종
![같은 그림을 25가지 스타일로 그린 비교표](docs/images/styles.webp)

## UI 테마 12종
![같은 부품 목록을 12가지 테마로 뽑은 비교표](docs/images/ui-themes.webp)

## 실행
Node.js만 있으면 됩니다. 설치할 패키지도 빌드 단계도 없습니다.

```
node tools/server.mjs 5970
```

Windows에서는 `open-stylelab.bat`을 더블클릭해도 됩니다.

| 주소 | 하는 일 |
|---|---|
| `http://localhost:5970/` | 그림 × 스타일 뷰어. SVG·PNG·Godot 내보내기 |
| `http://localhost:5970/?sheet=1` | 지금 그림을 모든 스타일로 비교 |
| `http://localhost:5970/ui/themes.html` | UI 테마 뷰어. 9-슬라이스 PNG 묶음 내보내기 |
| `http://localhost:5970/ui/sprite-sheet.html?art=cat-barista` | 정지 그림, 아이콘, 애니메이션 시트 뽑기 |

## 새로 만들기
- **그림**: Claude Code에서 `/draw 우산 쓴 고양이`. 규격은 [docs/ART-SPEC.md](docs/ART-SPEC.md)
- **그림 스타일**: `references/`에 이미지를 넣고 `/extract-style references/파일명.png`
- **UI 테마**: `ui/themes/`의 카드를 복사해 값을 바꾸고 `index.json`에 등록. 규격은 [docs/UI-THEME.md](docs/UI-THEME.md)

특정 게임에만 쓰는 그림은 `art/index.local.json`에 등록하면 뷰어에는 보이고 git에는 올라가지 않습니다. `art/`와 `ui/`에 새로 만든 파일은 `.gitignore`가 기본으로 제외하므로, 올리려면 예외를 추가하세요.

## 폴더
| 폴더 | 내용 |
|---|---|
| `art/` | 그림(SVG)과 정보(팔레트, 본, 애니메이션) |
| `styles/` | 그림 스타일 카드 |
| `ui/themes/` | UI 테마 카드 |
| `lib/` | 스타일 적용, 획 생성, UI 부품, 내보내기 코드 |
| `godot/` | 내보낸 캐릭터를 확인하는 Godot 4 프로젝트 |
| `export/`, `snaps/` | 뽑은 결과물 (git 제외) |

## 알아둘 점
- 화면 글꼴은 웹에서 불러오며 저장소에 들어 있지 않습니다. 게임에 넣기 전에 글꼴마다 사용 조건을 확인하세요.
- 언리얼 UMG용 여백 값은 계산해서 넣지만 언리얼에서 직접 확인하지는 않았습니다. Godot 4.7에서는 확인했습니다.
