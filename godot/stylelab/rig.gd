extends Node2D
## Style Lab에서 내보낸 캐릭터의 루트.
## 본(Node2D)마다 자식 "Anim"(AnimationPlayer)이 있고, 각자 자기 주기로 루프한다.
## 사용: set_mode("work") / set_mode("idle"), react()

@export var size := Vector2(300, 300)       ## 원본 SVG viewBox 크기 (px)
@export var modes := PackedStringArray(["idle"])
@export var mode := "idle"

func _ready() -> void:
	set_mode(mode)

## 대기/작업 등 애니 세트 전환. 해당 모드가 없는 본은 idle.
func set_mode(m: String) -> void:
	mode = m
	for p: AnimationPlayer in find_children("Anim", "AnimationPlayer", true, false):
		var anim: StringName = StringName(m) if p.has_animation(m) else &"idle"
		if not p.has_animation(anim):
			continue
		p.play(anim)
		# SVG의 data-delay(시차)를 위상으로 재현
		var phase: float = p.get_meta("phase_" + str(anim), 0.0)
		if phase > 0.0:
			p.seek(fmod(phase, p.current_animation_length), true)

## 원샷 반응 연출 (점프 등). 필케어의 healTrigger 같은 용도.
func react() -> void:
	var r := find_child("ReactPlayer", true, false) as AnimationPlayer
	if r:
		r.stop()
		r.play(&"react")
