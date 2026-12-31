# 우리 동네 AI 1등 가게

내 동네에 가게를 열면 4주 안에 옆집을 이길 수 있을까요? 개업을 준비하는 사장님이 동네와 업종을 고르고, AI 답변이 어떤 출처를 참고했는지 살펴보는 픽셀 경영 게임입니다.

**시작하기** — Node.js 20 이상에서 `npm start`를 실행하고 http://127.0.0.1:3000 을 엽니다. 별도 패키지 설치가 필요 없습니다. API 키가 없으면 연습용 예시로 플레이합니다.

## 4주 플레이

1. 동네와 업종을 고르고 상호를 입력합니다. 신규 가게는 게임 점수 44점, 홍보비 1,200만원으로 출발합니다.
2. 매주 두 번 홍보하거나 협찬 전화를 겁니다. 상권별 주력 채널과 보조 채널을 함께 쓰면 한 판에 한 번 콤보를 받습니다. 플레이스 정비는 그 주의 경쟁 가게 추격과 신뢰 하락을 막습니다.
3. 단서가 있는 상권에서는 2·3주차 직원 제보를 듣고 해당 주에 맞는 채널로 홍보하면 추가 점수를 얻습니다.
4. 결산에서 체크리스트를 복사하거나 결과 카드를 저장합니다. 도전 링크에는 가게 이름과 기록, 측정 주차, 모드가 포함됩니다. 주차나 모드가 다르면 기록만 표시합니다. 링크 점수는 사용자가 수정할 수 있어 공식 기록으로 사용할 수 없습니다.

휴대폰에서는 **가게 변경**을 눌러 동네와 업종, 가게 이름을 바꿀 수 있습니다. 홍보 채널은 좌우 방향키로도 고를 수 있습니다. 집행 전에 예상 잔액과 점수를 확인하고 결산의 **영업 기록과 점수 변화**에서 이번 판의 선택을 돌아보세요.

## 실측과 게임 규칙

지역 질문 응답의 서비스 ID를 구분해 4주 언급 횟수와 시도 횟수를 보관합니다. 인용 장부는 도메인을 확인할 수 있는 링크를 중복 포함해 셉니다. 도메인 분류, 상권 유형, 게임 점수, 홍보비와 성장 연출은 게임의 자체 규칙입니다. 게임 결과로 실제 순위 상승이나 광고 효과를 예측할 수 없습니다.

- `lib/local-market.mjs`에서 채널별 인용 비율과 서비스 가중치를 이용해 상권 특성과 보너스를 계산합니다. 출처가 불명확한 도메인은 기타로 분류합니다.
- `public/euljiro/app.js`에서 점수 미리보기와 집행에 같은 계산을 적용합니다. 자세한 규칙은 각 지역 인용 장부에서 확인할 수 있습니다.
- `npm test`는 API 키와 캐시 없이 가상 응답으로 동작합니다. 로컬 캐시가 있는 경우 `CHECK_MARKETS=1 npm test`로 저장된 상권도 검증할 수 있습니다.

## 개별 URL 구조 (완전 SSR + SEO 색인)

모든 주요 페이지는 서버사이드 렌더링(SSR)으로 첫 HTML 응답에 실제 데이터·표·출처 링크·`<title>`·`<meta name="description">`·동적 PNG `og:image`를 담아 출력합니다.

| 경로 | 역할 |
| --- | --- |
| `/` | 내가 사는 동네 선택, 업종 선택, 내 가게 이름 지어 신규 개업, 통합 검색, 30초 초보 사장님 안내, 즉시 플레이 책상 |
| `/r/:regionSlug` | 특정 동네(예: `/r/seoul-gangnam`, `/r/seoul-dobong`, `/r/busan-haeundae`) 실측 상권 허브 |
| `/r/:regionSlug/:leafKey` | 특정 동네 × 업종 개별 페이지 (예: `/r/seoul-dobong/places-cafes` — 도봉구 동네 카페 실존 경쟁 가게·인용 출처·4주 게임) |
| `/c/:categoryKey` | 전국 브랜드 업종 공략 페이지 |
| `/b/:entitySlug` | 개별 가게·브랜드 상세 분석 페이지 (4대 AI 노출 점수, 공언급 경쟁사, 2.12.0 `entity.site` 크롤러 진단) |
| `/q/:questionSlug` | 개별 질문 분석 페이지 (AI 서비스별 실제 답변 발췌·추천 가게·인용 도메인) |
| `/robots.txt`, `/sitemap.xml`, `/og.png` | 검색엔진 색인 허용, 동네·업종·브랜드 동적 사이트맵, 동적 600×315 PNG 공유 카드 |

---

## 사용한 GenRank.com API v2 경로

모든 GenRank API 호출은 Node.js 서버(`lib/genrank-client.mjs`)에서만 실행되며 API 키는 클라이언트나 저장소에 절대 노출되지 않습니다.

- `GET /api/v2/runs?language=ko` — 최신 완료 측정 주차 확인 및 새 주차 발행 시 캐시 자동 갱신
- `GET /api/v2/regions?language=ko` — 전국 75개+ 지역 및 지역별 실측 자영업 업종(`places-cafes`, `services-beauty-hair`, `services-health-dental`, `services-events-florists`, `services-fitness-gyms` 등) 조회
- `GET /api/v2/questions/{leaf}--{region}/results?language=ko` — 동네별 실존 경쟁 가게, 4주간 모델별 노출(`cells_4w`), 지역 모델 가중치, 실제 인용 도메인 조회
- `GET /api/v2/categories?language=ko` — 전국 업종 목록 및 검색
- `GET /api/v2/categories/{key}/rankings?language=ko` — 전국 업종 주간 순위
- `GET /api/v2/categories/{key}/matrix?language=ko` — 브랜드 × 4대 AI 노출률 및 모델 가중치
- `GET /api/v2/categories/{key}/graph?language=ko` — 공언급(co-mention) 경쟁사 그래프
- `GET /api/v2/categories/{key}/citations?language=ko` — 업종별 인용 도메인 비중
- `GET /api/v2/categories/{key}/questions?language=ko` — 업종 대표 질문 목록
- `GET /api/v2/entities/search?language=ko` — 실시간 가게·브랜드 검색
- `GET /api/v2/entities/{id}/overview?language=ko` — 개별 가게·브랜드 상세 (2.12.0 `entity.site` robots.txt/llms.txt 진단 및 `301` 병합 자동 추적)
- `GET /api/v2/questions/{slug}/results?language=ko` — 개별 질문 AI 답변·추천·출처 조회

### 캐싱 및 장애 대응
- 메모리 + 디스크(`.cache/genrank-cache.json`) 캐시와 `ETag` / `If-None-Match` (`304`)로 API 한도를 절약하며, 30분마다 `/runs`를 점검해 새 주차가 나오면 캐시를 자동 갱신합니다.
- `429`(한도 초과), `5xx`, 타임아웃 시 캐시 폴백 및 화면 오류 안내를 제공합니다.

---

## 실행 방법

Node.js 20+ 환경에서 별도 패키지 설치 없이 실행됩니다.

```bash
# 1. 환경변수 파일 생성 후 발급받은 GenRank API 키 입력
cp .env.example .env
# .env 파일에 GENRANK_API_KEY=grk_... 입력

# 2. 서버 실행
node server.mjs

# 3. 브라우저에서 열기
# http://127.0.0.1:3000
```

> **주의**: `.env` 파일은 `.gitignore`에 포함되어 저장소에 커밋되지 않습니다.

---

## 디자인·제작 도구 및 출처

- **데이터 출처**: 모든 지역 상권·순위·AI 추천·인용 출처 데이터의 원본은 [GenRank.com](https://www.genrank.com/ko-kr/r)이며, 모든 화면에 측정 주와 GenRank.com 원본 링크를 연결했습니다.
- **픽셀 아트 스프라이트**: `pxl` DSL(`geo-tycoon/art/euljiro_desk.px.js`)로 코르크보드, 결재 도장, 인주, 빨간 전화기, 탁상 달력, 캐릭터 초상화를 직접 제작했습니다.
- **글꼴** — 메뉴와 본문은 나눔스퀘어 네오 Regular·Bold(NAVER, [SIL OFL 1.1](public/euljiro/fonts/OFL.txt)), 가게 간판은 둥근모꼴(`DungGeunMo.ttf`)을 사용합니다.
- **화면과 소리** — 프로그래머 타이쿤의 색상 체계를 참고했습니다. 픽셀 거리는 Canvas로 그리고 사무실 효과음은 Web Audio로 합성합니다.
- **AI 도구 활용 내역**: Antigravity와 Codex를 코드 구조화, 픽셀 상점, 게임 규칙, SSR 화면, 자동 테스트, 브라우저 검증에 활용했습니다.
