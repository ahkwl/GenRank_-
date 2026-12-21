extends Control
class_name OfficeDiorama

## 을지로 광고대행사 코르크보드 & 월넛 책상 디오라마
## - 파랑/보라/네온/유리상자 0%: 따뜻한 석고벽, 코르크보드, 포스트잇 게이지, 주홍 결재 도장, 종이 메모 비행 연출
## - Control 기반 반응형 드로잉으로 PC(가로)와 휴대폰(세로) 모두 선명하게 스케일링

const TEX_DESK_BG := preload("res://assets/sprites/desk_scene.png")
const TEX_MEMO := preload("res://assets/sprites/memo_slip.png")
const TEX_INK_APPROVED := preload("res://assets/sprites/ink_approved.png")
const TEX_SEAL_GOLD := preload("res://assets/sprites/seal_gold.png")
const TEX_CLIENT_OK := preload("res://assets/sprites/portrait_client_ok.png")
const TEX_CLIENT_WARN := preload("res://assets/sprites/portrait_client_warn.png")
const TEX_DIRECTOR := preload("res://assets/sprites/portrait_director.png")

const MAX_MEMOS := 12
const MAX_POPUPS := 10

const SURFACE_IDS := ["chatgpt", "naver_ai", "gemini", "claude"]
const SURFACE_NAMES := ["ChatGPT", "네이버 AI", "Gemini", "Claude"]
const SURFACE_WEIGHTS := ["24%", "21%", "19%", "16%"]
const NOTE_BG_COLORS := [
	Color("#f7eed6"), # 갱지 크림
	Color("#e7f0de"), # 연두 메모지
	Color("#f8ecd1"), # 머스타드 메모지
	Color("#f4e2d8"), # 살구 메모지
]
const BAR_INK_COLORS := [
	Color("#2e6f4e"), # 포레스트 그린
	Color("#3b7a44"), # 딥 올리브 그린
	Color("#b87a24"), # 황동 오커
	Color("#a8432e"), # 테라코타 브릭
]

var _time := 0.0
var _surfaces: Dictionary = {"chatgpt": 60.0, "naver_ai": 60.0, "gemini": 60.0, "claude": 60.0}
var _highlighted: Array = []
var _memos: Array = [] # {start, end, t, dur, idx}
var _popups: Array = [] # {pos, text, color, t, dur}
var _stamp_flash := 0.0
var _danger_flash := 0.0
var _victory_flash := 0.0
var _scan_timer := 0.0
var _shake_amp := 0.0
var _client_trust := 3
var _font: Font = null

signal packet_arrived(monitor_idx: int)

func _ready() -> void:
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_font = ThemeDB.fallback_font
	clip_contents = true

func set_font(f: Font) -> void:
	if f != null:
		_font = f

func update_surfaces(surfaces: Dictionary, trust_level: int = 3) -> void:
	_surfaces = surfaces.duplicate(true)
	_client_trust = trust_level
	queue_redraw()

func set_highlighted_surfaces(surface_ids: Array) -> void:
	_highlighted = surface_ids.duplicate()
	queue_redraw()

func _get_note_rects() -> Array[Rect2]:
	var w := maxf(240.0, size.x)
	var h := maxf(140.0, size.y)
	# 코르크보드 영역 (전체 320x180 기준 x:24..296, y:18..84 비율)
	var pad_x := w * 0.08
	var top_y := h * 0.12
	var board_w := w - pad_x * 2.0
	var note_h := h * 0.42
	var gap := maxf(6.0, w * 0.018)
	var note_w := (board_w - gap * 3.0) / 4.0
	var rects: Array[Rect2] = []
	for i in range(4):
		var rx := pad_x + float(i) * (note_w + gap)
		rects.append(Rect2(rx, top_y, note_w, note_h))
	return rects

func trigger_campaign_fx(_staff_idx: int, target_surfaces: Array, label_text: String, color: Color) -> void:
	_stamp_flash = 0.72
	_shake_amp = 3.2
	var origin := Vector2(size.x * 0.5, size.y * 0.88)
	var rects := _get_note_rects()

	if target_surfaces.is_empty():
		_spawn_popup(Vector2(size.x * 0.5, size.y * 0.65), label_text, color)
		return

	for t_id in target_surfaces:
		var idx := SURFACE_IDS.find(str(t_id))
		if idx == -1:
			continue
		var dest := rects[idx].get_center()
		for b in range(2):
			if _memos.size() >= MAX_MEMOS:
				_memos.pop_front()
			_memos.append({
				"start": origin + Vector2(randf_range(-16.0, 16.0), 0.0),
				"end": dest + Vector2(randf_range(-8.0, 8.0), randf_range(-4.0, 4.0)),
				"t": -float(b) * 0.08,
				"dur": 0.42,
				"idx": idx,
			})
		_spawn_popup(dest + Vector2(0.0, 14.0), label_text, color)

func trigger_week_scan() -> void:
	_scan_timer = 0.52

func trigger_rank_up(new_rank: int) -> void:
	_victory_flash = 0.75
	_spawn_popup(Vector2(size.x * 0.5, size.y * 0.48), "%d위 등극!" % new_rank, Color("#2e6f4e"))

func trigger_danger_shock(msg: String = "경쟁사 반격!") -> void:
	_danger_flash = 0.6
	_shake_amp = 5.5
	_spawn_popup(Vector2(size.x * 0.5, size.y * 0.48), msg, Color("#c43628"))

func _spawn_popup(pos: Vector2, text: String, color: Color) -> void:
	if _popups.size() >= MAX_POPUPS:
		_popups.pop_front()
	_popups.append({"pos": pos, "text": text, "color": color, "t": 0.0, "dur": 1.25})

func _process(delta: float) -> void:
	_time += delta

	var alive_m: Array = []
	for m in _memos:
		m["t"] = float(m["t"]) + delta
		if float(m["t"]) >= float(m["dur"]):
			emit_signal("packet_arrived", int(m["idx"]))
		else:
			alive_m.append(m)
	_memos = alive_m

	var alive_p: Array = []
	for p in _popups:
		p["t"] = float(p["t"]) + delta
		if float(p["t"]) < float(p["dur"]):
			alive_p.append(p)
	_popups = alive_p

	if _stamp_flash > 0.0:
		_stamp_flash = maxf(0.0, _stamp_flash - delta)
	if _scan_timer > 0.0:
		_scan_timer = maxf(0.0, _scan_timer - delta)
	if _danger_flash > 0.0:
		_danger_flash = maxf(0.0, _danger_flash - delta)
	if _victory_flash > 0.0:
		_victory_flash = maxf(0.0, _victory_flash - delta)
	if _shake_amp > 0.05:
		_shake_amp = lerpf(_shake_amp, 0.0, clampf(delta * 14.0, 0.0, 1.0))
	else:
		_shake_amp = 0.0

	queue_redraw()

func _draw() -> void:
	var shake_off := Vector2(randf_range(-_shake_amp, _shake_amp), randf_range(-_shake_amp, _shake_amp)) if _shake_amp > 0.0 else Vector2.ZERO
	draw_set_transform(shake_off, 0.0, Vector2.ONE)

	# 1) 을지로 코르크보드 + 월넛 책상 픽셀 배경
	draw_texture_rect(TEX_DESK_BG, Rect2(Vector2.ZERO, size), false)

	# 2) 코르크보드 위 4장의 핀 고정 포스트잇 (AI별 노출률 게이지)
	var rects := _get_note_rects()
	var title_sz := clampi(int(size.x * 0.028), 11, 14)
	var score_sz := clampi(int(size.x * 0.036), 13, 18)

	for i in range(4):
		var r: Rect2 = rects[i]
		var sid: String = str(SURFACE_IDS[i])
		var val := clampf(float(_surfaces.get(sid, 50.0)), 0.0, 100.0)
		var is_hl := _highlighted.has(sid)

		# 포스트잇 종이 그림자 + 종이 본체
		draw_rect(Rect2(r.position + Vector2(3, 3), r.size), Color(0.18, 0.11, 0.06, 0.45), true)
		draw_rect(r, NOTE_BG_COLORS[i], true)
		draw_rect(r, Color("#c43628") if is_hl else Color("#3b3026"), false, 2.5 if is_hl else 1.5)

		# 상단 빨간/황동 압정
		var pin_center := Vector2(r.position.x + r.size.x * 0.5, r.position.y + 4)
		draw_circle(pin_center, 3.5, Color("#c43628") if i % 2 == 0 else Color("#2e6f4e"))
		draw_circle(pin_center + Vector2(-1, -1), 1.2, Color("#f6eed9"))

		# AI 이름 + 가중치 + 점수
		if _font != null:
			draw_string(_font, Vector2(r.position.x + 6, r.position.y + 20), SURFACE_NAMES[i], HORIZONTAL_ALIGNMENT_LEFT, r.size.x - 10, title_sz, Color("#1e1812"))
			draw_string(_font, Vector2(r.position.x + 6, r.position.y + 34), "비중 %s" % SURFACE_WEIGHTS[i], HORIZONTAL_ALIGNMENT_LEFT, r.size.x - 10, max(10, title_sz - 2), Color("#6b5a47"))
			draw_string(_font, Vector2(r.position.x + r.size.x - 36, r.position.y + 34), "%d" % int(round(val)), HORIZONTAL_ALIGNMENT_RIGHT, 30, score_sz, BAR_INK_COLORS[i])

		# 잉크 게이지 바 (종이 위 만년필/형광펜 스타일)
		var bar_y := r.position.y + r.size.y - 16
		var bar_bg := Rect2(r.position.x + 6, bar_y, r.size.x - 12, 9)
		draw_rect(bar_bg, Color("#dfd1b2"), true)
		draw_rect(Rect2(bar_bg.position, Vector2(bar_bg.size.x * (val / 100.0), bar_bg.size.y)), BAR_INK_COLORS[i], true)
		draw_rect(bar_bg, Color("#3b3026"), false, 1.0)

	# 3) 책상 위 디렉터 & 클라이언트 대표 초상화 (비율 고정, 찌그러짐 방지)
	var bob := sin(_time * 3.2) * 1.5
	var p_h := clampf(size.y * 0.22, 30.0, 44.0)
	var p_w := p_h * 1.45 # 32x22 원본 종횡비 유지
	var dir_rect := Rect2(size.x * 0.12, size.y * 0.65 + bob, p_w, p_h)
	var cli_rect := Rect2(size.x * 0.88 - p_w, size.y * 0.65 - bob, p_w, p_h)

	# 목재 액자 받침 + 초상화
	draw_rect(dir_rect.grow(3.0), Color("#f6eed9"), true)
	draw_rect(dir_rect.grow(3.0), Color("#3b3026"), false, 2.0)
	draw_texture_rect(TEX_DIRECTOR, dir_rect, false)

	var cli_tex := TEX_CLIENT_WARN if (_client_trust <= 1 or _danger_flash > 0.0) else TEX_CLIENT_OK
	draw_rect(cli_rect.grow(3.0), Color("#f6eed9"), true)
	draw_rect(cli_rect.grow(3.0), Color("#c43628") if _client_trust <= 1 else Color("#3b3026"), false, 2.0)
	draw_texture_rect(cli_tex, cli_rect, false)

	if _font != null:
		draw_string(_font, Vector2(dir_rect.position.x - 4, dir_rect.end.y + 14), "기획팀장(나)", HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Color("#f6eed9"))
		var cli_mood := "클라이언트(분노!)" if _client_trust <= 1 else "클라이언트 대표"
		draw_string(_font, Vector2(cli_rect.position.x - 10, cli_rect.end.y + 14), cli_mood, HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Color("#ffd6cc") if _client_trust <= 1 else Color("#f6eed9"))

	# 4) 주간 결산 자(룰러) 스캔 라인
	if _scan_timer > 0.0:
		var prog := 1.0 - (_scan_timer / 0.52)
		var sx := size.x * 0.08 + prog * (size.x * 0.84)
		draw_line(Vector2(sx, size.y * 0.1), Vector2(sx, size.y * 0.58), Color(0.77, 0.21, 0.16, 0.85), 3.0)

	# 5) 결재 승인 주홍 도장 자국 연출
	if _stamp_flash > 0.0:
		var alpha := minf(1.0, _stamp_flash * 1.6)
		var s_rect := Rect2(size.x * 0.5 - 46, size.y * 0.64, 92, 44)
		draw_texture_rect(TEX_INK_APPROVED, s_rect, false, Color(1, 1, 1, alpha))

	# 6) 비행 중인 종이 메모 슬립
	for m in _memos:
		var t := float(m["t"])
		if t < 0.0:
			continue
		var u := clampf(t / float(m["dur"]), 0.0, 1.0)
		var s: Vector2 = m["start"]
		var e: Vector2 = m["end"]
		var ctrl := (s + e) * 0.5 + Vector2(0.0, -40.0)
		var pos := s.lerp(ctrl, u).lerp(ctrl.lerp(e, u), u)
		draw_texture_rect(TEX_MEMO, Rect2(pos - Vector2(12, 9), Vector2(24, 18)), false)

	# 7) 위험/승급 피드백 오버레이
	if _danger_flash > 0.0:
		draw_rect(Rect2(Vector2.ZERO, size), Color(0.77, 0.21, 0.16, _danger_flash * 0.25), true)
	if _victory_flash > 0.0:
		draw_texture_rect(TEX_SEAL_GOLD, Rect2(size.x * 0.5 - 22, size.y * 0.58, 44, 44), false, Color(1, 1, 1, minf(1.0, _victory_flash * 1.6)))

	# 8) 플로팅 점수 팝업 (종이 배지 위 선명한 잉크)
	if _font != null:
		for p in _popups:
			var u := clampf(float(p["t"]) / float(p["dur"]), 0.0, 1.0)
			var pos: Vector2 = p["pos"] + Vector2(0.0, -u * 22.0)
			var col: Color = p["color"]
			var a := 1.0 - smoothstep(0.55, 1.0, u)
			col.a = a
			draw_string(_font, pos + Vector2(1, 1), str(p["text"]), HORIZONTAL_ALIGNMENT_CENTER, -1, 15, Color(0.96, 0.93, 0.85, a))
			draw_string(_font, pos, str(p["text"]), HORIZONTAL_ALIGNMENT_CENTER, -1, 15, col)
