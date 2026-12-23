extends CharacterBody3D
class_name WuxiaPlayer

signal died
signal stats_changed
signal hit_landed(amount: int, world_pos: Vector3)

const WALK_SPEED := 5.4
const SPRINT_SPEED := 8.8
const JUMP_VELOCITY := 6.4
const DOUBLE_JUMP_VELOCITY := 5.6
const DODGE_SPEED := 14.5
const GRAVITY := 18.0

var max_hp := 120.0
var hp := 120.0
var max_stamina := 100.0
var stamina := 100.0
var max_qi := 100.0
var qi := 40.0

var camera_rig: CameraRig
var world: QingheWorld
var game_state: GameState
var input_enabled := false
var scripted := false

var visual: Node3D
var sword_pivot: Node3D
var combo := 0
var combo_timer := 0.0
var attack_timer := 0.0
var attack_hit_done := false
var attack_kind := ""
var dodge_timer := 0.0
var dodge_dir := Vector3.ZERO
var invuln := 0.0
var guarding := false
var coyote := 0.0
var jumps_left := 1
var lock_target: Node3D
var hurt_flash := 0.0
var qi_burst_cd := 0.0
var dead := false

@onready var _space_was_down := false


func _ready() -> void:
	collision_layer = 2
	collision_mask = 1
	floor_snap_length = 0.35
	floor_max_angle = deg_to_rad(52.0)
	_build_body()
	add_to_group("player")


func _build_body() -> void:
	var col := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.38
	capsule.height = 1.7
	col.shape = capsule
	col.position.y = 0.85
	add_child(col)

	visual = Node3D.new()
	visual.name = "Visual"
	add_child(visual)

	_part_cyl(visual, Vector3(0, 0.92, 0), 0.30, 1.05, Color(0.16, 0.20, 0.27))
	_part_cyl(visual, Vector3(0, 0.38, 0), 0.40, 0.42, Color(0.13, 0.15, 0.20))
	_part_sphere(visual, Vector3(0, 1.58, 0), 0.20, Color(0.86, 0.72, 0.58))
	_part_sphere(visual, Vector3(0, 1.74, 0.02), 0.15, Color(0.08, 0.07, 0.07))
	_part_cyl(visual, Vector3(0, 1.86, 0.0), 0.28, 0.06, Color(0.18, 0.14, 0.10))
	_part_box(visual, Vector3(0, 1.16, 0.0), Vector3(0.78, 0.16, 0.36), Color(0.58, 0.16, 0.14))
	_part_box(visual, Vector3(-0.40, 1.02, 0.02), Vector3(0.18, 0.62, 0.20), Color(0.16, 0.20, 0.27))
	_part_box(visual, Vector3(0.40, 1.02, 0.02), Vector3(0.18, 0.62, 0.20), Color(0.16, 0.20, 0.27))

	sword_pivot = Node3D.new()
	sword_pivot.position = Vector3(0.46, 1.10, 0.02)
	visual.add_child(sword_pivot)
	_part_box(sword_pivot, Vector3(0, 0.0, -0.62), Vector3(0.05, 0.035, 1.25), Color(0.82, 0.84, 0.88))
	_part_box(sword_pivot, Vector3(0, 0.0, 0.08), Vector3(0.20, 0.05, 0.08), Color(0.62, 0.46, 0.18))
	_part_cyl(sword_pivot, Vector3(0, 0.0, 0.24), 0.035, 0.30, Color(0.28, 0.16, 0.10))


func _physics_process(delta: float) -> void:
	if dead:
		velocity.y -= GRAVITY * delta
		move_and_slide()
		return

	_regen(delta)
	combo_timer = maxf(0.0, combo_timer - delta)
	attack_timer = maxf(0.0, attack_timer - delta)
	dodge_timer = maxf(0.0, dodge_timer - delta)
	invuln = maxf(0.0, invuln - delta)
	qi_burst_cd = maxf(0.0, qi_burst_cd - delta)
	hurt_flash = maxf(0.0, hurt_flash - delta)
	if combo_timer <= 0.0:
		combo = 0

	if not is_on_floor():
		velocity.y -= GRAVITY * delta
		coyote = maxf(0.0, coyote - delta)
	else:
		coyote = 0.12
		jumps_left = 1

	guarding = input_enabled and Input.is_action_pressed("guard") and attack_timer <= 0.0 and dodge_timer <= 0.0

	if dodge_timer > 0.0:
		velocity.x = dodge_dir.x * DODGE_SPEED
		velocity.z = dodge_dir.z * DODGE_SPEED
	elif not scripted:
		_move(delta)

	if input_enabled:
		_handle_actions()

	_update_attack(delta)
	_face_move_or_lock()
	move_and_slide()

	if global_position.y < -18.0:
		_respawn()

	if hurt_flash > 0.0:
		visual.position.x = sin(Time.get_ticks_msec() * 0.04) * 0.04
	else:
		visual.position.x = 0.0


func _move(delta: float) -> void:
	var wish := Vector3.ZERO
	if input_enabled and camera_rig:
		var input_dir := Input.get_vector("move_left", "move_right", "move_forward", "move_back")
		wish = (camera_rig.flat_right() * input_dir.x + camera_rig.flat_forward() * -input_dir.y)
		if wish.length() > 1.0:
			wish = wish.normalized()
	var sprinting := input_enabled and Input.is_action_pressed("sprint") and wish.length() > 0.1 and stamina > 1.0 and not guarding
	var speed := SPRINT_SPEED if sprinting else WALK_SPEED
	if guarding:
		speed *= 0.45
	if attack_timer > 0.0:
		speed *= 0.35
	if sprinting:
		stamina = maxf(0.0, stamina - 18.0 * delta)
		stats_changed.emit()
	var target := wish * speed
	velocity.x = move_toward(velocity.x, target.x, 28.0 * delta)
	velocity.z = move_toward(velocity.z, target.z, 28.0 * delta)


func _handle_actions() -> void:
	if Input.is_action_just_pressed("jump"):
		_try_jump()
	if Input.is_action_just_pressed("dodge"):
		_try_dodge()
	if Input.is_action_just_pressed("light_attack"):
		_try_light()
	if Input.is_action_just_pressed("heavy_attack"):
		_try_heavy()
	if Input.is_action_just_pressed("skill"):
		_try_qi_slash()
	if Input.is_action_just_pressed("lock_on"):
		_toggle_lock()
	if Input.is_action_just_pressed("interact"):
		_try_interact()
	if Input.is_action_just_pressed("use_herb"):
		_try_herb()


func _try_jump() -> void:
	if dodge_timer > 0.0:
		return
	if is_on_floor() or coyote > 0.0:
		velocity.y = JUMP_VELOCITY
		jumps_left = 1
		coyote = 0.0
	elif jumps_left > 0 and stamina >= 12.0:
		velocity.y = DOUBLE_JUMP_VELOCITY
		jumps_left -= 1
		stamina -= 12.0
		qi = minf(max_qi, qi + 4.0)
		stats_changed.emit()
		_spawn_burst(Color(0.75, 0.86, 0.95), 10)


func _try_dodge() -> void:
	if dodge_timer > 0.0 or stamina < 16.0 or attack_timer > 0.12:
		return
	var wish := Vector3.ZERO
	if camera_rig:
		var input_dir := Input.get_vector("move_left", "move_right", "move_forward", "move_back")
		wish = camera_rig.flat_right() * input_dir.x + camera_rig.flat_forward() * -input_dir.y
	if wish.length() < 0.1:
		wish = -visual.global_transform.basis.z
	dodge_dir = wish.normalized()
	dodge_timer = 0.28
	invuln = 0.32
	stamina -= 16.0
	stats_changed.emit()
	_spawn_burst(Color(0.85, 0.82, 0.72), 8)


func _try_light() -> void:
	if attack_timer > 0.0 or dodge_timer > 0.0:
		return
	_face_nearest_enemy()
	if combo_timer > 0.0:
		combo = mini(combo + 1, 2)
	else:
		combo = 0
	attack_kind = "light"
	attack_timer = 0.34 if combo < 2 else 0.46
	attack_hit_done = false
	combo_timer = 0.55
	_swing_sword(combo)


func _try_heavy() -> void:
	if attack_timer > 0.0 or dodge_timer > 0.0 or stamina < 14.0:
		return
	_face_nearest_enemy()
	attack_kind = "heavy"
	attack_timer = 0.62
	attack_hit_done = false
	stamina -= 14.0
	combo = 0
	stats_changed.emit()
	_swing_sword(3)


func _try_qi_slash() -> void:
	if qi_burst_cd > 0.0 or qi < 28.0 or dodge_timer > 0.0:
		return
	qi -= 28.0
	qi_burst_cd = 0.8
	attack_kind = "qi"
	attack_timer = 0.4
	attack_hit_done = false
	stats_changed.emit()
	_spawn_burst(Color(0.55, 0.78, 0.95), 16)
	_swing_sword(4)


func _update_attack(_delta: float) -> void:
	if attack_timer <= 0.0 or attack_hit_done:
		return
	var window := 0.18
	if attack_kind == "heavy":
		window = 0.28
	if attack_timer > window:
		return
	attack_hit_done = true
	var reach := 2.3
	var damage := 12
	var arc := 0.25
	if attack_kind == "light":
		damage = 11 + combo * 3
	elif attack_kind == "heavy":
		reach = 2.7
		damage = 26
		arc = 0.05
	elif attack_kind == "qi":
		reach = 7.5
		damage = 22
		arc = 0.55
	_deal_hit(reach, arc, damage)


func _deal_hit(reach: float, arc: float, damage: int) -> void:
	var forward := -visual.global_transform.basis.z
	forward.y = 0.0
	forward = forward.normalized()
	var hit_any := false
	for node in get_tree().get_nodes_in_group("enemies"):
		var enemy := node as Node3D
		if enemy == null or not is_instance_valid(enemy):
			continue
		if enemy.has_method("is_dead") and enemy.is_dead():
			continue
		var to := enemy.global_position - global_position
		to.y = 0.0
		var dist := to.length()
		if dist > reach or dist < 0.01:
			continue
		if forward.dot(to / dist) < arc:
			continue
		if enemy.has_method("take_damage"):
			enemy.take_damage(damage, global_position)
			hit_landed.emit(damage, enemy.global_position + Vector3(0, 1.6, 0))
			hit_any = true
			qi = minf(max_qi, qi + 6.0)
	if hit_any:
		stats_changed.emit()
		if camera_rig and camera_rig.camera:
			camera_rig.camera.fov = 66.0
			get_tree().create_timer(0.08).timeout.connect(func() -> void:
				if camera_rig and camera_rig.camera:
					camera_rig.camera.fov = 62.0
			)


func take_damage(amount: float, from: Vector3) -> void:
	if dead or invuln > 0.0:
		return
	var dmg := amount
	if guarding:
		var face := -visual.global_transform.basis.z
		var incoming := (global_position - from)
		incoming.y = 0.0
		if incoming.length() > 0.01 and face.dot(incoming.normalized()) > 0.15:
			dmg *= 0.28
			stamina = maxf(0.0, stamina - 10.0)
			_spawn_burst(Color(0.95, 0.86, 0.45), 6)
	hp = maxf(0.0, hp - dmg)
	invuln = 0.45
	hurt_flash = 0.25
	stats_changed.emit()
	var knock := global_position - from
	knock.y = 0.0
	if knock.length() > 0.01:
		velocity += knock.normalized() * 4.5
	if hp <= 0.0:
		dead = true
		died.emit()


func heal(amount: float) -> void:
	hp = minf(max_hp, hp + amount)
	stats_changed.emit()


func restore_full() -> void:
	dead = false
	hp = max_hp
	stamina = max_stamina
	qi = maxf(qi, 40.0)
	invuln = 1.0
	stats_changed.emit()


func _respawn() -> void:
	if world:
		global_position = world.spawn_player
	velocity = Vector3.ZERO
	restore_full()


func _try_interact() -> void:
	var closest: Node3D = null
	var best := 3.3
	for node in get_tree().get_nodes_in_group("npcs"):
		var npc := node as Node3D
		var d := global_position.distance_to(npc.global_position)
		if d < best:
			best = d
			closest = npc
	if closest and closest.has_method("talk"):
		closest.talk()


func nearby_interactable() -> String:
	for node in get_tree().get_nodes_in_group("npcs"):
		var npc := node as Node3D
		if global_position.distance_to(npc.global_position) < 3.3:
			return "按 E 交谈"
	return ""


func _try_herb() -> void:
	if game_state == null or game_state.herbs <= 0:
		return
	if hp >= max_hp:
		return
	game_state.herbs -= 1
	heal(36.0)
	game_state.toast.emit("服下金疮草。")


func _toggle_lock() -> void:
	if lock_target and is_instance_valid(lock_target):
		lock_target = null
		return
	var best := 16.0
	var pick: Node3D = null
	for node in get_tree().get_nodes_in_group("enemies"):
		var enemy := node as Node3D
		if enemy.has_method("is_dead") and enemy.is_dead():
			continue
		var d := global_position.distance_to(enemy.global_position)
		if d < best:
			best = d
			pick = enemy
	lock_target = pick


func _face_nearest_enemy() -> void:
	var best := 3.6
	var pick: Node3D = null
	for node in get_tree().get_nodes_in_group("enemies"):
		var enemy := node as Node3D
		if enemy == null or (enemy.has_method("is_dead") and enemy.is_dead()):
			continue
		var d := global_position.distance_to(enemy.global_position)
		if d < best:
			best = d
			pick = enemy
	if pick:
		var dir := pick.global_position - global_position
		dir.y = 0.0
		if dir.length() > 0.05:
			visual.rotation.y = atan2(-dir.x, -dir.z)
			lock_target = pick


func _face_move_or_lock() -> void:
	var dir := Vector3.ZERO
	if lock_target and is_instance_valid(lock_target):
		dir = lock_target.global_position - global_position
		if camera_rig:
			var to := dir
			to.y = 0.0
			if to.length() > 0.2:
				camera_rig.yaw = lerp_angle(camera_rig.yaw, atan2(-to.x, -to.z), 0.08)
	else:
		dir = Vector3(velocity.x, 0.0, velocity.z)
	dir.y = 0.0
	if dir.length() > 0.4:
		var target_yaw := atan2(-dir.x, -dir.z)
		visual.rotation.y = lerp_angle(visual.rotation.y, target_yaw, 0.22)


func _swing_sword(kind: int) -> void:
	var tw := create_tween()
	sword_pivot.rotation_degrees = Vector3(0, 40, -20)
	var end := Vector3(-10, -70, 25)
	if kind == 3:
		end = Vector3(-40, -20, 50)
	elif kind == 4:
		end = Vector3(0, -90, 0)
	tw.tween_property(sword_pivot, "rotation_degrees", end, 0.12)
	tw.tween_property(sword_pivot, "rotation_degrees", Vector3.ZERO, 0.18)


func _regen(delta: float) -> void:
	var sprinting := Input.is_action_pressed("sprint")
	if not sprinting and dodge_timer <= 0.0:
		stamina = minf(max_stamina, stamina + 16.0 * delta)
	qi = minf(max_qi, qi + 5.5 * delta)
	stats_changed.emit()


func _spawn_burst(color: Color, amount: int) -> void:
	var p := GPUParticles3D.new()
	p.amount = amount
	p.lifetime = 0.45
	p.one_shot = true
	p.explosiveness = 0.9
	p.position = Vector3(0, 1.0, 0)
	var mat := ParticleProcessMaterial.new()
	mat.direction = Vector3(0, 1, 0)
	mat.spread = 80.0
	mat.initial_velocity_min = 1.5
	mat.initial_velocity_max = 3.4
	mat.gravity = Vector3(0, -2, 0)
	mat.color = color
	p.process_material = mat
	var mesh := SphereMesh.new()
	mesh.radius = 0.05
	mesh.height = 0.1
	p.draw_pass_1 = mesh
	add_child(p)
	p.emitting = true
	get_tree().create_timer(0.7).timeout.connect(p.queue_free)


func _part_box(parent: Node3D, pos: Vector3, size: Vector3, color: Color) -> void:
	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	mi.mesh = mesh
	mi.position = pos
	mi.material_override = _mat(color)
	parent.add_child(mi)


func _part_cyl(parent: Node3D, pos: Vector3, radius: float, height: float, color: Color) -> void:
	var mi := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = radius
	mesh.bottom_radius = radius
	mesh.height = height
	mi.mesh = mesh
	mi.position = pos
	mi.material_override = _mat(color)
	parent.add_child(mi)


func _part_sphere(parent: Node3D, pos: Vector3, radius: float, color: Color) -> void:
	var mi := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = radius
	mesh.height = radius * 2.0
	mi.mesh = mesh
	mi.position = pos
	mi.material_override = _mat(color)
	parent.add_child(mi)


func _mat(color: Color) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.7
	return mat
