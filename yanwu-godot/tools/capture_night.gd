extends SceneTree

var frames := 0
var main: Node


func _initialize() -> void:
	var packed := load("res://scenes/main.tscn") as PackedScene
	main = packed.instantiate()
	root.add_child(main)


func _process(_delta: float) -> bool:
	frames += 1
	if frames == 16:
		main._start_game()
		main.day_time = 0.92
		main.player.global_position = main.world.surface_point(0.0, 42.0, 1.1)
	if frames == 36:
		await RenderingServer.frame_post_draw
		var img := root.get_viewport().get_texture().get_image()
		img.save_png("/opt/cursor/artifacts/qinghe_village_night.png")
		print("SHOT night clock=", main.hud.clock_label.text, " sun=", main.sun.light_energy)
		quit(0)
		return true
	return false
