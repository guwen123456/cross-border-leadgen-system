extends SceneTree

var frames := 0
var main: Node


func _initialize() -> void:
	var packed := load("res://scenes/main.tscn") as PackedScene
	main = packed.instantiate()
	root.add_child(main)


func _process(_delta: float) -> bool:
	frames += 1
	if frames == 12:
		main._start_game()
		main.player.global_position = main.world.surface_point(-4.0, 52.4, 1.1)
		main.camera_rig.yaw = 0.0
		main.camera_rig.pitch = -0.14
	if frames == 28:
		_shot("qinghe_village_roofs_v4")
	if frames == 30:
		main.player.global_position = main.world.spawn_tea + Vector3(0.8, 1.1, 1.6)
		main.camera_rig.yaw = 0.2
		main.camera_rig.pitch = -0.12
	if frames == 46:
		_shot("qinghe_tea_stall_v4")
		quit(0)
		return true
	return false


func _shot(name: String) -> void:
	await RenderingServer.frame_post_draw
	var img := root.get_viewport().get_texture().get_image()
	img.save_png("/opt/cursor/artifacts/%s.png" % name)
	print("SHOT ", name)
