extends RefCounted
class_name DataProvider

## GenRank.com API v2 호환 데이터 제공자
## - 전국 카테고리 4종 + 지역(로컬) 지수 카테고리 1종(강남 치과) 내장
## - 웹 배포/로컬 서버 연결 시 /api/categories 및 /api/arena/<key> 프록시에서 실시간 로드 가능
## - API 키는 절대 클라이언트(Godot)에 저장하지 않음

const DEFAULT_EDITION_WEEK := "2026-12-20"

const AI_MODELS := [
	{
		"id": "chatgpt",
		"name": "ChatGPT",
		"short": "GPT",
		"weight": 0.24,
		"color": Color("#34d399"),
		"preferred_channel": "official",
	},
	{
		"id": "naver_ai",
		"name": "네이버 AI",
		"short": "NVR",
		"weight": 0.21,
		"color": Color("#22c55e"),
		"preferred_channel": "blog",
	},
	{
		"id": "gemini",
		"name": "Gemini",
		"short": "GEM",
		"weight": 0.19,
		"color": Color("#38bdf8"),
		"preferred_channel": "youtube",
	},
	{
		"id": "claude",
		"name": "Claude",
		"short": "CLD",
		"weight": 0.16,
		"color": Color("#fbbf24"),
		"preferred_channel": "community",
	},
]

static func get_fallback_categories() -> Array:
	return [
		{
			"key": "cafe-franchise",
			"name": "프랜차이즈 카페",
			"scope": "전국 지수",
			"edition_week": DEFAULT_EDITION_WEEK,
			"entities": [
				{"id": "starbucks", "name": "스타벅스", "rank": 1, "previous_rank": 1, "score": 84.2, "surfaces": {"chatgpt": 86, "naver_ai": 68, "gemini": 84, "claude": 82}},
				{"id": "mega-coffee", "name": "메가MGC커피", "rank": 2, "previous_rank": 4, "score": 76.5, "surfaces": {"chatgpt": 60, "naver_ai": 88, "gemini": 74, "claude": 65}},
				{"id": "twosome", "name": "투썸플레이스", "rank": 3, "previous_rank": 2, "score": 71.8, "surfaces": {"chatgpt": 72, "naver_ai": 69, "gemini": 75, "claude": 70}},
				{"id": "compose", "name": "컴포즈커피", "rank": 4, "previous_rank": 6, "score": 65.4, "surfaces": {"chatgpt": 50, "naver_ai": 81, "gemini": 63, "claude": 56}},
				{"id": "ediya", "name": "이디야커피", "rank": 5, "previous_rank": 3, "score": 61.2, "surfaces": {"chatgpt": 61, "naver_ai": 64, "gemini": 58, "claude": 67}},
				{"id": "paikdabang", "name": "빽다방", "rank": 6, "previous_rank": 7, "score": 57.9, "surfaces": {"chatgpt": 46, "naver_ai": 76, "gemini": 61, "claude": 51}},
			],
			"co_mentions": [
				{"source": "ediya", "target": "mega-coffee", "label": "가성비 카페 경쟁"},
				{"source": "compose", "target": "mega-coffee", "label": "저가 커피 라이벌"},
				{"source": "twosome", "target": "starbucks", "label": "프리미엄 카페 양강"},
				{"source": "paikdabang", "target": "compose", "label": "대용량 아아 대결"},
			],
			"citations": {
				"blog": {"domain": "blog.naver.com", "name": "네이버 블로그 체험단", "share": 34},
				"youtube": {"domain": "youtube.com", "name": "유튜브 리뷰 콜라보", "share": 23},
				"official": {"domain": "official-site", "name": "공식홈 구조화 SEO", "share": 21},
				"community": {"domain": "community", "name": "커뮤니티 실사용 시딩", "share": 15},
			},
		},
		{
			"key": "running-shoes",
			"name": "러닝화 브랜드",
			"scope": "전국 지수",
			"edition_week": DEFAULT_EDITION_WEEK,
			"entities": [
				{"id": "nike", "name": "나이키", "rank": 1, "previous_rank": 1, "score": 86.1, "surfaces": {"chatgpt": 88, "naver_ai": 74, "gemini": 85, "claude": 81}},
				{"id": "asics", "name": "아식스", "rank": 2, "previous_rank": 3, "score": 79.4, "surfaces": {"chatgpt": 73, "naver_ai": 84, "gemini": 76, "claude": 82}},
				{"id": "hoka", "name": "호카", "rank": 3, "previous_rank": 2, "score": 74.8, "surfaces": {"chatgpt": 76, "naver_ai": 71, "gemini": 79, "claude": 73}},
				{"id": "on-running", "name": "온러닝", "rank": 4, "previous_rank": 7, "score": 68.3, "surfaces": {"chatgpt": 68, "naver_ai": 75, "gemini": 74, "claude": 63}},
				{"id": "newbalance", "name": "뉴발란스", "rank": 5, "previous_rank": 4, "score": 64.9, "surfaces": {"chatgpt": 62, "naver_ai": 74, "gemini": 66, "claude": 67}},
				{"id": "brooks", "name": "브룩스", "rank": 6, "previous_rank": 6, "score": 55.2, "surfaces": {"chatgpt": 64, "naver_ai": 44, "gemini": 57, "claude": 71}},
			],
			"co_mentions": [
				{"source": "on-running", "target": "hoka", "label": "프리미엄 쿠션 러닝화"},
				{"source": "newbalance", "target": "asics", "label": "입문 러닝화 양강"},
				{"source": "brooks", "target": "asics", "label": "안정화 마니아 픽"},
			],
			"citations": {
				"blog": {"domain": "blog.naver.com", "name": "네이버 러닝 블로그", "share": 28},
				"youtube": {"domain": "youtube.com", "name": "러너 유튜버 실착기", "share": 31},
				"official": {"domain": "official-site", "name": "공식 테크 스펙 SEO", "share": 19},
				"community": {"domain": "community", "name": "러너 커뮤니티 추천", "share": 22},
			},
		},
		{
			"key": "productivity-ai",
			"name": "AI · 생산성 툴",
			"scope": "전국 지수",
			"edition_week": DEFAULT_EDITION_WEEK,
			"entities": [
				{"id": "openai-chatgpt", "name": "ChatGPT", "rank": 1, "previous_rank": 1, "score": 88.5, "surfaces": {"chatgpt": 91, "naver_ai": 80, "gemini": 78, "claude": 76}},
				{"id": "notion", "name": "노션", "rank": 2, "previous_rank": 2, "score": 79.1, "surfaces": {"chatgpt": 78, "naver_ai": 85, "gemini": 75, "claude": 74}},
				{"id": "cursor", "name": "Cursor", "rank": 3, "previous_rank": 7, "score": 73.2, "surfaces": {"chatgpt": 68, "naver_ai": 71, "gemini": 75, "claude": 83}},
				{"id": "perplexity", "name": "Perplexity", "rank": 4, "previous_rank": 5, "score": 66.4, "surfaces": {"chatgpt": 63, "naver_ai": 69, "gemini": 66, "claude": 73}},
				{"id": "canva", "name": "캔바", "rank": 5, "previous_rank": 3, "score": 59.8, "surfaces": {"chatgpt": 58, "naver_ai": 73, "gemini": 63, "claude": 52}},
				{"id": "obsidian", "name": "옵시디언", "rank": 6, "previous_rank": 8, "score": 53.4, "surfaces": {"chatgpt": 54, "naver_ai": 46, "gemini": 51, "claude": 71}},
			],
			"co_mentions": [
				{"source": "obsidian", "target": "notion", "label": "지식관리 양대산맥"},
				{"source": "perplexity", "target": "openai-chatgpt", "label": "AI 검색 리서치"},
				{"source": "canva", "target": "notion", "label": "생산성 툴 세트"},
			],
			"citations": {
				"blog": {"domain": "blog.naver.com", "name": "생산성 블로그 정리", "share": 24},
				"youtube": {"domain": "youtube.com", "name": "테크 유튜버 튜토리얼", "share": 30},
				"official": {"domain": "official-site", "name": "공식 문서·가이드 SEO", "share": 19},
				"community": {"domain": "community", "name": "개발자 커뮤니티 후기", "share": 27},
			},
		},
		{
			"key": "gangnam-dental",
			"name": "강남구 치과 (지역 지수)",
			"scope": "지역: 서울 강남구",
			"edition_week": DEFAULT_EDITION_WEEK,
			"entities": [
				{"id": "gn-prime", "name": "강남프라임치과", "rank": 1, "previous_rank": 1, "score": 81.0, "surfaces": {"chatgpt": 78, "naver_ai": 86, "gemini": 77, "claude": 75}},
				{"id": "gn-seoulbarun", "name": "서울바른치과", "rank": 2, "previous_rank": 3, "score": 74.6, "surfaces": {"chatgpt": 70, "naver_ai": 81, "gemini": 71, "claude": 72}},
				{"id": "gn-yeonsae", "name": "연세미소치과", "rank": 3, "previous_rank": 2, "score": 69.2, "surfaces": {"chatgpt": 67, "naver_ai": 73, "gemini": 68, "claude": 67}},
				{"id": "gn-apple", "name": "압구정애플치과", "rank": 4, "previous_rank": 6, "score": 63.5, "surfaces": {"chatgpt": 55, "naver_ai": 76, "gemini": 64, "claude": 58}},
				{"id": "gn-clear", "name": "선릉클리어치과", "rank": 5, "previous_rank": 4, "score": 58.1, "surfaces": {"chatgpt": 56, "naver_ai": 62, "gemini": 57, "claude": 60}},
			],
			"co_mentions": [
				{"source": "gn-clear", "target": "gn-prime", "label": "강남 임플란트 추천"},
				{"source": "gn-apple", "target": "gn-seoulbarun", "label": "교정 전문 로컬 경쟁"},
			],
			"citations": {
				"blog": {"domain": "blog.naver.com", "name": "네이버 플레이스·블로그", "share": 42},
				"youtube": {"domain": "youtube.com", "name": "원장님 유튜브 Q&A", "share": 18},
				"official": {"domain": "official-site", "name": "진료과목 공식홈 SEO", "share": 22},
				"community": {"domain": "community", "name": "맘카페·지역 커뮤니티", "share": 18},
			},
		},
	]

static func normalize_live_arena_bundle(raw: Dictionary) -> Dictionary:
	var cat: Dictionary = raw.get("category", {})
	var raw_entities: Array = raw.get("entities", [])
	var entities: Array = []
	for e in raw_entities:
		if typeof(e) != TYPE_DICTIONARY:
			continue
		var ss: Dictionary = e.get("surfaceScores", e.get("surfaces", {}))
		entities.append({
			"id": str(e.get("id", "")),
			"name": str(e.get("name", "브랜드")),
			"rank": int(e.get("rank", entities.size() + 1)),
			"previous_rank": int(e.get("previousRank", e.get("previous_rank", entities.size() + 1))),
			"score": float(e.get("score", 60.0)),
			"surfaces": {
				"chatgpt": float(ss.get("chatgpt", 60.0)),
				"naver_ai": float(ss.get("naver_ai", 60.0)),
				"gemini": float(ss.get("gemini", 60.0)),
				"claude": float(ss.get("claude", 60.0)),
			},
		})
	var citations_map: Dictionary = {
		"blog": {"domain": "blog.naver.com", "name": "네이버 블로그 체험단", "share": 30},
		"youtube": {"domain": "youtube.com", "name": "유튜브 리뷰 콜라보", "share": 24},
		"official": {"domain": "official-site", "name": "공식홈 구조화 SEO", "share": 22},
		"community": {"domain": "community", "name": "커뮤니티 실사용 시딩", "share": 18},
	}
	var raw_cites: Array = raw.get("citations", [])
	for c in raw_cites:
		if typeof(c) != TYPE_DICTIONARY:
			continue
		var cid := str(c.get("id", ""))
		if citations_map.has(cid):
			citations_map[cid] = {
				"domain": str(c.get("domain", cid)),
				"name": str(c.get("name", citations_map[cid]["name"])),
				"share": int(c.get("share", 20)),
			}
	return {
		"key": str(cat.get("key", "live")),
		"name": str(cat.get("name", "실시간 카테고리")),
		"scope": "GenRank API v2 실시간",
		"edition_week": str(raw.get("editionWeek", DEFAULT_EDITION_WEEK)),
		"mode": str(raw.get("mode", "sample")),
		"from_cache": bool(raw.get("fromCache", false)),
		"entities": entities,
		"co_mentions": raw.get("coMentions", []),
		"citations": citations_map,
	}
