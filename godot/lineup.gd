extends Node2D
## res://art/ 아래 내보낸 캐릭터를 전부 불러와 격자로 배치.
## 클릭 = 반응 연출, Space = 대기 ↔ 작업 전환

const CELL := Vector2(320, 340)
const COLS := 4

var chars: Array[Dictionary] = []
var mode := "idle"
var hint: Label

func _ready() -> void:
	var dir := DirAccess.open("res://art")
	if dir == null:
		push_warning("res://art 폴더가 없음 — 뷰어에서 'Godot로 보내기'를 먼저 실행")
		return
	var i := 0
	for d in dir.get_directories():
		var path := "res://art/%s/%s.tscn" % [d, d]
		if not ResourceLoader.exists(path):
			continue
		var inst := (load(path) as PackedScene).instantiate() as Node2D
		var sz: Vector2 = inst.get("size")
		var s: float = minf(CELL.x / sz.x, (CELL.y - 30.0) / sz.y)
		inst.scale = Vector2(s, s)
		inst.position = Vector2(i % COLS, floori(i / float(COLS))) * CELL + Vector2(10, 40)
		add_child(inst)
		var label := Label.new()
		label.text = d
		label.add_theme_color_override("font_color", Color(0.29, 0.17, 0.13))
		label.position = inst.position + Vector2(CELL.x * 0.5 - 40.0, CELL.y - 34.0)
		add_child(label)
		chars.append({"node": inst, "rect": Rect2(inst.position, sz * s)})
		i += 1
	# 실행 인자로 모드 지정 가능: godot --path . -- --mode=work (자동 캡처 검증용)
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--mode="):
			mode = a.substr(7)
			for c in chars:
				c.node.set_mode(mode)
	hint = Label.new()
	hint.position = Vector2(12, 8)
	hint.add_theme_color_override("font_color", Color(0.29, 0.17, 0.13))
	add_child(hint)
	_update_hint()

func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
		for c in chars:
			if (c.rect as Rect2).has_point(e.position):
				c.node.react()
	elif e is InputEventKey and e.pressed and e.keycode == KEY_SPACE:
		mode = "work" if mode == "idle" else "idle"
		for c in chars:
			c.node.set_mode(mode)
		_update_hint()

func _update_hint() -> void:
	hint.text = "mode: %s   (Space = idle/work, click = react)" % mode
