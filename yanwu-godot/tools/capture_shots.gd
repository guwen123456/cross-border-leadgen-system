extends SceneTree

var frames := 0
var main: Node
var out_dir := "/opt/cursor/artifacts"
var shots := {
	12: "qinghe_title_screen_v2",
	50: "qinghe_village_spawn_v2",
	140: "qinghe_bridge_approach_v2",
	230: "qinghe_combat_dummy_v2",
	320: "qinghe_shrine_road_v2",
}


func _initialize() -> void:
	DirAccess.make_dir_recursive_absolute(out_dir)
	var packed := load("res://scenes/main.tscn") as PackedScene
	main = packed.instantiate()
	root.add_child(main)


func _process(_delta: float) -> bool:
	frames += 1
	if shots.has(frames):
		_save_shot(str(shots[frames]))
	if frames == 28 and main and main.has_method("_start_game"):
		main._start_game()
		main.player.scripted = true
	if frames > 28 and main and main.player:
		_drive_demo()
	if frames >= 340:
		quit(0)
		return true
	return false


func _drive_demo() -> void:
	var p: WuxiaPlayer = main.player
	var t := float(frames - 28) / 60.0
	var target := Vector3(0.0, p.global_position.y, 52.0 - t * 6.0)
	if frames > 200:
		target = Vector3(7.5, p.global_position.y, 50.5)
	if frames > 280:
		target = Vector3(6.0, p.global_position.y, -40.0)
	var to := target - p.global_position
	to.y = 0.0
	if to.length() > 0.5:
		var dir := to.normalized()
		p.velocity.x = dir.x * 6.2
		p.velocity.z = dir.z * 6.2
		p.visual.rotation.y = atan2(-dir.x, -dir.z)
	if frames == 236 or frames == 244 or frames == 252:
		p.attack_timer = 0.0
		p._try_light()
	main.camera_rig.yaw = 0.08
	main.camera_rig.pitch = -0.14


func _save_shot(name: String) -> void:
	await RenderingServer.frame_post_draw
	var tex := root.get_viewport().get_texture()
	if tex == null:
		push_error("No viewport texture for " + name)
		return
	var img := tex.get_image()
	var path := "%s/%s.png" % [out_dir, name]
	var err := img.save_png(path)
	print("SHOT ", path, " err=", err, " size=", img.get_width(), "x", img.get_height())
