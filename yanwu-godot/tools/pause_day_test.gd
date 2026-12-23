extends SceneTree

var frames := 0
var main: Node
var frozen_time := -1.0
var failures: PackedStringArray = PackedStringArray()


func _initialize() -> void:
	var packed := load("res://scenes/main.tscn") as PackedScene
	main = packed.instantiate()
	root.add_child(main)


func _process(_delta: float) -> bool:
	frames += 1
	if main == null:
		return false
	if frames == 8:
		main._start_game()
	if frames == 16:
		main._toggle_pause()
		frozen_time = main.day_time
	if frames == 40:
		if absf(main.day_time - frozen_time) > 0.00001:
			failures.append("day clock advanced while paused")
		if not main.paused:
			failures.append("pause flag was not set")
		main._toggle_pause()
	if frames == 70:
		if main.day_time <= frozen_time:
			failures.append("day clock did not resume after unpause")
		if failures.is_empty():
			print("PAUSE_DAY_OK t=", main.day_time)
			quit(0)
		else:
			for f in failures:
				push_error(f)
			quit(1)
		return true
	return false
