extends Node3D
class_name WuxiaNpc

@export var npc_name := "路人"
@export var role := "villager"

var game_state: GameState


func _ready() -> void:
	add_to_group("npcs")
	_build_body()
	var lab := Label3D.new()
	lab.text = npc_name
	lab.position = Vector3(0, 2.15, 0)
	lab.font_size = 40
	lab.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	lab.modulate = Color(0.92, 0.86, 0.68)
	var font := load("res://assets/fonts/NotoSansSC-Regular.otf")
	if font:
		lab.font = font
	add_child(lab)


func talk() -> void:
	if game_state == null:
		return
	var lines := PackedStringArray()
	if role == "tea":
		match game_state.quest:
			GameState.Quest.TALK:
				lines = PackedStringArray([
					"客官远来，可是要过河北上？",
					"近日流寇占了山神庙，商旅都不敢走这道。",
					"若肯出手，先清了道上五个毛贼。事成之后，再请你喝一碗热茶。"
				])
			GameState.Quest.HUNT:
				lines = PackedStringArray([
					"山道上还有流寇出没。小心些，他们下手黑。",
					"清掉五个，北山的风才会静一点。"
				])
			GameState.Quest.BOSS:
				lines = PackedStringArray([
					"好身手。可黑风寨主仍盘踞山神庙。",
					"不去掉他，清河渡不得安生。"
				])
			GameState.Quest.RETURN:
				lines = PackedStringArray([
					"寨主既除，河上的船也能重新开了。",
					"清河渡记下你的恩情。前路江湖还长，且饮了这碗茶。"
				])
			GameState.Quest.DONE:
				lines = PackedStringArray([
					"今日无事，茶还温着。侠士若要再坐坐，老朽随时奉陪。"
				])
		game_state.dialogue_requested.emit(npc_name, lines)
	else:
		lines = PackedStringArray([
			"北边竹林里风大，夜里别独自过去。",
			"听说山神庙的香火断了好些日子。",
			"你腰间那柄剑，倒像是走过远路的人。"
		])
		game_state.dialogue_requested.emit(npc_name, lines)


func _build_body() -> void:
	var robe := Color(0.36, 0.42, 0.34) if role == "tea" else Color(0.40, 0.32, 0.24)
	_part_cyl(Vector3(0, 0.9, 0), 0.30, 1.15, robe)
	_part_sphere(Vector3(0, 1.58, 0), 0.21, Color(0.84, 0.70, 0.56))
	_part_cyl(Vector3(0, 1.78, 0), 0.18, 0.12, Color(0.18, 0.14, 0.10))


func _part_cyl(pos: Vector3, radius: float, height: float, color: Color) -> void:
	var mi := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = radius
	mesh.bottom_radius = radius
	mesh.height = height
	mi.mesh = mesh
	mi.position = pos
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mi.material_override = mat
	add_child(mi)


func _part_sphere(pos: Vector3, radius: float, color: Color) -> void:
	var mi := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = radius
	mesh.height = radius * 2.0
	mi.mesh = mesh
	mi.position = pos
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mi.material_override = mat
	add_child(mi)
