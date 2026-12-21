extends SceneTree

## GEO 에이전시 타이쿤 프로젝트 전용 헤드리스 로직·회귀 테스트 스위트

const DataProviderScript = preload("res://data_provider.gd")
const TycoonEngineScript = preload("res://tycoon_engine.gd")

var _failed := 0
var _passed := 0

func _assert_true(cond: bool, msg: String) -> void:
	if cond:
		_passed += 1
		print("[PASS] %s" % msg)
	else:
		_failed += 1
		printerr("[FAIL] %s" % msg)

func _initialize() -> void:
	call_deferred("_run_all")

func _run_all() -> void:
	print("=== GEO 에이전시 타이쿤 헤드리스 테스트 시작 ===")
	_test_data_axes_and_regional()
	_test_deterministic_replay()
	_test_citation_share_scaling()
	_test_budget_guard_and_pitch()
	_test_full_victory_playthrough()
	_test_contract_terminated_failure()
	_test_share_report_attribution()
	await _test_tutorial_4step_flow()

	print("=== 결과: passed=%d failed=%d ===" % [_passed, _failed])
	quit(0 if _failed == 0 else 1)

func _test_data_axes_and_regional() -> void:
	var cats := DataProviderScript.get_fallback_categories()
	_assert_true(cats.size() >= 4, "최소 4개 카테고리(전국+지역) 존재")
	var has_regional := false
	for c in cats:
		if str(c.get("key", "")) == "gangnam-dental":
			has_regional = true
		_assert_true(str(c.get("edition_week", "")) != "", "카테고리 %s 측정 주차 표기" % c.get("key"))
		_assert_true((c.get("citations", {}) as Dictionary).size() == 4, "카테고리 %s 4대 출처 데이터 완비" % c.get("key"))
	_assert_true(has_regional, "지역 지수 카테고리(강남구 치과) 포함")

func _test_deterministic_replay() -> void:
	var cat: Dictionary = DataProviderScript.get_fallback_categories()[0]
	var e1: TycoonEngine = TycoonEngineScript.new()
	var e2: TycoonEngine = TycoonEngineScript.new()
	e1.start_contract(cat, "ediya", 777)
	e2.start_contract(cat, "ediya", 777)
	for act in ["blog", "official"]:
		e1.execute_action(act)
		e2.execute_action(act)
	e1.advance_week()
	e2.advance_week()
	_assert_true(
		e1.current_rank == e2.current_rank and e1.budget == e2.budget and is_equal_approx(float(e1.get_client()["sim_score"]), float(e2.get_client()["sim_score"])),
		"동일 시드+행동 시퀀스 결정론적 리플레이 일치"
	)

func _test_citation_share_scaling() -> void:
	var cats := DataProviderScript.get_fallback_categories()
	var dental: Dictionary = cats[3] # blog share 42%
	var ai_tools: Dictionary = cats[2] # blog share 24%
	var e_dental: TycoonEngine = TycoonEngineScript.new()
	var e_ai: TycoonEngine = TycoonEngineScript.new()
	e_dental.start_contract(dental, "gn-clear", 101)
	e_ai.start_contract(ai_tools, "canva", 101)
	var r1 := e_dental.execute_action("blog")
	var r2 := e_ai.execute_action("blog")
	_assert_true(float(r1["primary_gain"]) > float(r2["primary_gain"]), "인용 비중 높은 업종(42%%)이 낮은 업종(24%%)보다 블로그 효율 높음")

func _test_budget_guard_and_pitch() -> void:
	var cat: Dictionary = DataProviderScript.get_fallback_categories()[0]
	var e: TycoonEngine = TycoonEngineScript.new()
	e.start_contract(cat, "ediya", 42)
	e.budget = 100
	var blocked := e.execute_action("youtube")
	_assert_true(not bool(blocked["ok"]), "예산 부족 시 고비용 캠페인 차단")
	var pitched := e.execute_action("pitch")
	_assert_true(bool(pitched["ok"]) and e.budget == 350, "긴급 브리핑으로 예산 +250만 확보")

func _test_full_victory_playthrough() -> void:
	var cat: Dictionary = DataProviderScript.get_fallback_categories()[0]
	var e: TycoonEngine = TycoonEngineScript.new()
	e.start_contract(cat, "ediya", 2027)
	# 전략적 멀티채널 투자(블로그·유튜브·공식홈·커뮤니티)로 4주 완주
	var plan := [["blog", "official"], ["youtube", "community"], ["blog", "pitch"], ["official", "youtube"]]
	for wk in range(4):
		for act in plan[wk]:
			if bool(e.can_run_action(act)["ok"]):
				e.execute_action(act)
		e.advance_week()
	_assert_true(e.finished, "4주차 결산 후 정상 종료")
	_assert_true(e.current_rank < e.start_rank, "전략적 캠페인으로 순위 상승 (#%d -> #%d)" % [e.start_rank, e.current_rank])
	_assert_true(e.outcome == "victory", "승리 엔딩 도달 (grade=%s)" % e.grade)

func _test_contract_terminated_failure() -> void:
	var cat: Dictionary = DataProviderScript.get_fallback_categories()[0]
	var e: TycoonEngine = TycoonEngineScript.new()
	e.start_contract(cat, "paikdabang", 999)
	# 아무 행동도 안 하고 방치 -> 신뢰도 고갈로 계약 해지 검증
	for _wk in range(4):
		if e.finished:
			break
		e.advance_week()
	_assert_true(e.finished and e.outcome == "defeat", "방치 시 패배 조건 발동")
	_assert_true(e.fail_reason == "CONTRACT_TERMINATED", "신뢰도 고갈 사유(CONTRACT_TERMINATED) 구분")

func _test_share_report_attribution() -> void:
	var cat: Dictionary = DataProviderScript.get_fallback_categories()[0]
	var e: TycoonEngine = TycoonEngineScript.new()
	e.start_contract(cat, "ediya", 2027)
	e.grade = "S"
	e.outcome = "victory"
	e.salary_offer = 18000
	var report := e.build_share_report()
	_assert_true(report.contains("출처: GenRank.com"), "공유 평가서에 '출처: GenRank.com' 포함")
	_assert_true(report.contains("2026-12-20"), "공유 평가서에 측정 주차 포함")

func _test_tutorial_4step_flow() -> void:
	var scene := load("res://main.tscn") as PackedScene
	var inst := scene.instantiate()
	root.add_child(inst)
	await process_frame
	inst.start_tutorial()
	_assert_true(inst.tutorial_active and inst.tutorial_step == 0, "튜토리얼 1단계 시작 (탭 선택 유도)")
	inst._on_proposal_tab_selected("blog", false)
	_assert_true(inst.tutorial_step == 1, "1.블로그 탭 클릭 시 2단계(결재 도장) 진입")
	inst._on_action_clicked("blog")
	_assert_true(inst.tutorial_step == 2, "결재 도장 클릭 시 3단계(긴급 전화) 진입")
	inst._on_action_clicked("pitch")
	_assert_true(inst.tutorial_step == 3, "긴급 전화 클릭 시 4단계(달력 마감) 진입")
	inst._on_end_week_clicked()
	_assert_true(inst.tutorial_step == 4, "달력 마감 클릭 시 OJT 수료(4단계) 완료")
	inst.stop_tutorial()
	_assert_true(not inst.tutorial_active, "튜토리얼 종료 및 자유 플레이 복귀")
	inst.queue_free()
