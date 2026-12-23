extends Node
class_name GameState

signal quest_changed
signal toast(text: String)
signal dialogue_requested(speaker: String, lines: PackedStringArray)

enum Quest { TALK, HUNT, BOSS, RETURN, DONE }

var quest: Quest = Quest.TALK
var bandits_needed: int = 5
var bandits_defeated: int = 0
var boss_defeated: bool = false
var herbs: int = 0
var started: bool = false
var dialogue_open: bool = false


func quest_title() -> String:
	return "清河渡 · 山道不平"


func quest_text() -> String:
	match quest:
		Quest.TALK:
			return "与茶摊的茶博士交谈"
		Quest.HUNT:
			return "清剿山道流寇  %d / %d" % [bandits_defeated, bandits_needed]
		Quest.BOSS:
			return "前往北山山神庙，击败黑风寨主"
		Quest.RETURN:
			return "返回茶摊，向茶博士复命"
		Quest.DONE:
			return "清河渡暂得安宁"
	return ""


func on_talked_to_tea_master() -> void:
	if quest == Quest.TALK:
		quest = Quest.HUNT
		quest_changed.emit()
		toast.emit("新目标：清剿山道流寇")
	elif quest == Quest.RETURN:
		quest = Quest.DONE
		quest_changed.emit()
		toast.emit("任务完成：清河渡暂得安宁")


func on_bandit_defeated() -> void:
	if quest != Quest.HUNT:
		return
	bandits_defeated = mini(bandits_needed, bandits_defeated + 1)
	quest_changed.emit()
	if bandits_defeated >= bandits_needed:
		quest = Quest.BOSS
		quest_changed.emit()
		toast.emit("山道稍靖。黑风寨主仍盘踞山神庙。")


func on_boss_defeated() -> void:
	boss_defeated = true
	if quest == Quest.BOSS or quest == Quest.HUNT:
		quest = Quest.RETURN
		quest_changed.emit()
		toast.emit("黑风寨主已伏诛，回茶摊复命。")


func add_herb() -> void:
	herbs += 1
	toast.emit("采得金疮草，气血稍复。")
