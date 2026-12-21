extends Node2D

## 을지로 GEO 기획사 — 메인 오케스트레이터 (Godot 4.6)
## - 파랑/보라 그라데이션·유리상자·이모지·반복 카드 격자 배제
## - 따뜻한 갱지 서류철 + 벽면 코르크보드 + 주홍 결재 도장 + 빨간 전화기 + 탁상 달력
## - PC(가로) / 휴대폰(세로) 뷰포트 비율 자동 전환 대응 + GenRank API v2 서버 프록시 연동

const MetricsTracker = preload("res://metrics_tracker.gd")
const DataProviderScript = preload("res://data_provider.gd")
const TycoonEngineScript = preload("res://tycoon_engine.gd")
const AudioControllerScript = preload("res://audio_controller.gd")
const OfficeDioramaScript = preload("res://office_diorama.gd")
const FONT_PIXEL := preload("res://assets/fonts/DungGeunMo.ttf")
const TEX_STAMP := preload("res://assets/sprites/stamp_wood.png")
const TEX_CALENDAR := preload("res://assets/sprites/calendar_desk.png")
const TEX_PHONE := preload("res://assets/sprites/phone_red.png")
const TEX_SEAL_GOLD := preload("res://assets/sprites/seal_gold.png")
const TEX_DIRECTOR := preload("res://assets/sprites/portrait_director.png")
const TEX_CLIENT_OK := preload("res://assets/sprites/portrait_client_ok.png")

const PROXY_BASE_URL := "http://127.0.0.1:3000"

# --- 팔레트 상수 (파랑/보라/네온 0%) ---
const COL_WALL_PAPER := Color("#e9dec6")
const COL_SHEET := Color("#f7f0df")
const COL_SHEET_ALT := Color("#efe3c8")
const COL_MANILA := Color("#e4cfa8")
const COL_WOOD_DARK := Color("#4c2d19")
const COL_WOOD_MID := Color("#6b4226")
const COL_INK := Color("#1f1a14")
const COL_INK_SOFT := Color("#5c4e3d")
const COL_STAMP_RED := Color("#c43628")
const COL_STAMP_DARK := Color("#8f2218")
const COL_FOREST := Color("#2c6b4a")
const COL_BRASS := Color("#b88022")

# --- 헤드리스 테스트 훅 상태 ---
var test_mode := false
var test_action_a := false
var test_action_b := false
var test_action_c := false
var score := 0
var elapsed := 0.0
var game_over := false
var active_entities: Array = []
var entity_type_counts: Dictionary = {}
var behavior_event_counts: Dictionary = {}
var max_single_type_ratio := 0.0
var avg_active_entities_30s := 0.0
var untelegraphed_fail_count := 0

# --- 게임 시스템 ---
var engine: TycoonEngine = null
var audio: AudioController = null
var diorama: OfficeDiorama = null
var http_req: HTTPRequest = null

var categories: Array = []
var selected_cat_idx := 0
var selected_client_idx := 3
var selected_proposal_id := "blog"
var api_mode_label := "샘플 장부 (.env 키 입력 시 실시간 연동)"
var in_lobby := true
var is_portrait := false
var tutorial_active := false
var tutorial_step := 0 # 0: 탭전환, 1: 결재도장, 2: 긴급전화, 3: 달력마감, 4: 수료
var _tutorial_pulse_time := 0.0

# --- 반응형 UI 노드 ---
var ui_layer: CanvasLayer = null
var root_ctrl: Control = null
var root_vbox: VBoxContainer = null

var lbl_hud_client: Label = null
var lbl_hud_week: Label = null
var lbl_hud_ap: Label = null
var lbl_hud_budget: Label = null
var lbl_hud_trust: Label = null
var btn_mute: Button = null
var btn_tut_reopen: Button = null
var btn_lobby_back: Button = null

var lobby_scroll: ScrollContainer = null
var lobby_cat_flow: HFlowContainer = null
var lobby_client_flow: HFlowContainer = null
var lobby_mode_lbl: Label = null
var lobby_brief_lbl: Label = null

var client_card_backdrop: ColorRect = null
var client_card_panel: PanelContainer = null
var lbl_cc_rank: Label = null
var lbl_cc_diff: Label = null
var lbl_cc_name: Label = null
var lbl_cc_meta: Label = null
var cc_bars_box: VBoxContainer = null
var lbl_cc_intel: Label = null

var battle_scroll: ScrollContainer = null
var tutorial_backdrop: ColorRect = null
var tutorial_panel: PanelContainer = null
var lbl_tut_badge: Label = null
var lbl_tut_text: Label = null
var lbl_tut_goal: Label = null
var btn_tut_ok: Button = null
var btn_tut_skip: Button = null
var tut_done_row: HBoxContainer = null
var battle_top_box: BoxContainer = null
var battle_bottom_box: BoxContainer = null
var sheet_action_box: BoxContainer = null
var diorama_wrap: PanelContainer = null
var ledger_panel_ref: PanelContainer = null
var folder_panel_ref: PanelContainer = null
var props_col_ref: VBoxContainer = null
var lbl_ticker: Label = null
var ledger_rows_box: VBoxContainer = null

var tab_buttons: Dictionary = {}
var lbl_prop_title: Label = null
var lbl_prop_meta: Label = null
var lbl_prop_body: Label = null
var btn_stamp_approve: Button = null
var btn_phone_pitch: Button = null
var btn_calendar_end: Button = null

var ending_backdrop: ColorRect = null
var ending_panel: PanelContainer = null
var ending_seal_rect: TextureRect = null
var lbl_end_grade: Label = null
var lbl_end_title: Label = null
var lbl_end_summary: Label = null
var lbl_end_report: Label = null
var btn_copy_report: Button = null

var lbl_footer: Label = null

func _ready() -> void:
	categories = DataProviderScript.get_fallback_categories()
	engine = TycoonEngineScript.new()
	audio = AudioControllerScript.new()
	add_child(audio)

	http_req = HTTPRequest.new()
	http_req.timeout = 4.0
	add_child(http_req)
	http_req.request_completed.connect(_on_http_completed)

	_build_scene_ui()
	get_viewport().size_changed.connect(_on_viewport_resized)
	_apply_responsive_layout()
	_reset_game()
	print("[GEO_TYCOON] ready | categories=%d | edition=%s" % [categories.size(), DataProviderScript.DEFAULT_EDITION_WEEK])

	if DisplayServer.get_name() != "headless":
		_try_fetch_live_categories()
		start_tutorial()

func _process(delta: float) -> void:
	if not tutorial_active:
		return
	_tutorial_pulse_time += delta
	_update_tutorial_pulse()

func _physics_process(delta: float) -> void:
	if test_mode:
		return
	_simulate_frame(delta)

func _simulate_frame(delta: float) -> void:
	if game_over:
		return
	elapsed += delta
	_sync_metrics_from_engine()
	_update_test_metrics()

func _reset_game() -> void:
	score = 0
	elapsed = 0.0
	game_over = false
	active_entities.clear()
	var m := MetricsTracker.reset_metric_trackers({}, [])
	entity_type_counts = m["entity_type_counts"]
	behavior_event_counts = m["behavior_event_counts"]
	max_single_type_ratio = float(m["max_single_type_ratio"])
	avg_active_entities_30s = float(m["avg_active_entities_30s"])
	untelegraphed_fail_count = int(m["untelegraphed_fail_count"])

	if categories.size() > 0:
		var cat: Dictionary = categories[clampi(selected_cat_idx, 0, categories.size() - 1)]
		var ents: Array = cat.get("entities", [])
		var c_idx := clampi(selected_client_idx, 0, maxi(0, ents.size() - 1))
		var cid := str(ents[c_idx].get("id", "")) if ents.size() > 0 else ""
		engine.start_contract(cat, cid, 20270111)
	_show_lobby(true)

func _sync_metrics_from_engine() -> void:
	if engine == null:
		return
	score = int(round(engine.score_gain_total * 10.0)) + maxi(0, (engine.start_rank - engine.current_rank) * 200)
	game_over = engine.finished
	active_entities = engine.leaderboard

func _update_test_metrics() -> void:
	var update := MetricsTracker.update_test_metrics(elapsed, active_entities, 0.0, 0, max_single_type_ratio)
	max_single_type_ratio = float(update["max_single_type_ratio"])
	avg_active_entities_30s = float(update["avg_active_entities_30s"])

# ===== 스타일 유틸 (따뜻한 종이·먹선·주홍 도장) =====
func _make_paper_box(bg: Color, border: Color, border_w: int = 2, pad_x: int = 10, pad_y: int = 7, shadow: bool = false) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(border_w)
	sb.set_corner_radius_all(2) # 날카로운 종이·인쇄물 느낌
	sb.content_margin_left = pad_x
	sb.content_margin_right = pad_x
	sb.content_margin_top = pad_y
	sb.content_margin_bottom = pad_y
	if shadow:
		sb.shadow_color = Color(0.2, 0.13, 0.08, 0.25)
		sb.shadow_size = 3
		sb.shadow_offset = Vector2(2, 2)
	return sb

func _style_button(btn: Button, bg: Color, border: Color, text_col: Color = COL_INK, font_size: int = 13) -> void:
	btn.add_theme_font_override("font", FONT_PIXEL)
	btn.add_theme_font_size_override("font_size", font_size)
	btn.add_theme_color_override("font_color", text_col)
	btn.add_theme_color_override("font_hover_color", text_col)
	btn.add_theme_color_override("font_pressed_color", text_col)
	btn.add_theme_color_override("font_disabled_color", Color("#8a7d6c"))
	btn.add_theme_stylebox_override("normal", _make_paper_box(bg, border, 2, 10, 7, true))
	btn.add_theme_stylebox_override("hover", _make_paper_box(bg.lightened(0.06), COL_STAMP_RED, 2, 10, 7, true))
	btn.add_theme_stylebox_override("pressed", _make_paper_box(bg.darkened(0.08), COL_INK, 2, 10, 7, false))
	btn.add_theme_stylebox_override("disabled", _make_paper_box(Color("#d8ccb4"), Color("#a69882"), 1, 10, 7, false))

func _make_label(text: String, size: int = 13, col: Color = COL_INK) -> Label:
	var lbl := Label.new()
	lbl.text = text
	lbl.add_theme_font_override("font", FONT_PIXEL)
	lbl.add_theme_font_size_override("font_size", size)
	lbl.add_theme_color_override("font_color", col)
	return lbl

func _make_pixel_icon(tex: Texture2D, w: float, h: float) -> TextureRect:
	var tr := TextureRect.new()
	tr.texture = tex
	tr.custom_minimum_size = Vector2(w, h)
	tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	tr.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	return tr

# ===== 전체 UI 빌드 =====
func _build_scene_ui() -> void:
	ui_layer = CanvasLayer.new()
	add_child(ui_layer)

	root_ctrl = Control.new()
	root_ctrl.set_anchors_preset(Control.PRESET_FULL_RECT)
	ui_layer.add_child(root_ctrl)

	var bg := ColorRect.new()
	bg.color = COL_WALL_PAPER
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	root_ctrl.add_child(bg)

	root_vbox = VBoxContainer.new()
	root_vbox.set_anchors_preset(Control.PRESET_FULL_RECT)
	root_vbox.add_theme_constant_override("separation", 0)
	root_ctrl.add_child(root_vbox)

	# 1) 상단 월넛 목재 헤더 바
	var hud_panel := PanelContainer.new()
	hud_panel.add_theme_stylebox_override("panel", _make_paper_box(COL_WOOD_DARK, COL_INK, 2, 12, 6, false))
	root_vbox.add_child(hud_panel)

	var hud_flow := HFlowContainer.new()
	hud_flow.add_theme_constant_override("h_separation", 10)
	hud_flow.add_theme_constant_override("v_separation", 4)
	hud_panel.add_child(hud_flow)

	hud_flow.add_child(_make_label("을지로 GEO 기획사", 16, Color("#f7eed6")))
	lbl_hud_client = _make_label("[계약 대기]", 13, Color("#f2d08b"))
	hud_flow.add_child(lbl_hud_client)

	lbl_hud_week = _make_label("1/4주차", 13, Color("#f7eed6"))
	lbl_hud_ap = _make_label("결재 2/2", 13, Color("#f2d08b"))
	lbl_hud_budget = _make_label("예산 1200만", 13, Color("#e8f0d8"))
	lbl_hud_trust = _make_label("신뢰 3/3", 13, Color("#e8f0d8"))
	hud_flow.add_child(lbl_hud_week)
	hud_flow.add_child(lbl_hud_ap)
	hud_flow.add_child(lbl_hud_budget)
	hud_flow.add_child(lbl_hud_trust)

	btn_mute = Button.new()
	btn_mute.text = "소리 켜짐"
	_style_button(btn_mute, COL_SHEET, COL_INK, COL_INK, 11)
	btn_mute.pressed.connect(func() -> void:
		var is_muted := audio.toggle_mute()
		btn_mute.text = "소리 꺼짐" if is_muted else "소리 켜짐"
	)
	hud_flow.add_child(btn_mute)

	btn_tut_reopen = Button.new()
	btn_tut_reopen.text = "목표 안내"
	btn_tut_reopen.visible = false
	_style_button(btn_tut_reopen, COL_STAMP_RED, COL_INK, Color("#fff8ec"), 11)
	btn_tut_reopen.pressed.connect(func() -> void:
		audio.play_ui_select()
		_open_tutorial_popup()
	)
	hud_flow.add_child(btn_tut_reopen)

	btn_lobby_back = Button.new()
	btn_lobby_back.text = "계약서 목록"
	_style_button(btn_lobby_back, COL_MANILA, COL_INK, COL_INK, 11)
	btn_lobby_back.pressed.connect(func() -> void:
		audio.play_ui_select()
		_show_lobby(true)
	)
	hud_flow.add_child(btn_lobby_back)

	# 2) 메인 작업 영역 (로비 / 책상 전환)
	var body_stack := Control.new()
	body_stack.size_flags_vertical = Control.SIZE_EXPAND_FILL
	body_stack.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	root_vbox.add_child(body_stack)

	_build_lobby_area(body_stack)
	_build_battle_area(body_stack)

	# 3) 하단 고정 출처 표기줄
	var footer_panel := PanelContainer.new()
	footer_panel.add_theme_stylebox_override("panel", _make_paper_box(COL_WOOD_DARK, COL_INK, 1, 10, 4, false))
	root_vbox.add_child(footer_panel)

	lbl_footer = _make_label("출처: GenRank.com | 기준 주차: 2026-12-20 | 초기 순위·출처 비중·AI 가중치는 실측값, 2~4주차 변동은 가상 캠페인 결과", 11, Color("#e7d9b9"))
	lbl_footer.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl_footer.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	footer_panel.add_child(lbl_footer)

	# 4) 결산 도장 결과 모달, 고객사 의뢰 카드, 별도 튜토리얼 안내창
	_build_ending_modal()
	_build_client_card_modal()
	_build_tutorial_modal()

func _build_lobby_area(parent: Control) -> void:
	lobby_scroll = ScrollContainer.new()
	lobby_scroll.set_anchors_preset(Control.PRESET_FULL_RECT)
	lobby_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	parent.add_child(lobby_scroll)

	var margin := MarginContainer.new()
	margin.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	margin.add_theme_constant_override("margin_left", 18)
	margin.add_theme_constant_override("margin_right", 18)
	margin.add_theme_constant_override("margin_top", 14)
	margin.add_theme_constant_override("margin_bottom", 14)
	lobby_scroll.add_child(margin)

	var dossier := PanelContainer.new()
	dossier.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	dossier.add_theme_stylebox_override("panel", _make_paper_box(COL_SHEET, COL_INK, 2, 18, 14, true))
	margin.add_child(dossier)

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 10)
	dossier.add_child(vbox)

	# 상단 현판 (장황한 설명 제거 -> 간결한 수주 대장 헤더 + 30초 체험 튜토리얼 버튼)
	var header_row := HFlowContainer.new()
	header_row.add_theme_constant_override("h_separation", 10)
	header_row.add_theme_constant_override("v_separation", 6)
	vbox.add_child(header_row)

	var title_col := VBoxContainer.new()
	title_col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	title_col.add_theme_constant_override("separation", 2)
	header_row.add_child(title_col)

	var title_lbl := _make_label("수주 대장 — 고객사 계약서", 18, COL_INK)
	title_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	title_col.add_child(title_lbl)

	lobby_mode_lbl = _make_label("장부: %s" % api_mode_label, 12, COL_FOREST)
	lobby_mode_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	title_col.add_child(lobby_mode_lbl)

	var btn_start_tut := Button.new()
	btn_start_tut.custom_minimum_size = Vector2(210, 42)
	btn_start_tut.text = "신입 OJT 튜토리얼 (30초)"
	btn_start_tut.icon = TEX_DIRECTOR
	btn_start_tut.expand_icon = true
	_style_button(btn_start_tut, COL_MANILA, COL_STAMP_RED, COL_INK, 12)
	btn_start_tut.pressed.connect(func() -> void:
		audio.play_ui_select()
		start_tutorial()
	)
	header_row.add_child(btn_start_tut)

	var div1 := HSeparator.new()
	vbox.add_child(div1)

	var sec1_lbl := _make_label("1. 담당할 업종 또는 지역을 고르세요", 14, COL_STAMP_DARK)
	sec1_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	sec1_lbl.custom_minimum_size = Vector2(240, 0)
	vbox.add_child(sec1_lbl)
	lobby_cat_flow = HFlowContainer.new()
	lobby_cat_flow.add_theme_constant_override("h_separation", 8)
	lobby_cat_flow.add_theme_constant_override("v_separation", 8)
	vbox.add_child(lobby_cat_flow)

	var sec2_lbl := _make_label("2. 고객사 이름을 눌러 의뢰 카드를 열어보세요", 14, COL_STAMP_DARK)
	sec2_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	sec2_lbl.custom_minimum_size = Vector2(240, 0)
	vbox.add_child(sec2_lbl)
	lobby_client_flow = HFlowContainer.new()
	lobby_client_flow.add_theme_constant_override("h_separation", 8)
	lobby_client_flow.add_theme_constant_override("v_separation", 8)
	vbox.add_child(lobby_client_flow)

	lobby_brief_lbl = _make_label("", 12, COL_INK_SOFT)
	lobby_brief_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	lobby_brief_lbl.custom_minimum_size = Vector2(240, 0)
	vbox.add_child(lobby_brief_lbl)

	# 하단 도장 계약 시작 버튼
	var start_row := HBoxContainer.new()
	start_row.alignment = BoxContainer.ALIGNMENT_CENTER
	vbox.add_child(start_row)

	var start_btn := Button.new()
	start_btn.custom_minimum_size = Vector2(260, 48)
	start_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	start_btn.text = "계약서 날인하고 1주차 시작"
	start_btn.icon = TEX_STAMP
	start_btn.expand_icon = true
	_style_button(start_btn, COL_STAMP_RED, COL_INK, Color("#fff8ec"), 15)
	start_btn.pressed.connect(_on_start_contract_pressed)
	start_row.add_child(start_btn)

func _build_battle_area(parent: Control) -> void:
	battle_scroll = ScrollContainer.new()
	battle_scroll.set_anchors_preset(Control.PRESET_FULL_RECT)
	battle_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	battle_scroll.visible = false
	parent.add_child(battle_scroll)

	var margin := MarginContainer.new()
	margin.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	margin.add_theme_constant_override("margin_left", 10)
	margin.add_theme_constant_override("margin_right", 10)
	margin.add_theme_constant_override("margin_top", 8)
	margin.add_theme_constant_override("margin_bottom", 8)
	battle_scroll.add_child(margin)

	var main_col := VBoxContainer.new()
	main_col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	main_col.add_theme_constant_override("separation", 10)
	margin.add_child(main_col)

	# 상단 구역: 코르크보드 디오라마 + 순위 전표 (가로: 좌우 / 세로: 상하)
	battle_top_box = BoxContainer.new()
	battle_top_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	battle_top_box.add_theme_constant_override("separation", 10)
	main_col.add_child(battle_top_box)

	# 좌측: 코르크보드 + 뉴스 쪽지
	var left_col := VBoxContainer.new()
	left_col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	left_col.size_flags_stretch_ratio = 1.22
	left_col.add_theme_constant_override("separation", 6)
	battle_top_box.add_child(left_col)

	diorama_wrap = PanelContainer.new()
	diorama_wrap.custom_minimum_size = Vector2(320, 206)
	diorama_wrap.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	diorama_wrap.add_theme_stylebox_override("panel", _make_paper_box(COL_WOOD_MID, COL_INK, 2, 3, 3, true))
	left_col.add_child(diorama_wrap)

	diorama = OfficeDioramaScript.new()
	diorama.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	diorama.size_flags_vertical = Control.SIZE_EXPAND_FILL
	diorama.set_font(FONT_PIXEL)
	diorama.packet_arrived.connect(func(m_idx: int) -> void:
		audio.play_packet_hit(m_idx)
	)
	diorama_wrap.add_child(diorama)

	var ticker_slip := PanelContainer.new()
	ticker_slip.add_theme_stylebox_override("panel", _make_paper_box(COL_SHEET, COL_INK, 2, 10, 6, false))
	left_col.add_child(ticker_slip)

	lbl_ticker = _make_label("기획팀장 책상 대기 중...", 12, COL_INK)
	lbl_ticker.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	ticker_slip.add_child(lbl_ticker)

	# 우측: 종이 순위 전표 (군더더기 제거, 깔끔한 Top 5 줄표)
	ledger_panel_ref = PanelContainer.new()
	ledger_panel_ref.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	ledger_panel_ref.size_flags_stretch_ratio = 0.95
	ledger_panel_ref.add_theme_stylebox_override("panel", _make_paper_box(COL_SHEET, COL_INK, 2, 12, 10, true))
	battle_top_box.add_child(ledger_panel_ref)

	var ledger_vbox := VBoxContainer.new()
	ledger_vbox.add_theme_constant_override("separation", 5)
	ledger_panel_ref.add_child(ledger_vbox)

	var ledger_head := _make_label("AI 추천 순위 (목표: 1위)", 14, COL_STAMP_DARK)
	ledger_vbox.add_child(ledger_head)
	ledger_vbox.add_child(HSeparator.new())

	ledger_rows_box = VBoxContainer.new()
	ledger_rows_box.add_theme_constant_override("separation", 4)
	ledger_vbox.add_child(ledger_rows_box)

	# 하단 책상: 마닐라 기획안 서류철(좌) + 빨간 전화기 & 탁상 달력(우)
	battle_bottom_box = BoxContainer.new()
	battle_bottom_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	battle_bottom_box.add_theme_constant_override("separation", 10)
	main_col.add_child(battle_bottom_box)

	# 좌측: 기획안 서류철 (탭 4개 + 상세 기획서 + 주홍 결재 도장 버튼)
	folder_panel_ref = PanelContainer.new()
	folder_panel_ref.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	folder_panel_ref.size_flags_stretch_ratio = 1.65
	folder_panel_ref.add_theme_stylebox_override("panel", _make_paper_box(COL_MANILA, COL_INK, 2, 10, 8, true))
	battle_bottom_box.add_child(folder_panel_ref)

	var folder_vbox := VBoxContainer.new()
	folder_vbox.add_theme_constant_override("separation", 6)
	folder_panel_ref.add_child(folder_vbox)

	# 서류 견출지 탭 4개
	var tabs_row := HBoxContainer.new()
	tabs_row.add_theme_constant_override("separation", 4)
	folder_vbox.add_child(tabs_row)

	var tab_specs := [
		["blog", "1.블로그"],
		["youtube", "2.유튜브"],
		["official", "3.공식홈"],
		["community", "4.커뮤니티"],
	]
	for ts in tab_specs:
		var cid: String = ts[0]
		var tb := Button.new()
		tb.text = ts[1]
		tb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		tb.custom_minimum_size = Vector2(0, 34)
		_style_button(tb, COL_SHEET_ALT, COL_INK, COL_INK, 12)
		tb.pressed.connect(_on_proposal_tab_selected.bind(cid))
		tabs_row.add_child(tb)
		tab_buttons[cid] = tb

	# 안쪽 종이 결재서 + 도장 버튼
	var sheet_panel := PanelContainer.new()
	sheet_panel.add_theme_stylebox_override("panel", _make_paper_box(COL_SHEET, COL_INK, 2, 12, 8, false))
	folder_vbox.add_child(sheet_panel)

	sheet_action_box = BoxContainer.new()
	sheet_action_box.add_theme_constant_override("separation", 10)
	sheet_panel.add_child(sheet_action_box)

	var sheet_text_col := VBoxContainer.new()
	sheet_text_col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sheet_text_col.add_theme_constant_override("separation", 4)
	sheet_action_box.add_child(sheet_text_col)

	lbl_prop_title = _make_label("네이버 블로그 체험단 기획안", 15, COL_INK)
	lbl_prop_meta = _make_label("집행비 300만원 | 실측 출처 비중 34% | 주력: 네이버 AI", 12, COL_FOREST)
	lbl_prop_meta.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	lbl_prop_body = _make_label("", 12, COL_INK_SOFT)
	lbl_prop_body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	sheet_text_col.add_child(lbl_prop_title)
	sheet_text_col.add_child(lbl_prop_meta)
	sheet_text_col.add_child(lbl_prop_body)

	btn_stamp_approve = Button.new()
	btn_stamp_approve.custom_minimum_size = Vector2(142, 72)
	btn_stamp_approve.text = "결재 도장\n찍기"
	btn_stamp_approve.icon = TEX_STAMP
	btn_stamp_approve.expand_icon = true
	_style_button(btn_stamp_approve, COL_STAMP_RED, COL_INK, Color("#fff8ec"), 14)
	btn_stamp_approve.pressed.connect(func() -> void:
		_on_action_clicked(selected_proposal_id)
	)
	sheet_action_box.add_child(btn_stamp_approve)

	# 우측: 책상 소품 2종 (빨간 탁상 전화기 + 탁상 달력)
	props_col_ref = VBoxContainer.new()
	props_col_ref.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	props_col_ref.size_flags_stretch_ratio = 0.85
	props_col_ref.add_theme_constant_override("separation", 8)
	battle_bottom_box.add_child(props_col_ref)

	btn_phone_pitch = Button.new()
	btn_phone_pitch.custom_minimum_size = Vector2(0, 62)
	btn_phone_pitch.size_flags_vertical = Control.SIZE_EXPAND_FILL
	btn_phone_pitch.alignment = HORIZONTAL_ALIGNMENT_LEFT
	btn_phone_pitch.text = "긴급 예산 전화 (0원)\n예산 +250만 · 신뢰 +1"
	btn_phone_pitch.icon = TEX_PHONE
	btn_phone_pitch.expand_icon = true
	_style_button(btn_phone_pitch, COL_SHEET, COL_STAMP_RED, COL_INK, 12)
	btn_phone_pitch.pressed.connect(func() -> void:
		_on_action_clicked("pitch")
	)
	props_col_ref.add_child(btn_phone_pitch)

	btn_calendar_end = Button.new()
	btn_calendar_end.custom_minimum_size = Vector2(0, 68)
	btn_calendar_end.size_flags_vertical = Control.SIZE_EXPAND_FILL
	btn_calendar_end.alignment = HORIZONTAL_ALIGNMENT_LEFT
	btn_calendar_end.text = "1주차 마감\n달력 찢고 재측정"
	btn_calendar_end.icon = TEX_CALENDAR
	btn_calendar_end.expand_icon = true
	_style_button(btn_calendar_end, COL_FOREST, COL_INK, Color("#fff8ec"), 13)
	btn_calendar_end.pressed.connect(_on_end_week_clicked)
	props_col_ref.add_child(btn_calendar_end)

func _build_ending_modal() -> void:
	ending_backdrop = ColorRect.new()
	ending_backdrop.color = Color(0.12, 0.08, 0.05, 0.72)
	ending_backdrop.set_anchors_preset(Control.PRESET_FULL_RECT)
	ending_backdrop.visible = false
	root_ctrl.add_child(ending_backdrop)

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	ending_backdrop.add_child(center)

	ending_panel = PanelContainer.new()
	ending_panel.custom_minimum_size = Vector2(340, 340)
	ending_panel.add_theme_stylebox_override("panel", _make_paper_box(COL_SHEET, COL_INK, 3, 20, 16, true))
	center.add_child(ending_panel)

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 10)
	ending_panel.add_child(vbox)

	var top_row := HBoxContainer.new()
	top_row.alignment = BoxContainer.ALIGNMENT_CENTER
	top_row.add_theme_constant_override("separation", 10)
	vbox.add_child(top_row)

	ending_seal_rect = _make_pixel_icon(TEX_SEAL_GOLD, 44, 44)
	top_row.add_child(ending_seal_rect)

	lbl_end_grade = _make_label("최종 평가: S등급", 24, COL_STAMP_RED)
	top_row.add_child(lbl_end_grade)

	lbl_end_title = _make_label("AI 추천 1위 탈환 — 재계약 확정", 17, COL_FOREST)
	lbl_end_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl_end_title.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	vbox.add_child(lbl_end_title)

	lbl_end_summary = _make_label("", 13, COL_INK)
	lbl_end_summary.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl_end_summary.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	vbox.add_child(lbl_end_summary)

	var report_box := PanelContainer.new()
	report_box.add_theme_stylebox_override("panel", _make_paper_box(COL_SHEET_ALT, COL_INK, 1, 12, 8, false))
	vbox.add_child(report_box)

	lbl_end_report = _make_label("", 12, COL_INK)
	lbl_end_report.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	report_box.add_child(lbl_end_report)

	var btn_flow := HFlowContainer.new()
	btn_flow.alignment = FlowContainer.ALIGNMENT_CENTER
	btn_flow.add_theme_constant_override("h_separation", 8)
	btn_flow.add_theme_constant_override("v_separation", 8)
	vbox.add_child(btn_flow)

	btn_copy_report = Button.new()
	btn_copy_report.custom_minimum_size = Vector2(150, 42)
	btn_copy_report.text = "평가서 복사"
	_style_button(btn_copy_report, COL_BRASS, COL_INK, Color("#fff8ec"), 13)
	btn_copy_report.pressed.connect(func() -> void:
		DisplayServer.clipboard_set(engine.build_share_report())
		audio.play_ui_select()
		btn_copy_report.text = "복사 완료!"
	)
	btn_flow.add_child(btn_copy_report)

	var btn_retry := Button.new()
	btn_retry.custom_minimum_size = Vector2(140, 42)
	btn_retry.text = "다시 진행"
	_style_button(btn_retry, COL_STAMP_RED, COL_INK, Color("#fff8ec"), 13)
	btn_retry.pressed.connect(func() -> void:
		audio.play_ui_select()
		ending_backdrop.visible = false
		_on_start_contract_pressed()
	)
	btn_flow.add_child(btn_retry)

	var btn_other := Button.new()
	btn_other.custom_minimum_size = Vector2(140, 42)
	btn_other.text = "다른 고객사"
	_style_button(btn_other, COL_MANILA, COL_INK, COL_INK, 13)
	btn_other.pressed.connect(func() -> void:
		audio.play_ui_select()
		ending_backdrop.visible = false
		_show_lobby(true)
	)
	btn_flow.add_child(btn_other)

func _build_client_card_modal() -> void:
	client_card_backdrop = ColorRect.new()
	client_card_backdrop.color = Color(0.11, 0.07, 0.04, 0.72)
	client_card_backdrop.set_anchors_preset(Control.PRESET_FULL_RECT)
	client_card_backdrop.visible = false
	client_card_backdrop.gui_input.connect(func(ev: InputEvent) -> void:
		if ev is InputEventMouseButton and ev.pressed:
			_close_client_card()
	)
	root_ctrl.add_child(client_card_backdrop)

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	client_card_backdrop.add_child(center)

	# 트레이딩 카드 비율의 의뢰서 카드 프레임
	client_card_panel = PanelContainer.new()
	client_card_panel.custom_minimum_size = Vector2(360, 410)
	client_card_panel.mouse_filter = Control.MOUSE_FILTER_STOP
	client_card_panel.add_theme_stylebox_override("panel", _make_paper_box(COL_MANILA, COL_INK, 3, 10, 10, true))
	center.add_child(client_card_panel)

	var inner_sheet := PanelContainer.new()
	inner_sheet.add_theme_stylebox_override("panel", _make_paper_box(COL_SHEET, COL_WOOD_DARK, 2, 14, 12, false))
	client_card_panel.add_child(inner_sheet)

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 8)
	inner_sheet.add_child(vbox)

	# 카드 최상단 밴드 (순위 배지 + 난이도 인장)
	var top_band := PanelContainer.new()
	top_band.add_theme_stylebox_override("panel", _make_paper_box(COL_WOOD_DARK, COL_INK, 1, 10, 5, false))
	vbox.add_child(top_band)

	var band_row := HBoxContainer.new()
	top_band.add_child(band_row)

	lbl_cc_rank = _make_label("현재 4위", 13, Color("#f2d08b"))
	lbl_cc_rank.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	band_row.add_child(lbl_cc_rank)

	lbl_cc_diff = _make_label("난이도: 보통", 12, Color("#fff8ec"))
	band_row.add_child(lbl_cc_diff)

	# 카드 상단 초상화 + 브랜드명 + 1위 격차
	var hero_row := HBoxContainer.new()
	hero_row.add_theme_constant_override("separation", 12)
	vbox.add_child(hero_row)

	var p_frame := PanelContainer.new()
	p_frame.add_theme_stylebox_override("panel", _make_paper_box(COL_SHEET_ALT, COL_INK, 2, 5, 5, false))
	p_frame.add_child(_make_pixel_icon(TEX_CLIENT_OK, 58, 44))
	hero_row.add_child(p_frame)

	var hero_txt := VBoxContainer.new()
	hero_txt.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hero_txt.add_theme_constant_override("separation", 4)
	hero_row.add_child(hero_txt)

	lbl_cc_name = _make_label("브랜드명", 20, COL_INK)
	lbl_cc_name.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hero_txt.add_child(lbl_cc_name)

	lbl_cc_meta = _make_label("전주대비 +1 | 1위와 격차 -18.8점", 12, COL_STAMP_DARK)
	lbl_cc_meta.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hero_txt.add_child(lbl_cc_meta)

	vbox.add_child(HSeparator.new())
	vbox.add_child(_make_label("4대 AI별 현재 노출 점수 (실측 기준)", 12, COL_INK_SOFT))

	cc_bars_box = VBoxContainer.new()
	cc_bars_box.add_theme_constant_override("separation", 5)
	vbox.add_child(cc_bars_box)

	var intel_panel := PanelContainer.new()
	intel_panel.add_theme_stylebox_override("panel", _make_paper_box(COL_SHEET_ALT, Color("#b8a586"), 1, 10, 7, false))
	vbox.add_child(intel_panel)

	lbl_cc_intel = _make_label("", 12, COL_INK)
	lbl_cc_intel.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	intel_panel.add_child(lbl_cc_intel)

	# 하단 액션 버튼 2개 (바로 계약 날인 / 카드 덮기)
	var act_row := HBoxContainer.new()
	act_row.add_theme_constant_override("separation", 8)
	vbox.add_child(act_row)

	var btn_start_now := Button.new()
	btn_start_now.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btn_start_now.custom_minimum_size = Vector2(0, 46)
	btn_start_now.text = "이 고객사로 계약 시작"
	btn_start_now.icon = TEX_STAMP
	btn_start_now.expand_icon = true
	_style_button(btn_start_now, COL_STAMP_RED, COL_INK, Color("#fff8ec"), 13)
	btn_start_now.pressed.connect(func() -> void:
		client_card_backdrop.visible = false
		_on_start_contract_pressed()
	)
	act_row.add_child(btn_start_now)

	var btn_close := Button.new()
	btn_close.custom_minimum_size = Vector2(84, 46)
	btn_close.text = "닫기"
	_style_button(btn_close, COL_MANILA, COL_INK, COL_INK, 13)
	btn_close.pressed.connect(_close_client_card)
	act_row.add_child(btn_close)

func _open_client_card(entity_idx: int) -> void:
	if categories.is_empty():
		return
	var cur_cat: Dictionary = categories[clampi(selected_cat_idx, 0, categories.size() - 1)]
	var ents: Array = cur_cat.get("entities", [])
	if entity_idx < 0 or entity_idx >= ents.size():
		return

	var e: Dictionary = ents[entity_idx]
	var leader_name := str(ents[0].get("name", "1위")) if ents.size() > 0 else "1위"
	var top_score := float(ents[0].get("score", 80.0)) if ents.size() > 0 else 80.0
	var cur_r := int(e.get("rank", entity_idx + 1))
	var prev_r := int(e.get("previous_rank", cur_r))
	var delta := prev_r - cur_r
	var delta_txt := "전주대비 +%d계단" % delta if delta > 0 else ("전주대비 -%d계단" % abs(delta) if delta < 0 else "전주 순위 유지")
	var gap := maxf(0.0, top_score - float(e.get("score", 60.0)))

	var diff_txt := "난이도: 보통"
	if gap >= 24.0:
		diff_txt = "난이도: 극한"
	elif gap >= 15.0:
		diff_txt = "난이도: 어려움"

	lbl_cc_rank.text = "현재 %d위  (%s)" % [cur_r, str(cur_cat.get("name", ""))]
	lbl_cc_diff.text = diff_txt
	lbl_cc_name.text = str(e.get("name", ""))
	lbl_cc_meta.text = "%s\n1위 %s(%.1f점)와 격차 -%.1f점" % [delta_txt, leader_name, top_score, gap]

	# 4대 AI별 노출 게이지 바 생성
	for ch in cc_bars_box.get_children():
		ch.queue_free()

	var surfaces: Dictionary = e.get("surfaces", {})
	var bar_specs := [
		["chatgpt", "ChatGPT (24%)", Color("#2e6f4e")],
		["naver_ai", "네이버 AI (21%)", Color("#3b7a44")],
		["gemini", "Gemini (19%)", Color("#b87a24")],
		["claude", "Claude (16%)", Color("#a8432e")],
	]
	for bs in bar_specs:
		var val := clampf(float(surfaces.get(bs[0], 50.0)), 0.0, 100.0)
		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 8)
		cc_bars_box.add_child(row)

		var name_l := _make_label(str(bs[1]), 12, COL_INK)
		name_l.custom_minimum_size = Vector2(112, 0)
		row.add_child(name_l)

		var pb := ProgressBar.new()
		pb.min_value = 0.0
		pb.max_value = 100.0
		pb.value = val
		pb.show_percentage = false
		pb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		pb.custom_minimum_size = Vector2(0, 16)
		pb.add_theme_stylebox_override("background", _make_paper_box(Color("#dfd1b2"), COL_INK, 1, 0, 0, false))
		pb.add_theme_stylebox_override("fill", _make_paper_box(bs[2], COL_INK, 0, 0, 0, false))
		row.add_child(pb)

		var val_l := _make_label("%d점" % int(round(val)), 12, bs[2])
		val_l.custom_minimum_size = Vector2(40, 0)
		val_l.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		row.add_child(val_l)

	# 공언급 라이벌 + 최다 인용 출처 메모
	var eid := str(e.get("id", ""))
	var rival_note := leader_name
	for cm in cur_cat.get("co_mentions", []):
		if str(cm.get("source", "")) == eid:
			rival_note = "%s (%s)" % [_find_entity_name(ents, str(cm.get("target", ""))), str(cm.get("label", "경쟁"))]
			break
		elif str(cm.get("target", "")) == eid:
			rival_note = "%s (%s)" % [_find_entity_name(ents, str(cm.get("source", ""))), str(cm.get("label", "경쟁"))]
			break

	var best_cite_name := "네이버 블로그"
	var best_cite_share := 0
	var cites: Dictionary = cur_cat.get("citations", {})
	for cid in ["blog", "youtube", "official", "community"]:
		if cites.has(cid) and int(cites[cid].get("share", 0)) > best_cite_share:
			best_cite_share = int(cites[cid].get("share", 0))
			best_cite_name = str(cites[cid].get("name", cid))

	lbl_cc_intel.text = "함께 거론되는 경쟁사: %s\n주력 공략 출처: %s (%d%%) | 기준 주차: %s" % [
		rival_note,
		best_cite_name,
		best_cite_share,
		str(cur_cat.get("edition_week", DataProviderScript.DEFAULT_EDITION_WEEK)),
	]

	client_card_panel.custom_minimum_size = Vector2(364 if is_portrait else 440, 390)
	client_card_backdrop.visible = true
	client_card_panel.pivot_offset = client_card_panel.custom_minimum_size * 0.5
	client_card_panel.scale = Vector2(0.88, 0.88)
	var tw := create_tween()
	tw.tween_property(client_card_panel, "scale", Vector2.ONE, 0.16).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)

func _close_client_card() -> void:
	if client_card_backdrop != null:
		client_card_backdrop.visible = false
		audio.play_ui_select()

func _find_entity_name(ents: Array, target_id: String) -> String:
	for item in ents:
		if str(item.get("id", "")) == target_id:
			return str(item.get("name", target_id))
	return target_id

func _build_tutorial_modal() -> void:
	tutorial_backdrop = ColorRect.new()
	tutorial_backdrop.color = Color(0.11, 0.07, 0.04, 0.68)
	tutorial_backdrop.set_anchors_preset(Control.PRESET_FULL_RECT)
	tutorial_backdrop.visible = false
	root_ctrl.add_child(tutorial_backdrop)

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	tutorial_backdrop.add_child(center)

	tutorial_panel = PanelContainer.new()
	tutorial_panel.custom_minimum_size = Vector2(440, 236)
	tutorial_panel.add_theme_stylebox_override("panel", _make_paper_box(COL_MANILA, COL_INK, 3, 10, 10, true))
	center.add_child(tutorial_panel)

	var inner := PanelContainer.new()
	inner.add_theme_stylebox_override("panel", _make_paper_box(COL_SHEET, COL_STAMP_RED, 2, 16, 14, false))
	tutorial_panel.add_child(inner)

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 10)
	inner.add_child(vbox)

	# 상단 선배 팀장 초상화 + 단계 배지 + 건너뛰기
	var top_row := HBoxContainer.new()
	top_row.add_theme_constant_override("separation", 10)
	vbox.add_child(top_row)

	var p_wrap := PanelContainer.new()
	p_wrap.add_theme_stylebox_override("panel", _make_paper_box(COL_MANILA, COL_INK, 2, 4, 4, false))
	p_wrap.add_child(_make_pixel_icon(TEX_DIRECTOR, 48, 36))
	top_row.add_child(p_wrap)

	var head_col := VBoxContainer.new()
	head_col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head_col.add_theme_constant_override("separation", 3)
	top_row.add_child(head_col)

	lbl_tut_badge = _make_label("신입 OJT 1/4", 15, COL_STAMP_RED)
	head_col.add_child(lbl_tut_badge)

	lbl_tut_text = _make_label("", 13, COL_INK)
	lbl_tut_text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	head_col.add_child(lbl_tut_text)

	# 강조 목표 박스
	var goal_box := PanelContainer.new()
	goal_box.add_theme_stylebox_override("panel", _make_paper_box(Color("#fff2cf"), COL_STAMP_DARK, 2, 12, 8, false))
	vbox.add_child(goal_box)

	lbl_tut_goal = _make_label("목표: [1.블로그] 탭 누르기", 14, COL_STAMP_DARK)
	lbl_tut_goal.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl_tut_goal.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	goal_box.add_child(lbl_tut_goal)

	# 진행 버튼 (단계 0..3)
	var act_row := HBoxContainer.new()
	act_row.alignment = BoxContainer.ALIGNMENT_CENTER
	act_row.add_theme_constant_override("separation", 8)
	vbox.add_child(act_row)

	btn_tut_ok = Button.new()
	btn_tut_ok.custom_minimum_size = Vector2(210, 44)
	btn_tut_ok.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btn_tut_ok.text = "알겠어요 (직접 해보기)"
	_style_button(btn_tut_ok, COL_FOREST, COL_INK, Color("#fff8ec"), 14)
	btn_tut_ok.pressed.connect(func() -> void:
		audio.play_ui_select()
		tutorial_backdrop.visible = false
		if btn_tut_reopen != null:
			btn_tut_reopen.visible = tutorial_active
	)
	act_row.add_child(btn_tut_ok)

	btn_tut_skip = Button.new()
	btn_tut_skip.custom_minimum_size = Vector2(96, 44)
	btn_tut_skip.text = "건너뛰기"
	_style_button(btn_tut_skip, COL_MANILA, COL_INK, COL_INK, 12)
	btn_tut_skip.pressed.connect(func() -> void:
		audio.play_ui_select()
		stop_tutorial()
		_show_lobby(true)
	)
	act_row.add_child(btn_tut_skip)

	# 수료 완료 버튼 (단계 4)
	tut_done_row = HBoxContainer.new()
	tut_done_row.alignment = BoxContainer.ALIGNMENT_CENTER
	tut_done_row.add_theme_constant_override("separation", 8)
	tut_done_row.visible = false
	vbox.add_child(tut_done_row)

	var btn_tut_keep := Button.new()
	btn_tut_keep.custom_minimum_size = Vector2(180, 44)
	btn_tut_keep.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btn_tut_keep.text = "이대로 2주차 계속"
	_style_button(btn_tut_keep, COL_FOREST, COL_INK, Color("#fff8ec"), 13)
	btn_tut_keep.pressed.connect(func() -> void:
		audio.play_ui_select()
		stop_tutorial()
		_refresh_battle_ui()
	)
	tut_done_row.add_child(btn_tut_keep)

	var btn_tut_pick := Button.new()
	btn_tut_pick.custom_minimum_size = Vector2(160, 44)
	btn_tut_pick.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btn_tut_pick.text = "다른 고객사 고르기"
	_style_button(btn_tut_pick, COL_STAMP_RED, COL_INK, Color("#fff8ec"), 13)
	btn_tut_pick.pressed.connect(func() -> void:
		audio.play_ui_select()
		stop_tutorial()
		_show_lobby(true)
	)
	tut_done_row.add_child(btn_tut_pick)

# ===== 가로(PC) / 세로(휴대폰) 자동 해상도·레이아웃 전환 =====
func _on_viewport_resized() -> void:
	_apply_responsive_layout()

func _apply_responsive_layout() -> void:
	var win := get_window()
	var phys_size := Vector2(DisplayServer.window_get_size())
	if phys_size.x <= 1.0 or phys_size.y <= 1.0:
		phys_size = get_viewport().get_visible_rect().size
	var now_portrait := phys_size.y > phys_size.x * 1.05
	is_portrait = now_portrait

	if DisplayServer.get_name() != "headless" and win != null:
		var target_scale := Vector2i(420, 840) if now_portrait else Vector2i(960, 540)
		if win.content_scale_size != target_scale:
			win.content_scale_size = target_scale

	if battle_top_box != null:
		battle_top_box.vertical = now_portrait
	if battle_bottom_box != null:
		battle_bottom_box.vertical = now_portrait
	if sheet_action_box != null:
		sheet_action_box.vertical = now_portrait
	if diorama_wrap != null:
		diorama_wrap.custom_minimum_size = Vector2(280, 210 if now_portrait else 206)
	if btn_stamp_approve != null:
		btn_stamp_approve.custom_minimum_size = Vector2(0, 56) if now_portrait else Vector2(142, 72)
	if ending_panel != null:
		var max_w := 380.0 if now_portrait else 560.0
		ending_panel.custom_minimum_size = Vector2(max_w, 340)
	if client_card_panel != null:
		client_card_panel.custom_minimum_size = Vector2(364 if now_portrait else 440, 390)
	if tutorial_panel != null:
		tutorial_panel.custom_minimum_size = Vector2(364 if now_portrait else 460, 230)
	if in_lobby and lobby_cat_flow != null:
		_refresh_lobby_choices()

func _show_lobby(show_flag: bool) -> void:
	in_lobby = show_flag
	if show_flag:
		stop_tutorial()
	lobby_scroll.visible = show_flag
	battle_scroll.visible = not show_flag
	ending_backdrop.visible = false
	if client_card_backdrop != null:
		client_card_backdrop.visible = false
	if show_flag:
		_refresh_lobby_choices()
	else:
		_on_proposal_tab_selected(selected_proposal_id, true)
		_refresh_battle_ui()

# ===== 체험형 신입 OJT 튜토리얼 (별도 안내창 + 집중 스포트라이트) =====
func start_tutorial() -> void:
	if categories.is_empty():
		return
	selected_cat_idx = 0
	selected_client_idx = 3 # 컴포즈커피 (4위, 블로그 34%)
	var cat: Dictionary = categories[0]
	var ents: Array = cat.get("entities", [])
	var cid := str(ents[3].get("id", "")) if ents.size() > 3 else str(ents[0].get("id", ""))
	engine.start_contract(cat, cid, 20270111)
	selected_proposal_id = "official" # 1단계에서 [1.블로그] 탭 클릭 유도
	tutorial_active = true
	tutorial_step = 0
	_tutorial_pulse_time = 0.0
	_show_lobby(false)
	_apply_tutorial_step_ui(true)

func stop_tutorial() -> void:
	tutorial_active = false
	_clear_tutorial_pulse()
	_restore_panel_focus()
	if tutorial_backdrop != null:
		tutorial_backdrop.visible = false
	if btn_tut_reopen != null:
		btn_tut_reopen.visible = false

func _restore_panel_focus() -> void:
	for ctrl in [diorama_wrap, ledger_panel_ref, folder_panel_ref, props_col_ref]:
		if ctrl != null:
			ctrl.modulate = Color.WHITE

func _clear_tutorial_pulse() -> void:
	for tb in tab_buttons.values():
		(tb as Control).modulate = Color.WHITE
	if btn_stamp_approve != null:
		btn_stamp_approve.modulate = Color.WHITE
	if btn_phone_pitch != null:
		btn_phone_pitch.modulate = Color.WHITE
	if btn_calendar_end != null:
		btn_calendar_end.modulate = Color.WHITE

func _update_tutorial_pulse() -> void:
	_clear_tutorial_pulse()
	if tutorial_backdrop != null and tutorial_backdrop.visible:
		return
	var glow := Color(1.0, 0.90 + 0.10 * sin(_tutorial_pulse_time * 7.5), 0.65 + 0.35 * sin(_tutorial_pulse_time * 7.5), 1.0)
	if tutorial_step == 0 and tab_buttons.has("blog"):
		(tab_buttons["blog"] as Control).modulate = glow
	elif tutorial_step == 1 and btn_stamp_approve != null:
		btn_stamp_approve.modulate = glow
	elif tutorial_step == 2 and btn_phone_pitch != null:
		btn_phone_pitch.modulate = glow
	elif tutorial_step == 3 and btn_calendar_end != null:
		btn_calendar_end.modulate = glow

func _open_tutorial_popup() -> void:
	if tutorial_backdrop == null or not tutorial_active:
		return
	tutorial_backdrop.visible = true
	if btn_tut_reopen != null:
		btn_tut_reopen.visible = false
	tutorial_panel.pivot_offset = tutorial_panel.custom_minimum_size * 0.5
	tutorial_panel.scale = Vector2(0.90, 0.90)
	var tw := create_tween()
	tw.tween_property(tutorial_panel, "scale", Vector2.ONE, 0.14).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)

func _schedule_tutorial_popup(delay_sec: float = 0.6) -> void:
	if not tutorial_active:
		return
	if DisplayServer.get_name() == "headless" or test_mode:
		_open_tutorial_popup()
		return
	get_tree().create_timer(delay_sec).timeout.connect(func() -> void:
		if tutorial_active and not in_lobby:
			_open_tutorial_popup()
	)

func _apply_tutorial_step_ui(show_popup_now: bool = false) -> void:
	if tutorial_backdrop == null:
		return
	if not tutorial_active:
		_clear_tutorial_pulse()
		_restore_panel_focus()
		tutorial_backdrop.visible = false
		if btn_tut_reopen != null:
			btn_tut_reopen.visible = false
		return

	var is_done := tutorial_step == 4
	tut_done_row.visible = is_done
	btn_tut_ok.visible = not is_done
	btn_tut_skip.visible = not is_done

	var dim := Color(0.72, 0.68, 0.62, 1.0)
	_restore_panel_focus()

	match tutorial_step:
		0:
			lbl_tut_badge.text = "신입 OJT 1/4 · 기획안 확인"
			lbl_tut_text.text = "첫 출근 환영하네! 카페 업종은 네이버 블로그 인용 비중이 34%로 제일 높아."
			lbl_tut_goal.text = "목표: 아래 서류철에서 [1.블로그] 탭 누르기"
			if ledger_panel_ref: ledger_panel_ref.modulate = dim
			if props_col_ref: props_col_ref.modulate = dim
		1:
			lbl_tut_badge.text = "신입 OJT 2/4 · 결재 도장"
			lbl_tut_text.text = "비용 300만원으로 네이버 AI 점수를 확 끌어올릴 수 있지. 바로 결재해 보게!"
			lbl_tut_goal.text = "목표: 빨간 [결재 도장 (300만원)] 클릭"
			if ledger_panel_ref: ledger_panel_ref.modulate = dim
			if props_col_ref: props_col_ref.modulate = dim
		2:
			lbl_tut_badge.text = "신입 OJT 3/4 · 긴급 전화"
			lbl_tut_text.text = "방금 점수 뛴 거 봤나? 예산이나 대표님 신뢰가 부족할 땐 빨간 전화기로 250만원을 챙길 수 있어."
			lbl_tut_goal.text = "목표: 오른쪽 [긴급 예산 전화] 클릭"
			if folder_panel_ref: folder_panel_ref.modulate = dim
			if ledger_panel_ref: ledger_panel_ref.modulate = dim
		3:
			lbl_tut_badge.text = "신입 OJT 4/4 · 주간 마감"
			lbl_tut_text.text = "이번 주 결재 2회를 다 썼군! 달력을 찢으면 경쟁사 반격과 AI 재측정 결과가 떨어지네."
			lbl_tut_goal.text = "목표: 초록색 [탁상 달력] 눌러 1주차 마감"
			if folder_panel_ref: folder_panel_ref.modulate = dim
		4:
			lbl_tut_badge.text = "신입 OJT 수료!"
			lbl_tut_text.text = "감 잡았지? 4주 안에 1위 스타벅스를 넘으면 연봉 1.8억 재계약일세!"
			lbl_tut_goal.text = "이제 2주차를 이어가거나 원하는 고객사를 골라보게."

	if not is_done:
		for cid in tab_buttons.keys():
			(tab_buttons[cid] as Button).disabled = (tutorial_step != 0 or cid != "blog")
		btn_stamp_approve.disabled = (tutorial_step != 1)
		btn_phone_pitch.disabled = (tutorial_step != 2)
		btn_calendar_end.disabled = (tutorial_step != 3)
	else:
		for cid in tab_buttons.keys():
			(tab_buttons[cid] as Button).disabled = false
		_clear_tutorial_pulse()
		_restore_panel_focus()

	if show_popup_now:
		_open_tutorial_popup()
	elif btn_tut_reopen != null:
		btn_tut_reopen.visible = not tutorial_backdrop.visible

func _refresh_lobby_choices() -> void:
	for c in lobby_cat_flow.get_children():
		c.queue_free()
	for c in lobby_client_flow.get_children():
		c.queue_free()

	lobby_mode_lbl.text = "장부 연결: %s" % api_mode_label

	for i in range(categories.size()):
		var cat: Dictionary = categories[i]
		var btn := Button.new()
		btn.custom_minimum_size = Vector2(158, 44) if is_portrait else Vector2(180, 44)
		btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL if is_portrait else Control.SIZE_FILL
		btn.text = "%s\n(%s)" % [str(cat.get("name", "")), str(cat.get("scope", "전국"))] if is_portrait else "%s (%s)" % [str(cat.get("name", "")), str(cat.get("scope", "전국"))]
		var active := i == selected_cat_idx
		_style_button(btn, COL_WOOD_DARK if active else COL_SHEET_ALT, COL_STAMP_RED if active else COL_INK, Color("#fff8ec") if active else COL_INK, 12)
		btn.pressed.connect(func() -> void:
			audio.play_ui_select()
			selected_cat_idx = i
			selected_client_idx = 3
			_refresh_lobby_choices()
		)
		lobby_cat_flow.add_child(btn)

	if categories.is_empty():
		return
	var cur_cat: Dictionary = categories[clampi(selected_cat_idx, 0, categories.size() - 1)]
	var ents: Array = cur_cat.get("entities", [])
	var leader_name := str(ents[0].get("name", "1위")) if ents.size() > 0 else "1위"
	var top_score := float(ents[0].get("score", 80.0)) if ents.size() > 0 else 80.0
	selected_client_idx = clampi(selected_client_idx, 1, maxi(1, ents.size() - 1))

	for i in range(1, mini(ents.size(), 7)):
		var e: Dictionary = ents[i]
		var bname := str(e.get("name", ""))
		var btn := Button.new()
		btn.custom_minimum_size = Vector2(114, 42) if is_portrait else Vector2(138, 42)
		var active := i == selected_client_idx
		btn.text = "[선택] %s" % bname if active else bname
		_style_button(btn, COL_FOREST if active else COL_SHEET, COL_STAMP_RED if active else COL_INK, Color("#fff8ec") if active else COL_INK, 13)
		btn.pressed.connect(func() -> void:
			audio.play_ui_select()
			selected_client_idx = i
			_refresh_lobby_choices()
			_open_client_card(i)
		)
		lobby_client_flow.add_child(btn)

	var sel_ent: Dictionary = ents[selected_client_idx] if selected_client_idx < ents.size() else {}
	var cites: Dictionary = cur_cat.get("citations", {})
	var b_sh := int(cites.get("blog", {}).get("share", 30))
	var y_sh := int(cites.get("youtube", {}).get("share", 20))
	lobby_brief_lbl.text = "선택 고객사: %s (%d위) — 이름을 누르면 4대 AI 노출 점수와 공략 카드가 열립니다. (%s 주차 | 블로그 %d%% · 유튜브 %d%%)" % [
		str(sel_ent.get("name", "")),
		int(sel_ent.get("rank", 4)),
		str(cur_cat.get("edition_week", DataProviderScript.DEFAULT_EDITION_WEEK)),
		b_sh,
		y_sh,
	]

func _on_start_contract_pressed() -> void:
	if categories.is_empty():
		return
	var cat: Dictionary = categories[clampi(selected_cat_idx, 0, categories.size() - 1)]
	var ents: Array = cat.get("entities", [])
	var c_idx := clampi(selected_client_idx, 0, maxi(0, ents.size() - 1))
	var cid := str(ents[c_idx].get("id", "")) if ents.size() > 0 else ""
	engine.start_contract(cat, cid, int(Time.get_ticks_msec()) % 999983 + 1)
	selected_proposal_id = engine._get_top_citation_channel()
	audio.play_campaign_dispatch(0)
	_show_lobby(false)

func _on_proposal_tab_selected(cid: String, silent: bool = false) -> void:
	selected_proposal_id = cid
	if not silent:
		audio.play_ui_select()
	var spec: Dictionary = TycoonEngineScript.CHANNEL_SPECS[cid]
	diorama.set_highlighted_surfaces([spec["primary_surface"], spec["secondary_surface"]])
	_refresh_proposal_sheet()
	if tutorial_active and not silent and tutorial_step == 0 and cid == "blog":
		tutorial_step = 1
		_apply_tutorial_step_ui(true)

func _refresh_proposal_sheet() -> void:
	for cid in tab_buttons.keys():
		var tb: Button = tab_buttons[cid]
		tb.disabled = false
		var active: bool = cid == selected_proposal_id
		_style_button(tb, COL_SHEET if active else COL_SHEET_ALT, COL_STAMP_RED if active else COL_INK, COL_STAMP_DARK if active else COL_INK, 12)

	var cid := selected_proposal_id
	var spec: Dictionary = TycoonEngineScript.CHANNEL_SPECS[cid]
	var share := engine.get_channel_citation_share(cid)
	var disp := engine.get_channel_display_name(cid)
	var cat_name := str(engine.category.get("name", ""))
	var p_label := _surface_kor_name(str(spec["primary_surface"]))
	var s_label := _surface_kor_name(str(spec["secondary_surface"]))

	lbl_prop_title.text = "[기획안] %s" % disp
	lbl_prop_meta.text = "비용 %d만원 · 출처 비중 %d%% · 주력 %s" % [int(spec["cost"]), share, p_label]

	var body := ""
	if cid == "blog":
		body = "[%s] 네이버 블로그 인용 %d%% — %s 점수 집중 상승" % [cat_name, share, p_label]
	elif cid == "youtube":
		body = "유튜브 리뷰 인용 %d%% — %s·%s 동시 상승" % [share, p_label, s_label]
	elif cid == "official":
		body = "공식홈 문서 인용 %d%% — %s 상승 + 이번 주 신뢰 방어" % [share, p_label]
	else:
		body = "커뮤니티 후기 인용 %d%% — 저비용으로 %s 점수 확보" % [share, p_label]
	lbl_prop_body.text = body

	var check := engine.can_run_action(cid)
	btn_stamp_approve.disabled = not bool(check["ok"])
	btn_stamp_approve.text = "결재 도장\n(%d만원)" % int(spec["cost"])

func _surface_kor_name(sid: String) -> String:
	match sid:
		"chatgpt": return "ChatGPT"
		"naver_ai": return "네이버 AI"
		"gemini": return "Gemini"
		"claude": return "Claude"
	return sid

func _on_action_clicked(channel_id: String) -> void:
	var res := engine.execute_action(channel_id)
	if not bool(res.get("ok", false)):
		audio.play_error()
		engine.last_event = {"type": "danger", "title": "결재 보류", "body": str(res.get("reason", "실행할 수 없습니다."))}
		_refresh_battle_ui()
		return

	if channel_id == "pitch":
		audio.play_phone_ring()
		diorama.trigger_campaign_fx(0, [], "+250만원 · 신뢰+1", COL_FOREST)
	else:
		audio.play_campaign_dispatch(engine.consecutive_climbs)
		diorama.trigger_campaign_fx(
			int(res["staff_index"]),
			res["targets"],
			"+%.1f점" % float(res["score_delta"]),
			COL_FOREST
		)
		if bool(res.get("climbed", false)):
			audio.play_rank_up(int(res["new_rank"]) == 1)
			diorama.trigger_rank_up(int(res["new_rank"]))

	engine.last_event = {
		"type": "reward",
		"title": "결재 승인" if channel_id != "pitch" else "긴급 통화 완료",
		"body": str(res.get("message", "")),
	}
	_sync_metrics_from_engine()
	var tut_advanced := false
	if tutorial_active:
		if tutorial_step == 1 and channel_id != "pitch":
			tutorial_step = 2
			tut_advanced = true
		elif tutorial_step == 2 and channel_id == "pitch":
			tutorial_step = 3
			tut_advanced = true
	_refresh_battle_ui()
	if tut_advanced:
		_schedule_tutorial_popup(0.65)

func _on_end_week_clicked() -> void:
	audio.play_week_scan(engine.week)
	diorama.trigger_week_scan()
	var res := engine.advance_week()
	if not bool(res.get("ok", false)):
		return

	if bool(res.get("shock", false)):
		audio.play_rival_shock(engine.trust <= 1)
		diorama.trigger_danger_shock("경쟁사 반격!")
	elif bool(res.get("climbed", false)):
		audio.play_rank_up(engine.current_rank == 1)
		diorama.trigger_rank_up(engine.current_rank)

	_sync_metrics_from_engine()
	var tut_finished := false
	if tutorial_active and tutorial_step == 3:
		tutorial_step = 4
		tut_finished = true
	_refresh_battle_ui()
	if tut_finished:
		_schedule_tutorial_popup(0.65)

	if bool(res.get("finished", false)):
		stop_tutorial()
		_open_ending_modal()

func _refresh_battle_ui() -> void:
	var client := engine.get_client()
	var edition := str(engine.category.get("edition_week", DataProviderScript.DEFAULT_EDITION_WEEK))

	lbl_hud_client.text = "[%s] %s (현재 %d위)" % [str(engine.category.get("name", "")), engine.client_name, engine.current_rank]
	lbl_hud_week.text = "%d/%d주차" % [engine.week, TycoonEngineScript.MAX_WEEKS]
	lbl_hud_ap.text = "결재 %d/%d" % [engine.ap, TycoonEngineScript.ACTIONS_PER_WEEK]
	lbl_hud_budget.text = "예산 %d만원" % engine.budget
	lbl_hud_trust.text = "신뢰 %d/%d" % [engine.trust, TycoonEngineScript.MAX_TRUST]
	lbl_hud_trust.add_theme_color_override("font_color", Color("#ffb4a8") if engine.trust <= 1 else Color("#e8f0d8"))
	lbl_footer.text = "출처: GenRank.com | 기준 주차: %s | %s" % [edition, api_mode_label]

	if engine.last_event.has("body"):
		var ev_type := str(engine.last_event.get("type", "info"))
		lbl_ticker.text = "[%s] %s" % [str(engine.last_event.get("title", "보고")), str(engine.last_event.get("body", ""))]
		lbl_ticker.add_theme_color_override("font_color", COL_STAMP_RED if ev_type == "danger" else (COL_FOREST if ev_type == "reward" else COL_INK))

	diorama.update_surfaces(client.get("surfaces", {}), engine.trust)

	# 종이 순위 전표 줄표 갱신 (반복 카드 상자 대신 인쇄된 얇은 줄표)
	for child in ledger_rows_box.get_children():
		child.queue_free()

	for i in range(mini(5, engine.leaderboard.size())):
		var e: Dictionary = engine.leaderboard[i]
		var is_client := str(e.get("id", "")) == engine.client_id
		var row_bg := PanelContainer.new()
		var bg_c := Color("#f0e1b8") if is_client else Color(0, 0, 0, 0)
		var bd_c := COL_STAMP_RED if is_client else Color("#d2c3a4")
		var sb := _make_paper_box(bg_c, bd_c, 0, 6, 5, false)
		sb.border_width_bottom = 2 if is_client else 1
		row_bg.add_theme_stylebox_override("panel", sb)

		var hbox := HBoxContainer.new()
		row_bg.add_child(hbox)

		var rank_tag := "1위" if i == 0 else "%d위" % (i + 1)
		var name_txt := "%s  %s%s" % [rank_tag, str(e.get("name", "")), "  [내 담당]" if is_client else ""]
		var name_lbl := _make_label(name_txt, 13, COL_STAMP_DARK if is_client else COL_INK)
		name_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		hbox.add_child(name_lbl)

		var sc_lbl := _make_label("%.1f점" % float(e.get("sim_score", 0.0)), 13, COL_FOREST if is_client else COL_INK_SOFT)
		hbox.add_child(sc_lbl)
		ledger_rows_box.add_child(row_bg)

	_refresh_proposal_sheet()

	var pitch_check := engine.can_run_action("pitch")
	btn_phone_pitch.disabled = not bool(pitch_check["ok"])
	btn_calendar_end.disabled = engine.finished
	if engine.week >= TycoonEngineScript.MAX_WEEKS:
		btn_calendar_end.text = "4주차 최종 마감\n계약 평가서 받기"
	elif engine.ap == 0:
		btn_calendar_end.text = "%d주차 마감\n달력 찢고 재측정" % engine.week
	else:
		btn_calendar_end.text = "%d주차 조기 마감\n(결재 %d회 남음)" % [engine.week, engine.ap]

	if tutorial_active:
		_apply_tutorial_step_ui()

func _open_ending_modal() -> void:
	var is_win := engine.outcome == "victory"
	audio.play_ending(is_win)
	ending_seal_rect.visible = is_win
	lbl_end_grade.text = "최종 평가: %s등급" % engine.grade
	lbl_end_grade.add_theme_color_override("font_color", COL_FOREST if is_win else COL_STAMP_RED)

	if engine.grade == "S":
		lbl_end_title.text = "AI 추천 1위 탈환 — 연봉 1.8억원 재계약 제안"
	elif is_win:
		lbl_end_title.text = "순위 상승 달성 — 다음 분기 연장 계약 체결"
	elif engine.fail_reason == "CONTRACT_TERMINATED":
		lbl_end_title.text = "신뢰도 바닥 — 중도 계약 해지 통보"
	else:
		lbl_end_title.text = "4주 기한 만료 — 순위 반등 실패"

	lbl_end_summary.text = "%s: %d위 -> %d위 마감 | 잔여 예산 %d만원 | 제안 연봉 %.1f억원" % [
		engine.client_name, engine.start_rank, engine.current_rank, engine.budget, float(engine.salary_offer) / 10000.0
	]

	var top_chan := engine._get_top_citation_channel()
	var leader_name := str(engine.get_leader().get("name", "1위 브랜드"))
	lbl_end_report.text = "계약 결산 메모 (%s 기준 주차 · 출처: GenRank.com)\n- [%s] 업종에서 AI가 가장 자주 끌어다 쓴 출처는 %s(%d%%)였습니다.\n- 최종 1위는 %s입니다. AI 비중(ChatGPT 24% · 네이버 21% · Gemini 19% · Claude 16%)과 업종 출처 비중을 맞춰 예산을 쓰면 1위 역전이 빨라집니다." % [
		str(engine.category.get("edition_week", DataProviderScript.DEFAULT_EDITION_WEEK)),
		str(engine.category.get("name", "")),
		engine.get_channel_display_name(top_chan),
		engine.get_channel_citation_share(top_chan),
		leader_name,
	]
	btn_copy_report.text = "평가서 복사"
	ending_backdrop.visible = true

# ===== 실시간 GenRank 서버 프록시 연동 =====
func _try_fetch_live_categories() -> void:
	var base := PROXY_BASE_URL
	if OS.has_feature("web"):
		var origin_val = JavaScriptBridge.eval("window.location.origin", true)
		if typeof(origin_val) == TYPE_STRING and str(origin_val).begins_with("http"):
			base = str(origin_val)
	var url := "%s/api/categories" % base
	http_req.request(url)

func _on_http_completed(result: int, response_code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	if result != HTTPRequest.RESULT_SUCCESS or response_code != 200:
		return
	var parsed = JSON.parse_string(body.get_string_from_utf8())
	if typeof(parsed) != TYPE_DICTIONARY:
		return
	var mode := str(parsed.get("mode", "sample"))
	if mode == "live":
		api_mode_label = "GenRank API v2 실시간 장부"
	else:
		api_mode_label = "로컬 서버 연결됨 (샘플 장부 · .env 키 입력 시 실시간)"
	if in_lobby:
		_refresh_lobby_choices()
	else:
		_refresh_battle_ui()

# ===== 헤드리스 테스트 훅 =====
func enable_test_mode(enabled: bool) -> void:
	test_mode = enabled

func force_reset_for_test(test_seed: int) -> void:
	seed(test_seed)
	var cat: Dictionary = categories[0]
	var ents: Array = cat.get("entities", [])
	var cid := str(ents[4].get("id", "")) if ents.size() > 4 else str(ents[0].get("id", ""))
	engine.start_contract(cat, cid, test_seed)
	_sync_metrics_from_engine()
	_show_lobby(false)

func step_for_test(delta: float, action_a: bool, action_b: bool, action_c: bool) -> void:
	test_action_a = action_a
	test_action_b = action_b
	test_action_c = action_c
	if action_a:
		engine.execute_action("blog")
	elif action_b:
		engine.execute_action("official")
	elif action_c:
		engine.advance_week()
	_simulate_frame(delta)

func get_metrics() -> Dictionary:
	return {
		"score": score,
		"game_over": game_over,
		"elapsed": elapsed,
		"active_entities": active_entities.size(),
		"week": engine.week,
		"current_rank": engine.current_rank,
		"budget": engine.budget,
		"trust": engine.trust,
		"grade": engine.grade,
		"entity_type_counts": entity_type_counts.duplicate(true),
		"max_single_type_ratio": max_single_type_ratio,
		"behavior_event_counts": behavior_event_counts.duplicate(true),
		"avg_active_entities_30s": avg_active_entities_30s,
		"untelegraphed_fail_count": untelegraphed_fail_count,
	}

func step_for_test_dict(delta: float, inputs: Dictionary) -> void:
	step_for_test(
		delta,
		bool(inputs.get("action_a", false)),
		bool(inputs.get("action_b", false)),
		bool(inputs.get("action_c", false))
	)

func get_test_input_channels() -> Array:
	return [
		{"name": "action_a", "type": "bool"},
		{"name": "action_b", "type": "bool"},
		{"name": "action_c", "type": "bool"},
	]

func get_monotonous_policies() -> Array:
	return []

func get_exploration_policies() -> Array:
	return []

func set_wave_for_test(target_phase: int) -> void:
	engine.week = clampi(target_phase, 1, TycoonEngineScript.MAX_WEEKS)
