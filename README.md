# 을지로 GEO 기획사 (GenRank.com 개발 공모전 2027)

> **출처: GenRank.com**

ChatGPT, 네이버 AI, Gemini, Claude의 실제 브랜드 추천 지수(**GenRank.com API v2**)를 기반으로, 4주 기한과 한정된 예산 안에 고객사 브랜드를 AI 추천 1위로 끌어올리는 **Godot 4.6 기반 픽셀 경영 타이쿤 게임**입니다.

## 주요 특징
- **을지로 광고기획사 데스크 아트**: 파랑·보라 그라데이션이나 대시보드형 카드 격자 대신, 벽면 코르크보드·압정 포스트잇·종이 순위 전표·마닐라 기획안 서류철·주홍 결재 도장·빨간 탁상 전화기·탁상 달력으로 구성했습니다.
- **GenRank 4대 데이터 축 반영**:
  1. AI 서비스별 노출 점수 및 가중치 (`ChatGPT 24% · 네이버 AI 21% · Gemini 19% · Claude 16%`)
  2. 업종·지역별 실측 인용 출처 비중 (`blog.naver.com`, `youtube.com`, 공식 홈페이지, 커뮤니티)
  3. 전주 대비 순위 변동 및 공언급 경쟁사 반격 이벤트
  4. 전국 카테고리 + 지역 지수(`강남구 치과`) 지원
- **체험형 4단계 신입 OJT 튜토리얼 & 카드형 고객사 의뢰서**: 별도 안내창으로 단계별 목표를 안내하며, 고객사 이름을 누르면 4대 AI 노출 스탯이 담긴 의뢰 카드가 열립니다.
- **PC(가로) / 모바일(세로) 반응형 전환**: Godot 4 `content_scale_size` 동적 전환으로 모바일 세로 화면에서도 1:1 비율로 읽고 누를 수 있습니다.
- **서버 전용 API 프록시 & 캐싱**: `GENRANK_API_KEY`는 서버(`.env`)에서만 읽으며 브라우저나 저장소에 노출되지 않습니다. 메모리+디스크 캐시와 `ETag(If-None-Match)`를 적용해 일일 호출 한도를 절약합니다.

## 프로젝트 구조
- `geo-tycoon/` — Godot 4.6 메인 게임 프로젝트 (`main.gd`, `tycoon_engine.gd`, `office_diorama.gd`, `audio_controller.gd`, `data_provider.gd`, `art/euljiro_desk.px.js`, 헤드리스 테스트 `tools/tests/run_tests.gd`)
- `server.mjs`, `lib/genrank-client.mjs`, `lib/sample-data.mjs` — GenRank API v2 서버 프록시·캐시 및 Godot Web 빌드 서빙 서버
- `public/` — 초기 비교용 프로토타입(AI 아레나)

## 실행 방법
1. 환경 변수 설정 (선택 — 미설정 시 내장 샘플 장부로 동작):
   ```bash
   cp .env.example .env
   # .env 파일에 GENRANK_API_KEY=grk_... 입력
   ```
2. Node 프록시 서버 실행:
   ```bash
   node server.mjs
   ```
3. Godot 프로젝트 실행 또는 웹 빌드:
   ```bash
   godot --path geo-tycoon
   # 헤드리스 테스트 (27개 테스트)
   bash geo-tycoon/tools/run_tests.sh
   # HTML5/WASM 웹 빌드 -> http://127.0.0.1:3000/tycoon/
   bash geo-tycoon/tools/export_web.sh
   ```

## 출처 및 사용한 도구
- **데이터 출처**: [GenRank.com](https://www.genrank.com) API v2
- **게임 엔진**: Godot Engine 4.6.2 (`gl_compatibility`)
- **한글 픽셀 폰트**: 둥근모꼴 (`DungGeunMo.ttf`)
- **개발·아트·오디오 도구**: Antigravity AI 코딩 에이전트(기획·GDScript/Node 코드 구현 보조), `pxl` DSL(픽셀 스프라이트 생성), Godot 내장 `AudioSynth` 기반 절차적 오디오 합성
