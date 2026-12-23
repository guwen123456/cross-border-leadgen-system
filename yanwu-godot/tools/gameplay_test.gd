extends SceneTree

var frames := 0
var main: Node
var failures: PackedStringArray = PackedStringArray()
var stage := 0


func _initialize() -> void:
	var packed := load("res://scenes/main.tscn") as PackedScene
	main = packed.instantiate()
	root.add_child(main)


func _process(_delta: float) -> bool:
	frames += 1
	if main == null or main.player == null:
		return false
	if frames == 10:
		main._start_game()
	if frames == 20:
		_test_combat()
	if frames == 28:
		_test_dialogue_and_quest()
	if frames == 36:
		_finish()
		return true
	return false


func _test_combat() -> void:
	var dummy: Node = null
	for node in get_nodes_in_group("enemies"):
		if node.is_dummy:
			dummy = node
			break
	if dummy == null:
		failures.append("training dummy missing")
		return
	main.player.global_position = dummy.global_position + Vector3(0, 0, 1.6)
	main.player.visual.rotation.y = 0.0
	var before: float = dummy.hp
	main.player.attack_timer = 0.0
	main.player._try_light()
	main.player.attack_timer = 0.16
	main.player.attack_hit_done = false
	main.player._update_attack(0.016)
	if dummy.hp >= before:
		failures.append("light attack did not damage dummy, hp=%s" % str(dummy.hp))
	else:
		print("COMBAT_OK dummy_hp ", before, " -> ", dummy.hp)


func _test_dialogue_and_quest() -> void:
	var tea: Node = null
	for node in get_nodes_in_group("npcs"):
		if node.npc_name == "茶博士":
			tea = node
			break
	if tea == null:
		failures.append("tea master missing")
		return
	main.player.global_position = tea.global_position + Vector3(0, 0, 1.4)
	tea.talk()
	if not main.hud.is_dialogue_open():
		failures.append("dialogue did not open")
		return
	while main.hud.is_dialogue_open():
		main.hud.advance_dialogue()
	if main.game_state.quest != GameState.Quest.HUNT:
		failures.append("quest did not advance to hunt, quest=%s" % str(main.game_state.quest))
	else:
		print("QUEST_OK hunt")
	main.game_state.bandits_defeated = 0
	for i in 5:
		main.game_state.on_bandit_defeated()
	if main.game_state.quest != GameState.Quest.BOSS:
		failures.append("quest did not advance to boss")
	main.game_state.on_boss_defeated()
	if main.game_state.quest != GameState.Quest.RETURN:
		failures.append("quest did not advance to return")
	tea.talk()
	while main.hud.is_dialogue_open():
		main.hud.advance_dialogue()
	if main.game_state.quest != GameState.Quest.DONE:
		failures.append("quest did not complete")
	else:
		print("QUEST_OK done")


func _finish() -> void:
	if failures.is_empty():
		print("GAMEPLAY_OK")
		quit(0)
	else:
		for f in failures:
			push_error(f)
		quit(1)
