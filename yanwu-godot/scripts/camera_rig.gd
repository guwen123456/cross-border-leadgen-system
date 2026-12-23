extends Node3D
class_name CameraRig

@export var mouse_sens := 0.0024
@export var min_pitch := -0.85
@export var max_pitch := 0.32
@export var distance := 5.8
@export var min_distance := 2.4
@export var height := 1.72

var yaw := 0.0
var pitch := -0.14
var target: Node3D
var camera: Camera3D
var look_enabled := false


func _ready() -> void:
	camera = Camera3D.new()
	camera.fov = 60.0
	camera.current = true
	add_child(camera)


func _unhandled_input(event: InputEvent) -> void:
	if not look_enabled:
		return
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		yaw -= event.relative.x * mouse_sens
		pitch = clampf(pitch - event.relative.y * mouse_sens, min_pitch, max_pitch)


func _physics_process(_delta: float) -> void:
	if target == null:
		return
	var pivot := target.global_position + Vector3(0.0, height, 0.0)
	global_position = pivot
	rotation = Vector3(pitch, yaw, 0.0)
	var shoulder := global_transform.basis.x * 0.42 + Vector3(0.0, 0.12, 0.0)
	var desired_local := Vector3(0.42, 0.12, distance)
	var from := pivot + shoulder
	var to := global_transform * desired_local
	var space := get_world_3d().direct_space_state
	var query := PhysicsRayQueryParameters3D.create(from, to)
	query.collision_mask = 1
	if target is CollisionObject3D:
		query.exclude = [(target as CollisionObject3D).get_rid()]
	var hit := space.intersect_ray(query)
	var cam_pos := to
	var use_dist := distance
	if hit:
		var hit_pos: Vector3 = hit.position
		use_dist = maxf(from.distance_to(hit_pos) - 0.22, 0.5)
		var dir := (to - from).normalized()
		cam_pos = from + dir * use_dist
	camera.global_position = cam_pos
	camera.look_at(pivot + Vector3(0.0, 0.08, 0.0), Vector3.UP)
	if target.has_node("Visual"):
		var visual := target.get_node("Visual") as Node3D
		visual.visible = use_dist >= 1.35


func flat_forward() -> Vector3:
	return Vector3(-sin(yaw), 0.0, -cos(yaw))


func flat_right() -> Vector3:
	return Vector3(cos(yaw), 0.0, -sin(yaw))
