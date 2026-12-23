extends SceneTree

var frames := 0
var main: Node
var failures: PackedStringArray = PackedStringArray()


func _initialize() -> void:
	var packed := load("res://scenes/main.tscn") as PackedScene
	main = packed.instantiate()
	root.add_child(main)


func _process(_delta: float) -> bool:
	frames += 1
	if main == null or main.player == null:
		return false
	if frames == 8:
		main._start_game()
	if frames == 16:
		# Stand against the south house so the camera wants to sit in the wall/roof.
		main.player.global_position = main.world.surface_point(0.0, 54.0, 1.1)
		main.camera_rig.yaw = 0.0
		main.camera_rig.pitch = -0.14
	if frames == 28:
		var pivot: Vector3 = main.player.global_position + Vector3(0, 1.72, 0)
		var cam: Vector3 = main.camera_rig.camera.global_position
		var dist := cam.distance_to(pivot)
		print("CAMERA_DIST ", dist, " cam=", cam, " player=", main.player.global_position)
		if dist < 3.5:
			failures.append("open-field camera too close, dist=%s" % str(dist))
		if dist > 7.0:
			failures.append("camera flew too far, dist=%s" % str(dist))
		if failures.is_empty():
			print("CAMERA_OK")
			quit(0)
		else:
			for f in failures:
				push_error(f)
			quit(1)
		return true
	return false
