extends Node

var game_state: GameState
var world: QingheWorld
var player: WuxiaPlayer
var camera_rig: CameraRig
var hud: WuxiaHud
var sun: DirectionalLight3D
var env: Environment
var paused := false
var day_time := 0.32
var last_dialogue_speaker := ""
var demo_mode := false
var demo_time := 0.0


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_bind_inputs()
	demo_mode = OS.get_cmdline_user_args().has("--demo")
	game_state = GameState.new()
	game_state.name = "GameState"
	game_state.add_to_group("game_state")
	add_child(game_state)

	_build_environment()
	world = QingheWorld.new()
	world.name = "World"
	add_child(world)

	player = WuxiaPlayer.new()
	player.name = "Player"
	player.world = world
	player.game_state = game_state
	add_child(player)
	player.global_position = world.spawn_player

	camera_rig = CameraRig.new()
	camera_rig.name = "CameraRig"
	camera_rig.target = player
	add_child(camera_rig)
	player.camera_rig = camera_rig

	_spawn_npcs()
	_spawn_enemies()
	_spawn_herbs()

	hud = WuxiaHud.new()
	hud.name = "HUD"
	hud.process_mode = Node.PROCESS_MODE_ALWAYS
	add_child(hud)
	hud.bind(player, game_state, world)
	hud.start_pressed.connect(_start_game)
	hud.resume_pressed.connect(_on_resume_or_revive)
	hud.dialogue_closed.connect(_on_dialogue_closed)
	game_state.dialogue_requested.connect(_on_dialogue)

	player.died.connect(_on_player_died)
	player.hit_landed.connect(_on_hit_landed)

	hud.show_title(true)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	if demo_mode:
		player.scripted = true
		call_deferred("_start_game")


func _process(delta: float) -> void:
	if not paused:
		day_time = fmod(day_time + delta * 0.0014, 1.0)
	hud.day_time = day_time
	_update_sun()
	if demo_mode and game_state.started and not paused:
		_run_demo(delta)
	if hud.is_dialogue_open() and (
		Input.is_action_just_pressed("interact")
		or Input.is_action_just_pressed("jump")
		or Input.is_action_just_pressed("light_attack")
	):
		hud.advance_dialogue()
		player.input_enabled = false
	elif game_state.started and not paused and not player.dead:
		player.input_enabled = not hud.is_dialogue_open()


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("pause"):
		if not game_state.started:
			return
		if hud.is_dialogue_open():
			hud.advance_dialogue()
			return
		_toggle_pause()
	if player and player.dead and event.is_action_pressed("use_herb"):
		_revive()


func _start_game() -> void:
	game_state.started = true
	hud.show_title(false)
	player.input_enabled = true
	camera_rig.look_enabled = true
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	game_state.toast.emit("清河渡的风，从河面上来。")


func _toggle_pause() -> void:
	paused = not paused
	get_tree().paused = paused
	hud.show_pause(paused)
	player.input_enabled = not paused
	camera_rig.look_enabled = not paused
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE if paused else Input.MOUSE_MODE_CAPTURED


func _on_resume_or_revive() -> void:
	if player.dead:
		_revive()
		return
	if paused:
		_toggle_pause()


func _on_player_died() -> void:
	hud.show_death(true)
	player.input_enabled = false
	camera_rig.look_enabled = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _revive() -> void:
	player.global_position = world.spawn_player
	player.restore_full()
	hud.show_death(false)
	player.input_enabled = true
	camera_rig.look_enabled = true
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	game_state.toast.emit("你在渡口重新站稳。")


func _on_dialogue(speaker: String, lines: PackedStringArray) -> void:
	last_dialogue_speaker = speaker
	hud.open_dialogue(speaker, lines)
	player.input_enabled = false
	camera_rig.look_enabled = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _on_dialogue_closed() -> void:
	if last_dialogue_speaker == "茶博士":
		game_state.on_talked_to_tea_master()
	player.input_enabled = true
	camera_rig.look_enabled = true
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


func _on_hit_landed(amount: int, world_pos: Vector3) -> void:
	var lab := Label3D.new()
	lab.text = str(amount)
	lab.font_size = 64
	lab.modulate = Color(0.98, 0.86, 0.42)
	lab.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	lab.position = world_pos
	var font := load("res://assets/fonts/NotoSansSC-Regular.otf")
	if font:
		lab.font = font
	world.add_child(lab)
	var tw := create_tween()
	tw.tween_property(lab, "position", world_pos + Vector3(0, 1.1, 0), 0.45)
	tw.parallel().tween_property(lab, "modulate:a", 0.0, 0.45)
	tw.tween_callback(lab.queue_free)


func _spawn_npcs() -> void:
	var tea := WuxiaNpc.new()
	tea.npc_name = "茶博士"
	tea.role = "tea"
	tea.game_state = game_state
	tea.position = world.spawn_tea
	world.add_child(tea)
	var merchant := WuxiaNpc.new()
	merchant.npc_name = "货郎"
	merchant.role = "villager"
	merchant.game_state = game_state
	merchant.position = world.spawn_merchant
	world.add_child(merchant)


func _spawn_enemies() -> void:
	for spot in world.bandit_spots:
		var enemy := WuxiaEnemy.new()
		enemy.setup(false, false)
		enemy.position = spot
		world.add_child(enemy)
	var boss := WuxiaEnemy.new()
	boss.setup(true, false)
	boss.position = world.spawn_boss
	world.add_child(boss)


func _spawn_herbs() -> void:
	for spot in world.herb_spots:
		var herb := Area3D.new()
		herb.position = spot + Vector3(0, 0.4, 0)
		herb.collision_layer = 0
		herb.collision_mask = 2
		var col := CollisionShape3D.new()
		var shape := SphereShape3D.new()
		shape.radius = 0.7
		col.shape = shape
		herb.add_child(col)
		var mi := MeshInstance3D.new()
		var mesh := SphereMesh.new()
		mesh.radius = 0.18
		mesh.height = 0.36
		mi.mesh = mesh
		var mat := StandardMaterial3D.new()
		mat.albedo_color = Color(0.42, 0.72, 0.32)
		mat.emission_enabled = true
		mat.emission = Color(0.25, 0.55, 0.18)
		mi.material_override = mat
		herb.add_child(mi)
		herb.body_entered.connect(func(body: Node) -> void:
			if body.is_in_group("player"):
				game_state.add_herb()
				player.heal(8.0)
				herb.queue_free()
		)
		world.add_child(herb)


func _build_environment() -> void:
	var we := WorldEnvironment.new()
	env = Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color(0.38, 0.54, 0.70)
	sky_mat.sky_horizon_color = Color(0.70, 0.74, 0.68)
	sky_mat.ground_bottom_color = Color(0.16, 0.18, 0.14)
	sky_mat.ground_horizon_color = Color(0.50, 0.56, 0.46)
	sky.sky_material = sky_mat
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.55
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.fog_enabled = true
	env.fog_light_color = Color(0.62, 0.68, 0.64)
	env.fog_density = 0.0011
	env.fog_aerial_perspective = 0.28
	env.glow_enabled = true
	env.glow_intensity = 0.22
	env.adjustment_enabled = true
	env.adjustment_saturation = 0.92
	env.adjustment_contrast = 1.08
	env.ssao_enabled = true
	we.environment = env
	add_child(we)

	sun = DirectionalLight3D.new()
	sun.shadow_enabled = true
	sun.light_energy = 1.15
	sun.light_color = Color(1.0, 0.94, 0.82)
	add_child(sun)
	_update_sun()


func _update_sun() -> void:
	var angle := day_time * TAU - PI * 0.5
	sun.rotation_degrees = Vector3(-18.0 - maxf(sin(angle), 0.0) * 42.0, rad_to_deg(angle), 0.0)
	var daylight := clampf(sin((day_time - 0.25) * TAU), 0.0, 1.0)
	sun.light_energy = 0.06 + daylight * 1.2
	sun.light_color = Color(0.55, 0.62, 0.85).lerp(Color(1.0, 0.94, 0.82), daylight)
	if env:
		env.ambient_light_energy = 0.10 + daylight * 0.48
		env.fog_density = 0.0022 - daylight * 0.0010
		env.fog_light_color = Color(0.18, 0.22, 0.32).lerp(Color(0.62, 0.68, 0.64), daylight)
		var sky_mat := env.sky.sky_material as ProceduralSkyMaterial
		if sky_mat:
			sky_mat.sky_top_color = Color(0.04, 0.06, 0.12).lerp(Color(0.38, 0.54, 0.70), daylight)
			sky_mat.sky_horizon_color = Color(0.10, 0.12, 0.18).lerp(Color(0.70, 0.74, 0.68), daylight)


func _run_demo(delta: float) -> void:
	demo_time += delta
	player.input_enabled = false
	var target := Vector3(0.0, player.global_position.y, 48.0)
	if demo_time > 3.5:
		target = Vector3(7.5, player.global_position.y, 50.5)
	if demo_time > 9.0:
		target = Vector3(-3.5, player.global_position.y, 39.2)
	if demo_time > 14.0:
		target = Vector3(0.0, player.global_position.y, 18.0)
	var to := target - player.global_position
	to.y = 0.0
	if to.length() > 0.45:
		var dir := to.normalized()
		player.velocity.x = dir.x * 5.2
		player.velocity.z = dir.z * 5.2
		player.visual.rotation.y = atan2(-dir.x, -dir.z)
	else:
		player.velocity.x = 0.0
		player.velocity.z = 0.0
	if demo_time > 5.2 and demo_time < 5.3:
		player.attack_timer = 0.0
		player._try_light()
	if demo_time > 6.0 and demo_time < 6.1:
		player.attack_timer = 0.0
		player._try_light()
	if demo_time > 6.8 and demo_time < 6.9:
		player.attack_timer = 0.0
		player._try_heavy()
	if demo_time > 11.2 and demo_time < 11.3:
		player._try_interact()
	if hud.is_dialogue_open() and demo_time > 12.0 and fmod(demo_time, 0.7) < 0.05:
		hud.advance_dialogue()
	camera_rig.yaw = 0.05
	camera_rig.pitch = -0.14


func _bind_inputs() -> void:
	_key("move_forward", KEY_W)
	_key("move_back", KEY_S)
	_key("move_left", KEY_A)
	_key("move_right", KEY_D)
	_key("jump", KEY_SPACE)
	_key("sprint", KEY_SHIFT)
	_key("dodge", KEY_F)
	_key("skill", KEY_Q)
	_key("interact", KEY_E)
	_key("guard", KEY_C)
	_key("lock_on", KEY_TAB)
	_key("use_herb", KEY_R)
	_key("pause", KEY_ESCAPE)
	_mouse("light_attack", MOUSE_BUTTON_LEFT)
	_mouse("heavy_attack", MOUSE_BUTTON_RIGHT)


func _key(action: String, keycode: Key) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action)
	var ev := InputEventKey.new()
	ev.physical_keycode = keycode
	InputMap.action_add_event(action, ev)


func _mouse(action: String, button: MouseButton) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action)
	var ev := InputEventMouseButton.new()
	ev.button_index = button
	InputMap.action_add_event(action, ev)
