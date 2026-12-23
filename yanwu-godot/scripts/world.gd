extends Node3D
class_name QingheWorld

const WORLD_EXTENT := 118.0
const GRID := 97
const WATER_Y := -0.35

var height_noise := FastNoiseLite.new()
var ridge_noise := FastNoiseLite.new()
var detail_noise := FastNoiseLite.new()

var spawn_player := Vector3(0.0, 4.0, 54.0)
var spawn_tea := Vector3(-3.5, 3.0, 36.5)
var spawn_merchant := Vector3(8.5, 3.0, 41.0)
var spawn_boss := Vector3(6.0, 12.0, -86.0)
var herb_spots: Array[Vector3] = []
var bandit_spots: Array[Vector3] = []


func _ready() -> void:
	height_noise.seed = 16016
	height_noise.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	height_noise.frequency = 0.018
	height_noise.fractal_octaves = 4
	ridge_noise.seed = 9081
	ridge_noise.frequency = 0.011
	detail_noise.seed = 441
	detail_noise.frequency = 0.07
	_build_terrain()
	_build_river()
	_build_village()
	_build_bridge()
	_build_shrine()
	_build_vegetation()
	_build_paths_and_props()
	_place_markers()
	_build_bounds()


func river_center(x: float) -> float:
	return 10.0 * sin(x * 0.028) + 4.5 * sin(x * 0.071 + 0.6)


func height_at(x: float, z: float) -> float:
	var h := height_noise.get_noise_2d(x, z) * 9.5
	h += ridge_noise.get_noise_2d(x, z) * 7.0
	h += detail_noise.get_noise_2d(x, z) * 1.1
	var north := clampf((-z - 28.0) / 90.0, 0.0, 1.0)
	h += north * north * 26.0
	var rim := maxf(absf(x), absf(z))
	if rim > 92.0:
		h += (rim - 92.0) * 0.55
	var rz := river_center(x)
	var rd := absf(z - rz)
	if rd < 11.5:
		var t := 1.0 - rd / 11.5
		h = lerpf(h, -1.85, t * t * (3.0 - 2.0 * t))
	h = _flatten(h, x, z, 0.0, 38.0, 17.0, 30.0, 2.15)
	h = _flatten(h, x, z, 6.0, -86.0, 12.0, 22.0, 11.4)
	h = _flatten(h, x, z, 0.0, 10.0, 7.0, 12.0, 1.55)
	return h


func _flatten(h: float, x: float, z: float, cx: float, cz: float, inner: float, outer: float, target: float) -> float:
	var d := Vector2(x - cx, z - cz).length()
	if d >= outer:
		return h
	var w := 1.0 - smoothstep(inner, outer, d)
	return lerpf(h, target, w)


func surface_point(x: float, z: float, lift: float = 0.0) -> Vector3:
	return Vector3(x, height_at(x, z) + lift, z)


func _build_terrain() -> void:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var step := (WORLD_EXTENT * 2.0) / float(GRID - 1)
	var heights: Array[float] = []
	heights.resize(GRID * GRID)
	for iz in GRID:
		for ix in GRID:
			var x := -WORLD_EXTENT + float(ix) * step
			var z := -WORLD_EXTENT + float(iz) * step
			heights[iz * GRID + ix] = height_at(x, z)
	for iz in GRID - 1:
		for ix in GRID - 1:
			var pts: Array[Vector3] = []
			var cols: Array[Color] = []
			for oz in 2:
				for ox in 2:
					var x := -WORLD_EXTENT + float(ix + ox) * step
					var z := -WORLD_EXTENT + float(iz + oz) * step
					var y: float = heights[(iz + oz) * GRID + (ix + ox)]
					pts.append(Vector3(x, y, z))
			var i00 := 0
			var i10 := 1
			var i01 := 2
			var i11 := 3
			_add_tri(st, pts[i00], pts[i10], pts[i11], heights, ix, iz, step)
			_add_tri(st, pts[i00], pts[i11], pts[i01], heights, ix, iz, step)
	st.generate_normals()
	var mesh := st.commit()
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.roughness = 0.92
	mat.metallic = 0.0
	mi.material_override = mat
	add_child(mi)
	var body := StaticBody3D.new()
	body.collision_layer = 1
	body.collision_mask = 0
	var col := CollisionShape3D.new()
	col.shape = mesh.create_trimesh_shape()
	body.add_child(col)
	add_child(body)


func _add_tri(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, _heights: Array[float], _ix: int, _iz: int, _step: float) -> void:
	for p in [a, b, c]:
		st.set_color(_terrain_color(p))
		st.add_vertex(p)


func _terrain_color(p: Vector3) -> Color:
	var n := detail_noise.get_noise_2d(p.x * 1.7, p.z * 1.7)
	var grass := Color(0.22, 0.38, 0.18).lerp(Color(0.30, 0.44, 0.20), n * 0.5 + 0.5)
	var dirt := Color(0.40, 0.32, 0.20)
	var rock := Color(0.36, 0.35, 0.32)
	var sand := Color(0.50, 0.45, 0.32)
	var rz := river_center(p.x)
	var rd := absf(p.z - rz)
	var col := grass
	if p.y > 14.0:
		col = col.lerp(rock, clampf((p.y - 14.0) / 12.0, 0.0, 1.0))
	if rd < 13.0:
		col = col.lerp(sand, clampf(1.0 - rd / 13.0, 0.0, 1.0) * 0.85)
	var village := Vector2(p.x, p.z - 38.0).length()
	if village < 22.0:
		col = col.lerp(dirt, 0.28)
	return col


func _build_river() -> void:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var x := -WORLD_EXTENT
	while x < WORLD_EXTENT:
		var x2 := x + 3.0
		var z1 := river_center(x)
		var z2 := river_center(x2)
		var w := 8.4
		var a := Vector3(x, WATER_Y, z1 - w)
		var b := Vector3(x2, WATER_Y, z2 - w)
		var c := Vector3(x2, WATER_Y, z2 + w)
		var d := Vector3(x, WATER_Y, z1 + w)
		st.set_uv(Vector2(x * 0.05, 0.0))
		st.add_vertex(a)
		st.set_uv(Vector2(x2 * 0.05, 0.0))
		st.add_vertex(b)
		st.set_uv(Vector2(x2 * 0.05, 1.0))
		st.add_vertex(c)
		st.set_uv(Vector2(x * 0.05, 0.0))
		st.add_vertex(a)
		st.set_uv(Vector2(x2 * 0.05, 1.0))
		st.add_vertex(c)
		st.set_uv(Vector2(x * 0.05, 1.0))
		st.add_vertex(d)
		x = x2
	st.generate_normals()
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	var shader := load("res://shaders/water.gdshader") as Shader
	var mat := ShaderMaterial.new()
	mat.shader = shader
	mi.material_override = mat
	add_child(mi)


func _build_village() -> void:
	_house(Vector3(-12.0, 0.0, 34.0), 18.0, 6.2, 4.6, 3.1)
	_house(Vector3(11.5, 0.0, 33.0), -12.0, 5.6, 4.4, 3.0)
	_house(Vector3(-16.5, 0.0, 44.5), 8.0, 5.0, 4.2, 2.8)
	_house(Vector3(15.0, 0.0, 45.0), -20.0, 5.4, 4.0, 2.9)
	_house(Vector3(-4.0, 0.0, 48.5), 4.0, 4.8, 3.8, 2.7)
	_tea_stall(Vector3(-3.5, 0.0, 36.5))
	_well(Vector3(3.2, 0.0, 40.5))
	_lantern(Vector3(-7.5, 0.0, 39.0))
	_lantern(Vector3(6.8, 0.0, 37.2))
	_lantern(Vector3(0.4, 0.0, 46.0))
	_banner(Vector3(-1.2, 0.0, 32.4), "清河渡")
	_training_dummy(Vector3(7.5, 0.0, 50.5))


func _house(pos: Vector3, yaw_deg: float, w: float, d: float, h: float) -> void:
	var root := Node3D.new()
	root.position = surface_point(pos.x, pos.z)
	root.rotation_degrees.y = yaw_deg
	add_child(root)
	_static_box(root, Vector3(0, h * 0.5, 0), Vector3(w, h, d), Color(0.78, 0.72, 0.60))
	_mesh_box(root, Vector3(0, h + 0.08, 0), Vector3(w + 0.35, 0.16, d + 0.35), Color(0.28, 0.18, 0.12))
	_roof(root, w + 1.6, d + 1.8, h + 0.12, 1.35)
	var roof_body := StaticBody3D.new()
	roof_body.position = Vector3(0, h + 0.85, 0)
	var roof_col := CollisionShape3D.new()
	var roof_shape := BoxShape3D.new()
	roof_shape.size = Vector3(w + 1.6, 1.5, d + 1.8)
	roof_col.shape = roof_shape
	roof_body.add_child(roof_col)
	root.add_child(roof_body)
	_mesh_box(root, Vector3(0, h * 0.42, d * 0.5 + 0.03), Vector3(1.1, 1.7, 0.08), Color(0.32, 0.16, 0.10))
	_mesh_box(root, Vector3(-w * 0.28, h * 0.55, d * 0.5 + 0.03), Vector3(0.9, 0.8, 0.06), Color(0.18, 0.22, 0.24))
	_mesh_box(root, Vector3(w * 0.28, h * 0.55, d * 0.5 + 0.03), Vector3(0.9, 0.8, 0.06), Color(0.18, 0.22, 0.24))


func _roof(parent: Node3D, w: float, d: float, y: float, rise: float) -> void:
	var roof := MeshInstance3D.new()
	var prism := PrismMesh.new()
	prism.size = Vector3(w, rise, d)
	roof.mesh = prism
	roof.position = Vector3(0, y + rise * 0.5, 0)
	roof.material_override = _mat(Color(0.16, 0.15, 0.14), 0.74)
	parent.add_child(roof)
	_mesh_box(parent, Vector3(0, y + rise + 0.02, 0), Vector3(w + 0.2, 0.12, 0.22), Color(0.11, 0.10, 0.09))
	_mesh_box(parent, Vector3(0, y + 0.04, -d * 0.5), Vector3(w + 0.15, 0.1, 0.18), Color(0.20, 0.18, 0.16))
	_mesh_box(parent, Vector3(0, y + 0.04, d * 0.5), Vector3(w + 0.15, 0.1, 0.18), Color(0.20, 0.18, 0.16))


func _tea_stall(pos: Vector3) -> void:
	var root := Node3D.new()
	root.position = surface_point(pos.x, pos.z)
	add_child(root)
	_static_box(root, Vector3(0, 0.55, 0), Vector3(3.4, 1.1, 1.6), Color(0.40, 0.26, 0.14))
	for x in [-1.5, 1.5]:
		_mesh_cyl(root, Vector3(x, 1.7, -0.7), 0.08, 2.4, Color(0.30, 0.18, 0.10))
		_mesh_cyl(root, Vector3(x, 1.7, 0.7), 0.08, 2.4, Color(0.30, 0.18, 0.10))
	_mesh_box(root, Vector3(0, 3.25, 0), Vector3(3.8, 0.1, 2.2), Color(0.55, 0.22, 0.16))
	_mesh_box(root, Vector3(0, 1.18, 0), Vector3(3.5, 0.08, 1.7), Color(0.50, 0.34, 0.18))
	_label3d(root, Vector3(0, 3.35, 0), "茶", Color(0.95, 0.86, 0.62))


func _well(pos: Vector3) -> void:
	var root := Node3D.new()
	root.position = surface_point(pos.x, pos.z)
	add_child(root)
	_static_cyl(root, Vector3(0, 0.45, 0), 0.85, 0.9, Color(0.45, 0.44, 0.40))
	_mesh_cyl(root, Vector3(0, 0.92, 0), 0.62, 0.08, Color(0.12, 0.18, 0.20))


func _bridge() -> void:
	pass


func _build_bridge() -> void:
	var z := river_center(0.0)
	var root := Node3D.new()
	root.position = Vector3(0.0, 1.72, z)
	add_child(root)
	_static_box(root, Vector3(0, 0, 0), Vector3(5.2, 0.28, 18.5), Color(0.42, 0.40, 0.36))
	for i in 7:
		var zz := -8.0 + float(i) * 2.6
		_mesh_box(root, Vector3(-2.4, 0.55, zz), Vector3(0.16, 0.9, 0.16), Color(0.36, 0.22, 0.12))
		_mesh_box(root, Vector3(2.4, 0.55, zz), Vector3(0.16, 0.9, 0.16), Color(0.36, 0.22, 0.12))
	_mesh_box(root, Vector3(-2.4, 1.05, 0), Vector3(0.12, 0.12, 18.2), Color(0.36, 0.22, 0.12))
	_mesh_box(root, Vector3(2.4, 1.05, 0), Vector3(0.12, 0.12, 18.2), Color(0.36, 0.22, 0.12))
	_lantern_at(root, Vector3(-2.4, 1.3, -8.2))
	_lantern_at(root, Vector3(2.4, 1.3, 8.2))


func _build_shrine() -> void:
	var root := Node3D.new()
	root.position = surface_point(6.0, -86.0)
	add_child(root)
	_static_box(root, Vector3(0, 0.25, 0), Vector3(16.0, 0.5, 14.0), Color(0.46, 0.44, 0.40))
	_static_box(root, Vector3(0, 2.3, -1.2), Vector3(8.4, 4.2, 6.4), Color(0.62, 0.28, 0.20))
	_roof(root, 10.2, 8.2, 4.4, 1.9)
	for x in [-3.4, 3.4]:
		_mesh_cyl(root, Vector3(x, 2.2, 3.3), 0.22, 4.4, Color(0.45, 0.16, 0.12))
	_mesh_box(root, Vector3(0, 4.5, 3.3), Vector3(8.0, 0.28, 0.4), Color(0.35, 0.12, 0.10))
	_label3d(root, Vector3(0, 5.6, 3.4), "山神庙", Color(0.95, 0.84, 0.55))
	_lantern_at(root, Vector3(-4.6, 0.5, 5.4))
	_lantern_at(root, Vector3(4.6, 0.5, 5.4))
	_banner(Vector3(6.0, 0.0, -78.5), "黑风寨")


func _build_vegetation() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 202616
	for i in 70:
		var x := rng.randf_range(-100.0, 100.0)
		var z := rng.randf_range(-100.0, 100.0)
		if Vector2(x, z - 38.0).length() < 24.0:
			continue
		if absf(z - river_center(x)) < 12.0:
			continue
		if Vector2(x - 6.0, z + 86.0).length() < 16.0:
			continue
		if absf(x) < 4.0 and z > 8.0 and z < 54.0:
			continue
		_tree(Vector3(x, 0.0, z), rng.randf_range(0.85, 1.35), rng.randf() > 0.72)
	for i in 46:
		var x := rng.randf_range(52.0, 96.0)
		var z := rng.randf_range(-48.0, 18.0)
		if absf(z - river_center(x)) < 12.0:
			continue
		_bamboo(Vector3(x, 0.0, z), rng.randf_range(0.9, 1.4))
	for i in 28:
		var x := rng.randf_range(-100.0, 100.0)
		var z := rng.randf_range(-100.0, 100.0)
		if absf(z - river_center(x)) < 11.0:
			continue
		_rock(Vector3(x, 0.0, z), rng.randf_range(0.6, 1.6))


func _tree(pos: Vector3, scale: float, pine: bool) -> void:
	var root := Node3D.new()
	root.position = surface_point(pos.x, pos.z)
	root.scale = Vector3.ONE * scale
	add_child(root)
	_static_cyl(root, Vector3(0, 1.3, 0), 0.18, 2.6, Color(0.28, 0.18, 0.10))
	if pine:
		_mesh_cyl(root, Vector3(0, 3.3, 0), 1.35, 2.4, Color(0.18, 0.30, 0.20), true)
		_mesh_cyl(root, Vector3(0, 4.6, 0), 0.95, 1.8, Color(0.16, 0.28, 0.18), true)
	else:
		_mesh_sphere(root, Vector3(0, 3.3, 0), 1.45, Color(0.24, 0.36, 0.20))
		_mesh_sphere(root, Vector3(0.6, 3.0, 0.3), 0.9, Color(0.28, 0.38, 0.22))


func _bamboo(pos: Vector3, scale: float) -> void:
	var root := Node3D.new()
	root.position = surface_point(pos.x, pos.z)
	add_child(root)
	for i in 3:
		var ox := float(i - 1) * 0.28
		var h := (4.6 + float(i) * 0.5) * scale
		_mesh_cyl(root, Vector3(ox, h * 0.5, 0.1 * float(i)), 0.07, h, Color(0.42, 0.52, 0.24))
		_mesh_sphere(root, Vector3(ox + 0.25, h * 0.82, 0.0), 0.38, Color(0.30, 0.44, 0.20))


func _rock(pos: Vector3, scale: float) -> void:
	var root := Node3D.new()
	root.position = surface_point(pos.x, pos.z)
	add_child(root)
	var mi := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = 0.7 * scale
	mesh.height = 0.9 * scale
	mi.mesh = mesh
	mi.position.y = 0.25 * scale
	mi.scale = Vector3(1.2, 0.7, 1.0)
	mi.material_override = _mat(Color(0.40, 0.39, 0.36), 0.95)
	root.add_child(mi)


func _build_paths_and_props() -> void:
	for i in 16:
		var z := 50.0 - float(i) * 2.3
		_mesh_box_world(Vector3(0.0, 0.0, z), Vector3(1.6, 0.08, 1.5), Color(0.50, 0.47, 0.40))
	_lantern(Vector3(-2.2, 0.0, 22.0))
	_lantern(Vector3(2.2, 0.0, -8.0))
	_lantern(Vector3(-1.8, 0.0, -40.0))
	_lantern(Vector3(3.4, 0.0, -68.0))


func _place_markers() -> void:
	spawn_player = surface_point(0.0, 54.0, 1.1)
	spawn_tea = surface_point(-3.5, 38.4, 0.0)
	spawn_merchant = surface_point(8.5, 41.0, 0.0)
	spawn_boss = surface_point(6.0, -78.0, 1.1)
	bandit_spots = [
		surface_point(-18.0, 8.0, 1.1),
		surface_point(16.0, -6.0, 1.1),
		surface_point(-10.0, -28.0, 1.1),
		surface_point(14.0, -46.0, 1.1),
		surface_point(-6.0, -62.0, 1.1),
		surface_point(22.0, -70.0, 1.1),
		surface_point(40.0, -18.0, 1.1),
	]
	herb_spots = [
		surface_point(-22.0, 46.0, 0.2),
		surface_point(20.0, 28.0, 0.2),
		surface_point(-30.0, -12.0, 0.2),
		surface_point(28.0, -36.0, 0.2),
		surface_point(8.0, -58.0, 0.2),
		surface_point(-14.0, -74.0, 0.2),
	]


func _build_bounds() -> void:
	var extent := WORLD_EXTENT - 2.0
	_wall(Vector3(0, 20, -extent), Vector3(extent * 2.0, 40, 2))
	_wall(Vector3(0, 20, extent), Vector3(extent * 2.0, 40, 2))
	_wall(Vector3(-extent, 20, 0), Vector3(2, 40, extent * 2.0))
	_wall(Vector3(extent, 20, 0), Vector3(2, 40, extent * 2.0))


func _wall(pos: Vector3, size: Vector3) -> void:
	var body := StaticBody3D.new()
	body.position = pos
	var col := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = size
	col.shape = shape
	body.add_child(col)
	add_child(body)


func _training_dummy(pos: Vector3) -> void:
	var dummy := CharacterBody3D.new()
	dummy.set_script(load("res://scripts/enemy.gd"))
	dummy.position = surface_point(pos.x, pos.z, 1.0)
	dummy.setup(false, true)
	add_child(dummy)


func _lantern(pos: Vector3) -> void:
	var root := Node3D.new()
	root.position = surface_point(pos.x, pos.z)
	add_child(root)
	_lantern_at(root, Vector3.ZERO)


func _lantern_at(parent: Node3D, pos: Vector3) -> void:
	_mesh_cyl(parent, pos + Vector3(0, 1.1, 0), 0.05, 2.2, Color(0.22, 0.14, 0.08))
	_mesh_box(parent, pos + Vector3(0, 2.15, 0), Vector3(0.38, 0.48, 0.38), Color(0.78, 0.28, 0.16))
	var light := OmniLight3D.new()
	light.position = pos + Vector3(0, 2.15, 0)
	light.light_color = Color(1.0, 0.72, 0.38)
	light.light_energy = 1.6
	light.omni_range = 8.0
	parent.add_child(light)


func _banner(pos: Vector3, text: String) -> void:
	var root := Node3D.new()
	root.position = surface_point(pos.x, pos.z)
	add_child(root)
	_mesh_cyl(root, Vector3(0, 1.8, 0), 0.06, 3.6, Color(0.25, 0.16, 0.10))
	_mesh_box(root, Vector3(0.7, 2.9, 0), Vector3(1.4, 1.5, 0.05), Color(0.55, 0.16, 0.14))
	_label3d(root, Vector3(0.7, 2.9, 0.06), text, Color(0.95, 0.88, 0.70))


func _label3d(parent: Node3D, pos: Vector3, text: String, color: Color) -> void:
	var lab := Label3D.new()
	lab.text = text
	lab.position = pos
	lab.font_size = 64
	lab.modulate = color
	lab.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	lab.outline_size = 8
	var font := load("res://assets/fonts/NotoSansSC-Regular.otf")
	if font:
		lab.font = font
	parent.add_child(lab)


func _static_box(parent: Node3D, pos: Vector3, size: Vector3, color: Color) -> void:
	_mesh_box(parent, pos, size, color)
	var body := StaticBody3D.new()
	body.position = pos
	var col := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = size
	col.shape = shape
	body.add_child(col)
	parent.add_child(body)


func _static_cyl(parent: Node3D, pos: Vector3, radius: float, height: float, color: Color) -> void:
	_mesh_cyl(parent, pos, radius, height, color)
	var body := StaticBody3D.new()
	body.position = pos
	var col := CollisionShape3D.new()
	var shape := CylinderShape3D.new()
	shape.radius = radius
	shape.height = height
	col.shape = shape
	body.add_child(col)
	parent.add_child(body)


func _mesh_box(parent: Node3D, pos: Vector3, size: Vector3, color: Color) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	mi.mesh = mesh
	mi.position = pos
	mi.material_override = _mat(color, 0.86)
	parent.add_child(mi)
	return mi


func _mesh_box_world(pos: Vector3, size: Vector3, color: Color) -> void:
	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	mi.mesh = mesh
	mi.position = surface_point(pos.x, pos.z, size.y * 0.5)
	mi.material_override = _mat(color, 0.9)
	add_child(mi)


func _mesh_cyl(parent: Node3D, pos: Vector3, radius: float, height: float, color: Color, cone: bool = false) -> void:
	var mi := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = 0.02 if cone else radius
	mesh.bottom_radius = radius
	mesh.height = height
	mi.mesh = mesh
	mi.position = pos
	mi.material_override = _mat(color, 0.88)
	parent.add_child(mi)


func _mesh_sphere(parent: Node3D, pos: Vector3, radius: float, color: Color) -> void:
	var mi := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = radius
	mesh.height = radius * 2.0
	mi.mesh = mesh
	mi.position = pos
	mi.material_override = _mat(color, 0.9)
	parent.add_child(mi)


func _mat(color: Color, roughness: float) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = roughness
	return mat
