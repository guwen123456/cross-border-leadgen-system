extends CanvasLayer
class_name WuxiaHud

signal start_pressed
signal resume_pressed
signal dialogue_advanced
signal dialogue_closed

var font: Font
var player: WuxiaPlayer
var game_state: GameState
var world: QingheWorld

var hp_bar: ProgressBar
var stamina_bar: ProgressBar
var qi_bar: ProgressBar
var quest_label: Label
var prompt_label: Label
var toast_label: Label
var herb_label: Label
var clock_label: Label
var minimap: Control
var title_root: Control
var pause_root: Control
var death_root: Control
var dialogue_root: Control
var dialogue_speaker: Label
var dialogue_body: Label
var help_label: Label
var crosshair: Label

var toast_timer := 0.0
var dialogue_lines: PackedStringArray = PackedStringArray()
var dialogue_index := 0
var day_time := 0.32


func _ready() -> void:
	layer = 10
	font = load("res://assets/fonts/NotoSansSC-Regular.otf")
	_build()


func bind(p: WuxiaPlayer, gs: GameState, w: QingheWorld) -> void:
	player = p
	game_state = gs
	world = w
	game_state.quest_changed.connect(_refresh_quest)
	game_state.toast.connect(show_toast)
	player.stats_changed.connect(_refresh_stats)
	_refresh_quest()
	_refresh_stats()


func _process(delta: float) -> void:
	if toast_timer > 0.0:
		toast_timer -= delta
		if toast_timer <= 0.0:
			toast_label.visible = false
	if player and game_state and game_state.started:
		prompt_label.text = player.nearby_interactable()
		prompt_label.visible = prompt_label.text != "" and not game_state.dialogue_open
		minimap.queue_redraw()
		clock_label.text = _clock_text()
		herb_label.text = "金疮草  %d    按 R 服用" % game_state.herbs


func show_title(visible_now: bool) -> void:
	title_root.visible = visible_now


func show_pause(visible_now: bool) -> void:
	pause_root.visible = visible_now


func show_death(visible_now: bool) -> void:
	death_root.visible = visible_now


func show_toast(text: String) -> void:
	toast_label.text = text
	toast_label.visible = true
	toast_timer = 2.6


func open_dialogue(speaker: String, lines: PackedStringArray) -> void:
	dialogue_lines = lines
	dialogue_index = 0
	dialogue_speaker.text = speaker
	dialogue_body.text = lines[0] if lines.size() > 0 else ""
	dialogue_root.visible = true
	if game_state:
		game_state.dialogue_open = true


func advance_dialogue() -> void:
	if not dialogue_root.visible:
		return
	dialogue_index += 1
	if dialogue_index >= dialogue_lines.size():
		dialogue_root.visible = false
		if game_state:
			game_state.dialogue_open = false
		dialogue_closed.emit()
	else:
		dialogue_body.text = dialogue_lines[dialogue_index]
		dialogue_advanced.emit()


func is_dialogue_open() -> bool:
	return dialogue_root.visible


func _refresh_stats() -> void:
	if player == null:
		return
	hp_bar.max_value = player.max_hp
	hp_bar.value = player.hp
	stamina_bar.max_value = player.max_stamina
	stamina_bar.value = player.stamina
	qi_bar.max_value = player.max_qi
	qi_bar.value = player.qi


func _refresh_quest() -> void:
	if game_state:
		quest_label.text = "%s\n%s" % [game_state.quest_title(), game_state.quest_text()]


func _clock_text() -> String:
	var hours := int(day_time * 24.0) % 24
	var minutes := int(fmod(day_time * 24.0 * 60.0, 60.0))
	return "时辰  %02d:%02d" % [hours, minutes]


func _build() -> void:
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)

	var stats_panel := _panel(root, Vector2(20, 18), Vector2(310, 118))
	var bars := VBoxContainer.new()
	bars.position = Vector2(12, 10)
	bars.custom_minimum_size = Vector2(286, 96)
	stats_panel.add_child(bars)
	hp_bar = _bar(bars, "气血", Color(0.72, 0.18, 0.16))
	stamina_bar = _bar(bars, "体力", Color(0.78, 0.66, 0.28))
	qi_bar = _bar(bars, "内力", Color(0.32, 0.58, 0.78))

	var quest_panel := _panel(root, Vector2(20, 148), Vector2(360, 118))
	quest_label = _label(quest_panel, Vector2(12, 8), Vector2(336, 58), 18, Color(0.93, 0.88, 0.74))
	herb_label = _label(quest_panel, Vector2(12, 66), Vector2(336, 22), 16, Color(0.78, 0.86, 0.62))
	clock_label = _label(quest_panel, Vector2(12, 88), Vector2(220, 22), 15, Color(0.75, 0.72, 0.64))

	minimap = Control.new()
	minimap.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	minimap.offset_left = -196
	minimap.offset_right = -28
	minimap.offset_top = 24
	minimap.offset_bottom = 192
	minimap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	minimap.draw.connect(_draw_minimap)
	root.add_child(minimap)

	var help_panel := PanelContainer.new()
	help_panel.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	help_panel.offset_left = 20
	help_panel.offset_top = -78
	help_panel.offset_right = 760
	help_panel.offset_bottom = -16
	help_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var help_style := StyleBoxFlat.new()
	help_style.bg_color = Color(0.06, 0.05, 0.04, 0.72)
	help_style.set_content_margin_all(10)
	help_panel.add_theme_stylebox_override("panel", help_style)
	root.add_child(help_panel)
	help_label = Label.new()
	help_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_apply_font(help_label, 15, Color(0.86, 0.82, 0.72))
	help_label.text = "WASD 移动   鼠标 视角   Shift 轻功   Space 跳跃/二段跳   F 闪避\n左键 轻击连招   右键 重击   Q 剑气   C 格挡   E 交谈   Tab 锁敌   R 用药   Esc 暂停"
	help_panel.add_child(help_label)

	prompt_label = _label(root, Vector2(0, 0), Vector2(400, 36), 22, Color(0.96, 0.90, 0.70))
	prompt_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	prompt_label.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	prompt_label.offset_left = -200
	prompt_label.offset_right = 200
	prompt_label.offset_top = -130
	prompt_label.offset_bottom = -94
	prompt_label.visible = false

	toast_label = _label(root, Vector2(0, 96), Vector2(700, 36), 22, Color(0.98, 0.90, 0.62))
	toast_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	toast_label.set_anchors_preset(Control.PRESET_CENTER_TOP)
	toast_label.offset_left = -350
	toast_label.offset_right = 350
	toast_label.offset_top = 88
	toast_label.offset_bottom = 124
	toast_label.visible = false

	crosshair = _label(root, Vector2(0, 0), Vector2(24, 24), 22, Color(0.95, 0.92, 0.82, 0.7))
	crosshair.text = "·"
	crosshair.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	crosshair.set_anchors_preset(Control.PRESET_CENTER)
	crosshair.offset_left = -12
	crosshair.offset_right = 12
	crosshair.offset_top = -12
	crosshair.offset_bottom = 12

	title_root = _overlay(root, Color(0.05, 0.04, 0.035, 0.72))
	var title := _label(title_root, Vector2(0, 0), Vector2(800, 80), 64, Color(0.95, 0.88, 0.70))
	title.text = "清 河 渡"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.set_anchors_preset(Control.PRESET_CENTER)
	title.offset_left = -400
	title.offset_right = 400
	title.offset_top = -150
	title.offset_bottom = -70
	var sub := _label(title_root, Vector2(0, 0), Vector2(800, 40), 22, Color(0.78, 0.72, 0.60))
	sub.text = "武侠开放世界原型  ·  燕云风物"
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sub.set_anchors_preset(Control.PRESET_CENTER)
	sub.offset_left = -400
	sub.offset_right = 400
	sub.offset_top = -60
	sub.offset_bottom = -20
	var start_btn := _button(title_root, "踏入江湖")
	start_btn.set_anchors_preset(Control.PRESET_CENTER)
	start_btn.offset_left = -110
	start_btn.offset_right = 110
	start_btn.offset_top = 30
	start_btn.offset_bottom = 78
	start_btn.pressed.connect(func() -> void: start_pressed.emit())
	var hint := _label(title_root, Vector2(0, 0), Vector2(800, 40), 16, Color(0.70, 0.66, 0.56))
	hint.text = "第三人称探索清河渡，以剑与轻功平定山道。"
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint.set_anchors_preset(Control.PRESET_CENTER)
	hint.offset_left = -400
	hint.offset_right = 400
	hint.offset_top = 96
	hint.offset_bottom = 136

	pause_root = _overlay(root, Color(0.04, 0.03, 0.03, 0.62))
	pause_root.visible = false
	var pause_title := _label(pause_root, Vector2(0, 0), Vector2(400, 50), 36, Color(0.93, 0.88, 0.74))
	pause_title.text = "且歇片刻"
	pause_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pause_title.set_anchors_preset(Control.PRESET_CENTER)
	pause_title.offset_left = -200
	pause_title.offset_right = 200
	pause_title.offset_top = -80
	pause_title.offset_bottom = -30
	var resume_btn := _button(pause_root, "继续江湖")
	resume_btn.set_anchors_preset(Control.PRESET_CENTER)
	resume_btn.offset_left = -110
	resume_btn.offset_right = 110
	resume_btn.offset_top = 10
	resume_btn.offset_bottom = 58
	resume_btn.pressed.connect(func() -> void: resume_pressed.emit())

	death_root = _overlay(root, Color(0.08, 0.02, 0.02, 0.7))
	death_root.visible = false
	var death_title := _label(death_root, Vector2(0, 0), Vector2(600, 50), 36, Color(0.92, 0.78, 0.70))
	death_title.text = "气血耗尽"
	death_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	death_title.set_anchors_preset(Control.PRESET_CENTER)
	death_title.offset_left = -300
	death_title.offset_right = 300
	death_title.offset_top = -70
	death_title.offset_bottom = -20
	var death_hint := _label(death_root, Vector2(0, 0), Vector2(600, 40), 18, Color(0.8, 0.72, 0.64))
	death_hint.text = "按 R 或点击下方，于渡口重新起身"
	death_hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	death_hint.set_anchors_preset(Control.PRESET_CENTER)
	death_hint.offset_left = -300
	death_hint.offset_right = 300
	death_hint.offset_top = -10
	death_hint.offset_bottom = 30
	var revive_btn := _button(death_root, "再入江湖")
	revive_btn.set_anchors_preset(Control.PRESET_CENTER)
	revive_btn.offset_left = -110
	revive_btn.offset_right = 110
	revive_btn.offset_top = 46
	revive_btn.offset_bottom = 94
	revive_btn.pressed.connect(func() -> void: resume_pressed.emit())

	dialogue_root = PanelContainer.new()
	dialogue_root.visible = false
	dialogue_root.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	dialogue_root.offset_left = -420
	dialogue_root.offset_right = 420
	dialogue_root.offset_top = -248
	dialogue_root.offset_bottom = -88
	var panel_style := StyleBoxFlat.new()
	panel_style.bg_color = Color(0.08, 0.07, 0.05, 0.88)
	panel_style.border_color = Color(0.62, 0.52, 0.34)
	panel_style.set_border_width_all(1)
	panel_style.set_content_margin_all(18)
	dialogue_root.add_theme_stylebox_override("panel", panel_style)
	root.add_child(dialogue_root)
	var dv := VBoxContainer.new()
	dialogue_root.add_child(dv)
	dialogue_speaker = Label.new()
	_apply_font(dialogue_speaker, 22, Color(0.92, 0.78, 0.42))
	dv.add_child(dialogue_speaker)
	dialogue_body = Label.new()
	dialogue_body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_apply_font(dialogue_body, 20, Color(0.93, 0.90, 0.82))
	dv.add_child(dialogue_body)
	var dhint := Label.new()
	dhint.text = "按 E / 空格 / 鼠标左键 继续"
	_apply_font(dhint, 14, Color(0.70, 0.66, 0.56))
	dv.add_child(dhint)


func _draw_minimap() -> void:
	var rect := Rect2(Vector2.ZERO, minimap.size)
	minimap.draw_rect(rect, Color(0.07, 0.06, 0.05, 0.72), true)
	minimap.draw_rect(rect, Color(0.62, 0.52, 0.34, 0.9), false, 1.5)
	if world == null or player == null:
		return
	var scale := minimap.size.x / (QingheWorld.WORLD_EXTENT * 2.0)
	var origin := minimap.size * 0.5
	# river
	var prev := Vector2.ZERO
	for i in 25:
		var x := -QingheWorld.WORLD_EXTENT + float(i) * (QingheWorld.WORLD_EXTENT * 2.0 / 24.0)
		var z := world.river_center(x)
		var p := origin + Vector2(x, z) * scale
		if i > 0:
			minimap.draw_line(prev, p, Color(0.30, 0.48, 0.50, 0.9), 3.0)
		prev = p
	_blip(world.spawn_tea, origin, scale, Color(0.90, 0.78, 0.40), 4.0)
	_blip(world.spawn_boss, origin, scale, Color(0.78, 0.22, 0.18), 4.5)
	for node in get_tree().get_nodes_in_group("enemies"):
		var e := node as Node3D
		if e and is_instance_valid(e):
			_blip(e.global_position, origin, scale, Color(0.82, 0.32, 0.24), 3.0)
	_blip(player.global_position, origin, scale, Color(0.92, 0.92, 0.86), 4.5)


func _blip(world_pos: Vector3, origin: Vector2, scale: float, color: Color, radius: float) -> void:
	var p := origin + Vector2(world_pos.x, world_pos.z) * scale
	minimap.draw_circle(p, radius, color)


func _bar(parent: Control, caption: String, color: Color) -> ProgressBar:
	var row := HBoxContainer.new()
	parent.add_child(row)
	var lab := Label.new()
	lab.text = caption
	lab.custom_minimum_size = Vector2(48, 18)
	_apply_font(lab, 16, Color(0.90, 0.86, 0.76))
	row.add_child(lab)
	var bar := ProgressBar.new()
	bar.custom_minimum_size = Vector2(220, 16)
	bar.show_percentage = false
	bar.max_value = 100
	bar.value = 100
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color(0.08, 0.07, 0.06, 0.8)
	var fill := StyleBoxFlat.new()
	fill.bg_color = color
	bar.add_theme_stylebox_override("background", bg)
	bar.add_theme_stylebox_override("fill", fill)
	row.add_child(bar)
	return bar


func _label(parent: Control, pos: Vector2, size: Vector2, font_size: int, color: Color) -> Label:
	var lab := Label.new()
	lab.position = pos
	lab.size = size
	lab.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_apply_font(lab, font_size, color)
	parent.add_child(lab)
	return lab


func _apply_font(lab: Label, font_size: int, color: Color) -> void:
	if font:
		lab.add_theme_font_override("font", font)
	lab.add_theme_font_size_override("font_size", font_size)
	lab.add_theme_color_override("font_color", color)


func _panel(parent: Control, pos: Vector2, size: Vector2) -> Panel:
	var panel := Panel.new()
	panel.position = pos
	panel.size = size
	panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.06, 0.05, 0.04, 0.72)
	style.border_color = Color(0.55, 0.46, 0.30, 0.7)
	style.set_border_width_all(1)
	panel.add_theme_stylebox_override("panel", style)
	parent.add_child(panel)
	return panel


func _overlay(parent: Control, color: Color) -> ColorRect:
	var rect := ColorRect.new()
	rect.color = color
	rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	rect.mouse_filter = Control.MOUSE_FILTER_STOP
	parent.add_child(rect)
	return rect


func _button(parent: Control, text: String) -> Button:
	var btn := Button.new()
	btn.text = text
	if font:
		btn.add_theme_font_override("font", font)
	btn.add_theme_font_size_override("font_size", 22)
	parent.add_child(btn)
	return btn
