extends SceneTree

var frames := 0
var main: Node
var failures: PackedStringArray = PackedStringArray()
var finished := false


func _initialize() -> void:
	var packed := load("res://scenes/main.tscn") as PackedScene
	if packed == null:
		push_error("Failed to load main scene")
		quit(1)
		return
	main = packed.instantiate()
	root.add_child(main)


func _process(_delta: float) -> bool:
	if finished:
		return true
	frames += 1
	if frames < 12:
		return false
	finished = true
	_check()
	if failures.is_empty():
		print("SMOKE_OK player=", main.player.global_position, " enemies=", get_nodes_in_group("enemies").size(), " npcs=", get_nodes_in_group("npcs").size())
		quit(0)
	else:
		for f in failures:
			push_error(f)
		quit(1)
	return true


func _check() -> void:
	if main == null:
		failures.append("main missing")
		return
	if main.player == null:
		failures.append("player missing")
	elif main.player.global_position.y < -5.0:
		failures.append("player fell through terrain: %s" % str(main.player.global_position))
	if main.world == null:
		failures.append("world missing")
	if get_nodes_in_group("enemies").size() < 6:
		failures.append("expected bandits, boss and dummy")
	if get_nodes_in_group("npcs").size() < 2:
		failures.append("expected two NPCs")
	if main.hud == null:
		failures.append("hud missing")
	if main.camera_rig == null or main.camera_rig.camera == null:
		failures.append("camera missing")
