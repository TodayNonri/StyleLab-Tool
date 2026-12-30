{name} UI 묶음 ({id})
Style Lab의 ui/themes.html 에서 내보냄. 2340x1080 화면 기준 크기.

폴더
  buttons   큰/중간/작은 버튼(btn_l, btn_m, btn_s) x primary/accent/neutral, 눌림(_pressed), 비활성(_disabled)
            btn_free_* 는 가로세로 모두 늘어나는 버튼, tab_on/tab_off 는 탭, round_*/btn_back/btn_close 는 고정 크기
  cards     메뉴 카드 (고정 크기, 아래쪽이 이름 자리)
  panels    패널, 제목 달린 패널, 재화 칸, 이름표, 등급별 아이템 칸(slot_*), 말풍선
  bars      게이지 바탕(track)과 채움(fill). 같은 위치에 겹치고 채움의 너비만 바꾼다
  ribbons   리본 (고정 크기)
  hud       조이스틱, 토글, 체크박스
  symbols   흰색 기호. 엔진에서 색을 곱해 쓴다
  icons     물건 아이콘 512x512
  backgrounds  화면 바탕
  preview.png  부품을 실제로 늘려 조립한 예시 화면,  parts.png  부품 전체

글자는 그림에 넣지 않았다. 예시 화면의 글꼴: {fonts} (배포 전에 각 글꼴의 사용 조건을 확인할 것)

ui_slices.json (단위: 픽셀)
  size     PNG 크기 (그림자 포함)
  body     버튼 몸통 크기. 배치와 터치 영역은 이 값으로 잡는다
  shadow   몸통 바깥 그림자 여백 [왼, 위, 오른, 아래]
  slice    늘리지 않는 모서리 [왼, 위, 오른, 아래] (PNG 가장자리부터)
  resize   width = 가로만, both = 가로세로.  mode = 가운데 처리 방식: 이 묶음은 {mode}
  min_body 이보다 작게 줄이면 모서리가 겹친다

언리얼 UMG
  Brush > Draw As = Box, Margin = unreal_margin (0~1 비율, 이미 계산됨)
  mode가 tile인 묶음은 Box로 쓰면 무늬가 길게 늘어난다. Draw As = Border로 두면 변이 반복되고 가운데는 비므로,
  뒤에 같은 색 이미지를 깔거나 머티리얼로 가운데를 반복시킨다
  그림자까지 위젯 크기에 들어가므로 body 기준으로 놓으려면 shadow 만큼 바깥으로 키운다
Godot 4
  StyleBoxTexture: set_texture_margin = slice, set_expand_margin = shadow
  mode가 tile이면 axis_stretch_horizontal/vertical = TILE_FIT
