extends CharacterBody3D
class_name WuxiaEnemy

signal defeated(enemy: WuxiaEnemy)

var max_hp := 48.0
var hp := 48.0
var move_speed := 3.6
var attack_damage := 10.0
var aggro_range := 16.0
var attack_range := 2.05
var is_boss := false
var is_dummy := false
var dead := false

var visual: Node3D
var home := Vector3.ZERO
var state := "idle"
var attack_cd := 0.0
var hurt_timer := 0.0
var wander_timer := 0.0
var wander_dir := Vector3.ZERO
var configured := false
var hp_bar: Label3D


func setup(boss: bool, dummy: bool = false) -> void:
	is_boss = boss
	is_dummy = dummy
	configured = true
	if is_boss:
		max_hp = 220.0
		hp = 220.0
		move_speed = 3.9
		attack_damage = 16.0
		aggro_range = 22.0
		attack_range = 2.5
	elif is_dummy:
		max_hp = 80.0
		hp = 80.0
		move_speed = 0.0
		aggro_range = 0.0
	else:
		max_hp = 48.0
		hp = 48.0


func _ready() -> void:
	collision_layer = 4
	collision_mask = 1
	floor_snap_length = 0.3
	if not configured:
		setup(false, false)
	home = global_position
	_build_body()
	add_to_group("enemies")
	if is_dummy:
		collision_layer = 1
		collision_mask = 1


func _build_body() -> void:
	var col := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.42 if is_boss else 0.36
	capsule.height = 1.9 if is_boss else 1.65
	col.shape = capsule
	col.position.y = 0.9
	add_child(col)

	visual = Node3D.new()
	add_child(visual)
	var robe := Color(0.28, 0.12, 0.10) if not is_dummy else Color(0.42, 0.32, 0.18)
	if is_boss:
		robe = Color(0.16, 0.10, 0.10)
	_part_cyl(Vector3(0, 0.92, 0), 0.34 if is_boss else 0.30, 1.15, robe)
	_part_sphere(Vector3(0, 1.58, 0), 0.22, Color(0.80, 0.66, 0.52))
	_part_box(Vector3(0.38, 1.05, -0.2), Vector3(0.08, 0.08, 0.9), Color(0.55, 0.55, 0.58))
	if is_boss:
		_part_box(Vector3(0, 1.22, 0), Vector3(0.8, 0.16, 0.4), Color(0.55, 0.42, 0.16))
		scale = Vector3.ONE * 1.18

	hp_bar = Label3D.new()
	hp_bar.position = Vector3(0, 2.15, 0)
	hp_bar.font_size = 42
	hp_bar.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	hp_bar.modulate = Color(0.95, 0.82, 0.55)
	var font := load("res://assets/fonts/NotoSansSC-Regular.otf")
	if font:
		hp_bar.font = font
	add_child(hp_bar)
	_refresh_bar()


func _physics_process(delta: float) -> void:
	if dead:
		return
	attack_cd = maxf(0.0, attack_cd - delta)
	hurt_timer = maxf(0.0, hurt_timer - delta)
	if not is_on_floor():
		velocity.y -= 18.0 * delta
	if is_dummy:
		velocity.x = 0.0
		velocity.z = 0.0
		move_and_slide()
		return

	var player := get_tree().get_first_node_in_group("player") as Node3D
	if player == null:
		move_and_slide()
		return
	var to_player := player.global_position - global_position
	to_player.y = 0.0
	var dist := to_player.length()
	var game := get_tree().get_first_node_in_group("game_state") as GameState
	var player_ready := game != null and game.started and not game.dialogue_open

	if hurt_timer > 0.0:
		velocity.x = move_toward(velocity.x, 0.0, 10.0 * delta)
		velocity.z = move_toward(velocity.z, 0.0, 10.0 * delta)
	elif player_ready and dist < aggro_range:
		state = "chase"
		if dist > attack_range:
			var dir := to_player.normalized()
			velocity.x = dir.x * move_speed
			velocity.z = dir.z * move_speed
			visual.rotation.y = atan2(-dir.x, -dir.z)
		else:
			velocity.x = 0.0
			velocity.z = 0.0
			visual.rotation.y = atan2(-to_player.x, -to_player.z)
			if attack_cd <= 0.0:
				_attack(player)
	else:
		_wander(delta)

	move_and_slide()


func _wander(delta: float) -> void:
	wander_timer -= delta
	if wander_timer <= 0.0:
		wander_timer = randf_range(1.6, 3.4)
		if randf() < 0.45:
			wander_dir = Vector3.ZERO
		else:
			wander_dir = Vector3(randf_range(-1, 1), 0, randf_range(-1, 1)).normalized()
		var home_off := home - global_position
		home_off.y = 0.0
		if home_off.length() > 8.0:
			wander_dir = home_off.normalized()
	velocity.x = wander_dir.x * move_speed * 0.45
	velocity.z = wander_dir.z * move_speed * 0.45
	if wander_dir.length() > 0.1:
		visual.rotation.y = atan2(-wander_dir.x, -wander_dir.z)


func _attack(player: Node3D) -> void:
	attack_cd = 1.35 if is_boss else 1.15
	if player.has_method("take_damage"):
		player.take_damage(attack_damage, global_position)
	var tw := create_tween()
	tw.tween_property(visual, "position", Vector3(0, 0, -0.25), 0.08)
	tw.tween_property(visual, "position", Vector3.ZERO, 0.12)


func take_damage(amount: float, from: Vector3) -> void:
	if dead:
		return
	hp = maxf(0.0, hp - amount)
	hurt_timer = 0.18
	_refresh_bar()
	var knock := global_position - from
	knock.y = 0.0
	if knock.length() > 0.01 and not is_dummy:
		velocity += knock.normalized() * 5.0
	if visual:
		visual.scale = Vector3(1.08, 0.92, 1.08)
		var tw := create_tween()
		tw.tween_property(visual, "scale", Vector3.ONE, 0.12)
	if hp <= 0.0:
		_die()


func is_dead() -> bool:
	return dead


func _die() -> void:
	dead = true
	defeated.emit(self)
	collision_layer = 0
	collision_mask = 0
	var tw := create_tween()
	tw.tween_property(self, "scale", Vector3(1.0, 0.15, 1.0), 0.35)
	tw.tween_callback(queue_free)
	var game := get_tree().get_first_node_in_group("game_state") as GameState
	if game:
		if is_boss:
			game.on_boss_defeated()
		elif not is_dummy:
			game.on_bandit_defeated()


func _refresh_bar() -> void:
	if hp_bar == null:
		return
	if is_dummy:
		hp_bar.text = "木人  %d" % int(hp)
	elif is_boss:
		hp_bar.text = "黑风寨主  %d" % int(hp)
	else:
		hp_bar.text = "流寇  %d" % int(hp)


func _part_box(pos: Vector3, size: Vector3, color: Color) -> void:
	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	mi.mesh = mesh
	mi.position = pos
	mi.material_override = _mat(color)
	visual.add_child(mi)


func _part_cyl(pos: Vector3, radius: float, height: float, color: Color) -> void:
	var mi := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = radius
	mesh.bottom_radius = radius
	mesh.height = height
	mi.mesh = mesh
	mi.position = pos
	mi.material_override = _mat(color)
	visual.add_child(mi)


func _part_sphere(pos: Vector3, radius: float, color: Color) -> void:
	var mi := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = radius
	mesh.height = radius * 2.0
	mi.mesh = mesh
	mi.position = pos
	mi.material_override = _mat(color)
	visual.add_child(mi)


func _mat(color: Color) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.75
	return mat
