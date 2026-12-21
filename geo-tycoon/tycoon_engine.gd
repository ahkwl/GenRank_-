extends RefCounted
class_name TycoonEngine

## GEO 에이전시 타이쿤 핵심 시뮬레이션 엔진 (결정론적 시드 RNG 기반)
## - 4주(턴) × 주당 2행동(AP) 동안 실제 GenRank 초기 순위·AI별 점수·인용 출처 비중·가중치로 1위 도전!

const MAX_WEEKS := 4
const ACTIONS_PER_WEEK := 2
const STARTING_BUDGET := 1200 # 단위: 만 원 (₩1,200만)
const MAX_TRUST := 3

const CHANNEL_SPECS := {
	"blog": {
		"id": "blog",
		"label": "네이버 블로그",
		"cost": 300,
		"staff_index": 1,
		"primary_surface": "naver_ai",
		"secondary_surface": "gemini",
		"base_primary": 11.5,
		"base_secondary": 4.0,
		"trust_shield": false,
		"short_desc": "네이버 AI 집중 공략",
	},
	"youtube": {
		"id": "youtube",
		"label": "유튜브 리뷰",
		"cost": 400,
		"staff_index": 2,
		"primary_surface": "gemini",
		"secondary_surface": "naver_ai",
		"base_primary": 13.0,
		"base_secondary": 5.5,
		"trust_shield": false,
		"short_desc": "Gemini 폭발 + 바이럴",
	},
	"official": {
		"id": "official",
		"label": "공식홈 SEO",
		"cost": 350,
		"staff_index": 3,
		"primary_surface": "chatgpt",
		"secondary_surface": "claude",
		"base_primary": 12.0,
		"base_secondary": 5.0,
		"trust_shield": true,
		"short_desc": "ChatGPT 공략 + 방어",
	},
	"community": {
		"id": "community",
		"label": "커뮤니티 시딩",
		"cost": 250,
		"staff_index": 1,
		"primary_surface": "claude",
		"secondary_surface": "chatgpt",
		"base_primary": 11.5,
		"base_secondary": 4.5,
		"trust_shield": false,
		"short_desc": "Claude 가성비 공략",
	},
	"pitch": {
		"id": "pitch",
		"label": "긴급 브리핑",
		"cost": 0,
		"staff_index": 0,
		"primary_surface": "",
		"secondary_surface": "",
		"base_primary": 0.0,
		"base_secondary": 0.0,
		"trust_shield": true,
		"short_desc": "예산+250만 · 신뢰+1",
	},
}

var rng := RandomNumberGenerator.new()
var category: Dictionary = {}
var client_id := ""
var client_name := ""
var start_rank := 5
var current_rank := 5
var week := 1
var ap := ACTIONS_PER_WEEK
var budget := STARTING_BUDGET
var trust := MAX_TRUST
var trust_shield_active := false
var consecutive_climbs := 0
var finished := false
var outcome := "" # "victory" | "defeat"
var fail_reason := "" # "" | "CONTRACT_TERMINATED" | "TARGET_MISSED"
var grade := ""
var salary_offer := 0

var leaderboard: Array = [] # Array of entity dicts (mutable simulation copy)
var channel_usage: Dictionary = {"blog": 0, "youtube": 0, "official": 0, "community": 0, "pitch": 0}
var week_actions_taken: Array = []
var event_log: Array = []
var last_event: Dictionary = {}
var score_gain_total := 0.0

func start_contract(cat_data: Dictionary, chosen_entity_id: String, seed_val: int = 20270111) -> void:
	rng.seed = seed_val
	category = cat_data.duplicate(true)
	leaderboard = []
	for e in category.get("entities", []):
		var copy: Dictionary = e.duplicate(true)
		copy["sim_score"] = compute_weighted_score(copy.get("surfaces", {}))
		leaderboard.append(copy)
	_sort_leaderboard()

	# 클라이언트 지정 (기본: 4~5위 브랜드)
	var found := false
	for e in leaderboard:
		if str(e.get("id", "")) == chosen_entity_id:
			found = true
			break
	if not found and leaderboard.size() > 0:
		var fallback_idx := mini(leaderboard.size() - 1, 3)
		chosen_entity_id = str(leaderboard[fallback_idx].get("id", ""))

	client_id = chosen_entity_id
	var client := get_client()
	client_name = str(client.get("name", "클라이언트"))
	start_rank = int(client.get("rank", 4))
	current_rank = start_rank

	week = 1
	ap = ACTIONS_PER_WEEK
	budget = STARTING_BUDGET
	trust = MAX_TRUST
	trust_shield_active = false
	consecutive_climbs = 0
	finished = false
	outcome = ""
	fail_reason = ""
	grade = ""
	salary_offer = 0
	score_gain_total = 0.0
	channel_usage = {"blog": 0, "youtube": 0, "official": 0, "community": 0, "pitch": 0}
	week_actions_taken = []
	last_event = {
		"type": "info",
		"title": "클라이언트 수주 완료!",
		"body": "[%s] 현재 #%d위 -> 4주 안에 AI 1위에 도전하세요!" % [client_name, start_rank],
	}
	event_log = [last_event["body"]]

static func compute_weighted_score(surfaces: Dictionary) -> float:
	# GenRank.com 실제 AI 가중치 비율(24:21:19:16 = 합 80) 정규화 적용
	var gpt := float(surfaces.get("chatgpt", 50.0))
	var naver := float(surfaces.get("naver_ai", 50.0))
	var gem := float(surfaces.get("gemini", 50.0))
	var cld := float(surfaces.get("claude", 50.0))
	var weighted := (gpt * 0.24 + naver * 0.21 + gem * 0.19 + cld * 0.16) / 0.80
	return snappedf(weighted, 0.1)

func get_client() -> Dictionary:
	for e in leaderboard:
		if str(e.get("id", "")) == client_id:
			return e
	return leaderboard[0] if leaderboard.size() > 0 else {}

func get_leader() -> Dictionary:
	return leaderboard[0] if leaderboard.size() > 0 else {}

func get_channel_citation_share(channel_id: String) -> int:
	var cites: Dictionary = category.get("citations", {})
	if cites.has(channel_id):
		return int(cites[channel_id].get("share", 20))
	return 20

func get_channel_display_name(channel_id: String) -> String:
	if channel_id == "pitch":
		return "긴급 브리핑"
	var cites: Dictionary = category.get("citations", {})
	if cites.has(channel_id):
		return str(cites[channel_id].get("name", CHANNEL_SPECS[channel_id]["label"]))
	return str(CHANNEL_SPECS[channel_id]["label"])

func can_run_action(channel_id: String) -> Dictionary:
	if finished:
		return {"ok": false, "reason": "이미 계약이 종료되었습니다."}
	if ap <= 0:
		return {"ok": false, "reason": "이번 주 행동력(AP)을 모두 썼습니다. 주간 결산을 누르세요!"}
	if not CHANNEL_SPECS.has(channel_id):
		return {"ok": false, "reason": "알 수 없는 캠페인입니다."}
	var spec: Dictionary = CHANNEL_SPECS[channel_id]
	var cost := int(spec["cost"])
	if budget < cost:
		return {"ok": false, "reason": "예산 부족! (필요 ₩%d만 / 보유 ₩%d만) — 긴급 브리핑으로 예산을 확보하세요." % [cost, budget]}
	return {"ok": true, "cost": cost}

func execute_action(channel_id: String) -> Dictionary:
	var check := can_run_action(channel_id)
	if not bool(check["ok"]):
		return check

	var spec: Dictionary = CHANNEL_SPECS[channel_id]
	var cost := int(spec["cost"])
	budget -= cost
	ap -= 1
	channel_usage[channel_id] = int(channel_usage.get(channel_id, 0)) + 1
	week_actions_taken.append(channel_id)

	var client := get_client()
	var old_score := float(client.get("sim_score", 60.0))

	if channel_id == "pitch":
		budget += 250
		var trust_gained := 1 if trust < MAX_TRUST else 0
		trust = mini(MAX_TRUST, trust + 1)
		trust_shield_active = true
		var msg := "긴급 브리핑 성공! 예산 +₩250만%s" % (" · 신뢰도 +1 회복" if trust_gained > 0 else " · 이번 주 신뢰도 방어")
		event_log.push_front(msg)
		return {
			"ok": true,
			"channel_id": channel_id,
			"staff_index": 0,
			"targets": [],
			"score_delta": 0.0,
			"budget_delta": 250,
			"message": msg,
		}

	# 실제 GenRank 인용 출처 점유율(%)에 비례해 캠페인 효율 증폭!
	var cite_share := get_channel_citation_share(channel_id)
	var share_mult := clampf(0.85 + (float(cite_share) / 45.0), 0.9, 1.85)
	# 같은 채널 연속 도배 시 효율 소폭 체감 (다양한 채널 조합 장려)
	var repeat_count := int(channel_usage[channel_id]) - 1
	var fatigue_mult := clampf(1.0 - float(repeat_count) * 0.12, 0.65, 1.0)
	var jitter := rng.randf_range(0.94, 1.08)

	var p_key := str(spec["primary_surface"])
	var s_key := str(spec["secondary_surface"])
	var p_gain := snappedf(float(spec["base_primary"]) * share_mult * fatigue_mult * jitter, 0.1)
	var s_gain := snappedf(float(spec["base_secondary"]) * share_mult * fatigue_mult, 0.1)

	var surfaces: Dictionary = client["surfaces"]
	surfaces[p_key] = clampf(float(surfaces.get(p_key, 50.0)) + p_gain, 5.0, 99.0)
	surfaces[s_key] = clampf(float(surfaces.get(s_key, 50.0)) + s_gain, 5.0, 99.0)
	if bool(spec["trust_shield"]):
		trust_shield_active = true

	client["sim_score"] = compute_weighted_score(surfaces)
	var score_delta := snappedf(float(client["sim_score"]) - old_score, 0.1)
	score_gain_total += maxf(0.0, score_delta)
	_sort_leaderboard()
	var new_rank := int(get_client().get("rank", current_rank))
	var climbed := new_rank < current_rank
	current_rank = new_rank

	var action_name := get_channel_display_name(channel_id)
	var msg := "%s 집행! (인용 %d%%) %s +%.1f, 종합 +%.1f" % [action_name, cite_share, p_key.to_upper(), p_gain, score_delta]
	event_log.push_front(msg)

	return {
		"ok": true,
		"channel_id": channel_id,
		"staff_index": int(spec["staff_index"]),
		"targets": [p_key, s_key],
		"primary_gain": p_gain,
		"secondary_gain": s_gain,
		"score_delta": score_delta,
		"budget_delta": -cost,
		"climbed": climbed,
		"new_rank": current_rank,
		"message": msg,
	}

func advance_week() -> Dictionary:
	if finished:
		return {"ok": false}

	var prev_rank := current_rank
	var client := get_client()

	# 1) 경쟁 브랜드 주간 자연 변동 (실제 GenRank 전주 상승세 반영)
	for e in leaderboard:
		if str(e.get("id", "")) == client_id:
			continue
		var hist_delta := int(e.get("previous_rank", e.get("rank", 1))) - int(e.get("rank", 1))
		var drift := rng.randf_range(-0.6, 1.4) + (0.6 if hist_delta >= 2 else 0.0)
		var ss: Dictionary = e["surfaces"]
		for m in DataProvider.AI_MODELS:
			var mid := str(m["id"])
			ss[mid] = clampf(float(ss.get(mid, 60.0)) + drift, 10.0, 96.0)
		e["sim_score"] = compute_weighted_score(ss)

	# 2) 주간 돌발 이벤트 (실제 공언급 라이벌 & AI 알고리즘 이벤트)
	var rival := _pick_rival_entity()
	var rival_name := str(rival.get("name", "1위 경쟁사"))
	var event_roll := rng.randi_range(0, 2)
	var shock := false
	var ev := {}

	if event_roll == 0:
		# 경쟁사 반격 이벤트
		var target_m: Dictionary = DataProvider.AI_MODELS[rng.randi_range(0, DataProvider.AI_MODELS.size() - 1)]
		var tid := str(target_m["id"])
		var penalty := 2.0 if trust_shield_active else 4.5
		client["surfaces"][tid] = clampf(float(client["surfaces"][tid]) - penalty, 10.0, 99.0)
		client["sim_score"] = compute_weighted_score(client["surfaces"])
		shock = true
		ev = {
			"type": "danger",
			"title": "경쟁사 반격 경보!",
			"body": "[%s]의 공세로 %s 점수가 -%.1f 하락%s" % [rival_name, target_m["name"], penalty, " (SEO 방어 적용!)" if trust_shield_active else "!"],
		}
	elif event_roll == 1:
		# AI 모델 업데이트 보너스 이벤트
		var top_chan := _get_top_citation_channel()
		var bonus_surface := str(CHANNEL_SPECS[top_chan]["primary_surface"])
		var used_top := int(channel_usage.get(top_chan, 0)) > 0
		if used_top:
			client["surfaces"][bonus_surface] = clampf(float(client["surfaces"][bonus_surface]) + 4.5, 10.0, 99.0)
			client["sim_score"] = compute_weighted_score(client["surfaces"])
			ev = {
				"type": "reward",
				"title": "AI 출처 인용 급증!",
				"body": "주력 출처(%s) 공략 적중! 보너스 점수 +4.5 획득!" % get_channel_display_name(top_chan),
			}
		else:
			ev = {
				"type": "info",
				"title": "주간 AI 알고리즘 스캔",
				"body": "이번 업종은 [%s] 출처 인용 비중이 가장 높습니다!" % get_channel_display_name(top_chan),
			}
	else:
		# 주간 리테이너 추가 수익 + 클라이언트 압박 체크
		var retainer := 200
		budget += retainer
		ev = {
			"type": "reward",
			"title": "주간 운영비 정산",
			"body": "클라이언트 추가 운영비 +₩%d만이 입금되었습니다!" % retainer,
		}

	_sort_leaderboard()
	current_rank = int(get_client().get("rank", current_rank))

	# 순위 상승/정체 판정 -> 신뢰도 영향
	var rank_improved := current_rank < prev_rank or current_rank == 1
	var trust_lost := false
	if rank_improved:
		consecutive_climbs += 1
	else:
		consecutive_climbs = 0
		if week_actions_taken.is_empty() or (current_rank >= start_rank and not trust_shield_active):
			trust = maxi(0, trust - 1)
			trust_lost = true
			shock = true
			ev["type"] = "danger"
			ev["body"] += " (순위 정체로 신뢰도 -1!)"

	last_event = ev
	event_log.push_front("W%d 결산: #%d위 — %s" % [week, current_rank, ev["body"]])
	week_actions_taken.clear()
	trust_shield_active = false

	# 종료 체크 1: 신뢰도 0 (계약 해지!)
	if trust <= 0:
		finished = true
		outcome = "defeat"
		fail_reason = "CONTRACT_TERMINATED"
		grade = "F"
		salary_offer = 0
		return {"ok": true, "finished": true, "shock": true, "climbed": false, "event": ev}

	# 종료 체크 2: 4주차 완료
	if week >= MAX_WEEKS:
		finished = true
		_evaluate_final_ending()
		return {"ok": true, "finished": true, "shock": shock, "climbed": current_rank < prev_rank, "event": ev}

	# 다음 주 시작
	week += 1
	ap = ACTIONS_PER_WEEK
	return {
		"ok": true,
		"finished": false,
		"shock": shock,
		"trust_lost": trust_lost,
		"climbed": current_rank < prev_rank,
		"event": ev,
	}

func _evaluate_final_ending() -> void:
	var climb_diff := start_rank - current_rank
	if current_rank == 1:
		outcome = "victory"
		grade = "S"
		salary_offer = 18000
	elif current_rank == 2:
		outcome = "victory"
		grade = "A"
		salary_offer = 13500
	elif climb_diff >= 1:
		outcome = "victory"
		grade = "B"
		salary_offer = 9500
	else:
		outcome = "defeat"
		fail_reason = "TARGET_MISSED"
		grade = "C"
		salary_offer = 4800

func _sort_leaderboard() -> void:
	leaderboard.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		return float(a.get("sim_score", 0.0)) > float(b.get("sim_score", 0.0))
	)
	for i in range(leaderboard.size()):
		leaderboard[i]["rank"] = i + 1

func _pick_rival_entity() -> Dictionary:
	# 공언급 그래프에 연결된 라이벌 우선 선택
	var co_mentions: Array = category.get("co_mentions", [])
	for cm in co_mentions:
		var s := str(cm.get("source", ""))
		var t := str(cm.get("target", ""))
		var target_id := ""
		if s == client_id:
			target_id = t
		elif t == client_id:
			target_id = s
		if target_id != "":
			for e in leaderboard:
				if str(e.get("id", "")) == target_id:
					return e
	for e in leaderboard:
		if str(e.get("id", "")) != client_id:
			return e
	return {}

func _get_top_citation_channel() -> String:
	var best_id := "blog"
	var best_share := -1
	for cid in ["blog", "youtube", "official", "community"]:
		var sh := get_channel_citation_share(cid)
		if sh > best_share:
			best_share = sh
			best_id = cid
	return best_id

func build_share_report() -> String:
	var title := "[을지로 GEO 기획사] 1위 달성 - S등급" if grade == "S" else ("[을지로 GEO 기획사] 재계약 성공" if outcome == "victory" else "[을지로 GEO 기획사] 계약 종료")
	var top_chan := _get_top_citation_channel()
	return "%s (%s / %s)\n순위 변동: %d위 -> %d위 | 최종 등급: %s | 제안 연봉: %.1f억원\n최다 인용 출처: %s (%d%%)\n측정 주차: %s | 출처: GenRank.com" % [
		title,
		str(category.get("name", "")),
		client_name,
		start_rank,
		current_rank,
		grade,
		float(salary_offer) / 10000.0,
		get_channel_display_name(top_chan),
		get_channel_citation_share(top_chan),
		str(category.get("edition_week", DataProvider.DEFAULT_EDITION_WEEK)),
	]
