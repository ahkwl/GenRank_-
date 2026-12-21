extends Node
class_name AudioController

## creating-godot-procedural-audio 스킬 기반 — 을지로 아날로그 오피스 폴리 오디오
## - 타자기 클릭, 고무 결재도장 쾅!, 종이 넘김, 탁상달력 찢김, 빨간 전화벨, 황동 종소리 합성
## - Headless 모드에서는 안전하게 no-op 처리

const AudioSynth = preload("res://audio_synth.gd")
const SAMPLE_RATE := 22050

var muted := false
var _headless := false
var _players: Array[AudioStreamPlayer] = []
var _streams: Dictionary = {}
var _rng := RandomNumberGenerator.new()

func _ready() -> void:
	_headless = DisplayServer.get_name() == "headless"
	_rng.seed = 1999
	if _headless:
		return
	for i in range(4):
		var p := AudioStreamPlayer.new()
		p.volume_db = -7.0
		add_child(p)
		_players.append(p)
	_build_sound_bank()

func _build_sound_bank() -> void:
	# 1) 타자기 / 서류 탭 넘기기 클릭
	_streams["select"] = _render_notes([
		{"freq": 0.0, "dur": 0.014, "wave": "noise", "vol": 0.24},
		{"freq": 780.0, "dur": 0.028, "wave": "triangle", "vol": 0.22},
	])
	# 2) 고무 결재 도장 '쾅!' 타격음 (낮은 나무 책상 울림 + 잉크패드 스냅)
	_streams["dispatch"] = _render_notes([
		{"freq": 125.0, "dur": 0.055, "wave": "triangle", "vol": 0.55},
		{"freq": 72.0, "dur": 0.075, "wave": "sine", "vol": 0.48},
		{"freq": 0.0, "dur": 0.03, "wave": "noise", "vol": 0.22},
		{"freq": 523.25, "dur": 0.06, "wave": "triangle", "vol": 0.20},
	])
	# 3) 압정/메모 코르크보드 꽂힘
	_streams["packet"] = _render_notes([
		{"freq": 0.0, "dur": 0.012, "wave": "noise", "vol": 0.18},
		{"freq": 680.0, "dur": 0.042, "wave": "triangle", "vol": 0.26},
	])
	# 4) 탁상 달력 찢어 넘기기 (종이 찢김 + 타자기 종소리)
	_streams["scan"] = _render_notes([
		{"freq": 0.0, "dur": 0.09, "wave": "noise", "vol": 0.22},
		{"freq": 0.0, "dur": 0.06, "wave": "noise", "vol": 0.14},
		{"freq": 1046.5, "dur": 0.16, "wave": "sine", "vol": 0.30},
	])
	# 5) 빨간 탁상 전화기 따르릉! (긴급 예산 통화)
	_streams["phone"] = _render_notes([
		{"freq": 460.0, "dur": 0.055, "wave": "triangle", "vol": 0.34},
		{"freq": 510.0, "dur": 0.055, "wave": "triangle", "vol": 0.34},
		{"freq": 460.0, "dur": 0.055, "wave": "triangle", "vol": 0.34},
		{"freq": 510.0, "dur": 0.075, "wave": "triangle", "vol": 0.34},
	])
	# 6) 황동 데스크 벨 순위 상승
	_streams["rank_up"] = _render_notes([
		{"freq": 659.25, "dur": 0.07, "wave": "triangle", "vol": 0.34},
		{"freq": 880.0, "dur": 0.09, "wave": "sine", "vol": 0.38},
		{"freq": 1318.5, "dur": 0.24, "wave": "sine", "vol": 0.42},
	])
	# 7) 긴급 팩스 / 경쟁사 경보
	_streams["shock"] = _render_notes([
		{"freq": 210.0, "dur": 0.09, "wave": "square", "vol": 0.22, "duty": 0.5},
		{"freq": 0.0, "dur": 0.08, "wave": "noise", "vol": 0.20},
		{"freq": 150.0, "dur": 0.16, "wave": "triangle", "vol": 0.35},
	])
	# 8) 예산 부족 / 불가
	_streams["error"] = _render_notes([
		{"freq": 165.0, "dur": 0.065, "wave": "triangle", "vol": 0.32},
		{"freq": 130.0, "dur": 0.085, "wave": "triangle", "vol": 0.32},
	])
	# 9) 계약 성공 / 계약 해지 엔딩
	_streams["victory"] = _render_notes([
		{"freq": 523.25, "dur": 0.08, "wave": "triangle", "vol": 0.36},
		{"freq": 659.25, "dur": 0.08, "wave": "triangle", "vol": 0.36},
		{"freq": 783.99, "dur": 0.09, "wave": "triangle", "vol": 0.38},
		{"freq": 1046.5, "dur": 0.28, "wave": "sine", "vol": 0.44},
	])
	_streams["defeat"] = _render_notes([
		{"freq": 110.0, "dur": 0.09, "wave": "triangle", "vol": 0.42},
		{"freq": 349.23, "dur": 0.12, "wave": "triangle", "vol": 0.28},
		{"freq": 293.66, "dur": 0.26, "wave": "triangle", "vol": 0.30},
	])

func _render_notes(notes: Array) -> AudioStreamWAV:
	var total_samples := 0
	for n in notes:
		total_samples += int(float(n["dur"]) * SAMPLE_RATE)
	var bytes := PackedByteArray()
	bytes.resize(total_samples * 2)
	var write_idx := 0
	var phase := 0.0

	for n in notes:
		var dur := float(n["dur"])
		var freq := float(n["freq"])
		var wave := str(n["wave"])
		var vol := float(n["vol"])
		var duty := float(n.get("duty", 0.5))
		var count := int(dur * SAMPLE_RATE)
		for i in range(count):
			var t := float(i) / float(SAMPLE_RATE)
			var env := AudioSynth.sfx_envelope(t, dur, 0.05, 0.42)
			phase += freq / float(SAMPLE_RATE)
			var raw := 0.0
			if wave == "sine":
				raw = AudioSynth.sine(phase)
			elif wave == "square":
				raw = AudioSynth.square(phase, duty)
			elif wave == "triangle":
				raw = AudioSynth.triangle(phase)
			else:
				raw = AudioSynth.noise(_rng)
			var s := clampf(raw * env * vol, -0.95, 0.95)
			var pcm := int(round(s * 32767.0))
			bytes[write_idx] = pcm & 0xFF
			bytes[write_idx + 1] = (pcm >> 8) & 0xFF
			write_idx += 2

	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = SAMPLE_RATE
	wav.stereo = false
	wav.data = bytes
	return wav

func _play(key: String, pitch_scale: float = 1.0) -> void:
	if _headless or muted or not _streams.has(key):
		return
	for p in _players:
		if not p.playing:
			p.stream = _streams[key]
			p.pitch_scale = clampf(pitch_scale, 0.7, 1.45)
			p.play()
			return
	_players[0].stream = _streams[key]
	_players[0].pitch_scale = clampf(pitch_scale, 0.7, 1.45)
	_players[0].play()

func toggle_mute() -> bool:
	muted = not muted
	return muted

func play_ui_select() -> void:
	_play("select", 1.0)

func play_campaign_dispatch(combo_level: int = 0) -> void:
	_play("dispatch", 1.0 + float(mini(combo_level, 4)) * 0.04)

func play_phone_ring() -> void:
	_play("phone", 1.0)

func play_packet_hit(monitor_idx: int = 0) -> void:
	_play("packet", 0.94 + float(monitor_idx) * 0.07)

func play_week_scan(week: int = 1) -> void:
	_play("scan", 0.96 + float(week - 1) * 0.04)

func play_rank_up(reached_first: bool = false) -> void:
	_play("rank_up", 1.1 if reached_first else 1.0)

func play_rival_shock(low_trust: bool = false) -> void:
	_play("shock", 0.88 if low_trust else 1.0)

func play_error() -> void:
	_play("error", 1.0)

func play_ending(is_victory: bool) -> void:
	_play("victory" if is_victory else "defeat", 1.0)
