extends SceneTree

var frames := 0
var main: Node


func _initialize() -> void:
	var packed := load("res://scenes/main.tscn") as PackedScene
	main = packed.instantiate()
	root.add_child(main)


func _process(_delta: float) -> bool:
	frames += 1
	if frames == 20:
		main._start_game()
	if frames == 48:
		_shot("qinghe_village_spawn_v3")
	if frames == 49:
		main.player.global_position = main.world.surface_point(0.0, 16.0, 1.1)
		main.camera_rig.yaw = 0.0
	if frames == 70:
		_shot("qinghe_bridge_view_v3")
	if frames == 71:
		main.player.global_position = main.world.surface_point(6.0, -74.0, 1.1)
		main.camera_rig.yaw = 0.0
		main.camera_rig.pitch = -0.12
	if frames == 92:
		_shot("qinghe_shrine_v3")
		quit(0)
		return true
	return false


func _shot(name: String) -> void:
	await RenderingServer.frame_post_draw
	var img := root.get_viewport().get_texture().get_image()
	var path := "/opt/cursor/artifacts/%s.png" % name
	img.save_png(path)
	print("SHOT ", path)
