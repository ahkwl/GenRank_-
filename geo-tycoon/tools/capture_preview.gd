extends SceneTree

## 로비 및 오피스 전투 화면 렌더링 스크린샷 캡처 유틸리티
func _initialize() -> void:
	var scene := load("res://main.tscn") as PackedScene
	var inst := scene.instantiate()
	root.add_child(inst)
	call_deferred("_capture_sequence", inst)

func _capture_sequence(inst: Node) -> void:
	await process_frame
	await process_frame
	await process_frame
	# 첫 진입 화면: 체험형 OJT 튜토리얼 캡처
	var img_tut := root.get_texture().get_image()
	if img_tut:
		img_tut.save_png("res://logs/preview_tutorial.png")
		print("[CAPTURE] saved logs/preview_tutorial.png")

	# 로비 이동 후 새 수주 대장 캡처
	inst.stop_tutorial()
	inst._show_lobby(true)
	await process_frame
	await process_frame
	var img_lobby := root.get_texture().get_image()
	if img_lobby:
		img_lobby.save_png("res://logs/preview_lobby.png")
		print("[CAPTURE] saved logs/preview_lobby.png")

	# 고객사 이름 클릭 -> 카드게임 스타일 의뢰 카드 팝업 캡처
	inst._open_client_card(3)
	for _k in range(12):
		await process_frame
	var img_card := root.get_texture().get_image()
	if img_card:
		img_card.save_png("res://logs/preview_client_card.png")
		print("[CAPTURE] saved logs/preview_client_card.png")
	inst._close_client_card()

	# 계약 시작 + 블로그 캠페인 1회 실행 후 배틀/오피스 화면 캡처
	inst._on_start_contract_pressed()
	await process_frame
	await process_frame
	inst._on_action_clicked("blog")
	for _i in range(8):
		await process_frame
	var img_battle := root.get_texture().get_image()
	if img_battle:
		img_battle.save_png("res://logs/preview_battle.png")
		print("[CAPTURE] saved logs/preview_battle.png")
	quit(0)
