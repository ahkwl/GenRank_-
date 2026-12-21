# 우리 동네 AI 1등 가게 (가제)

> **내가 사는 동네에 가게를 열기 전, 실제 GenRank.com 지역 데이터로 4주 장사와 홍보를 미리 굴려보는 동네 사장님 게임**

우리 동네(서울 강남구·마포구·도봉구, 부산 해운대구, 제주 등 전국 75개+ 실측 지역)에 카페·미용실·꽃집·치과·헬스장을 열었거나 개업을 준비하는 사장님이 홍보비 쓰기 전날 밤 — ChatGPT·네이버 AI·Gemini·Claude가 **우리 동네 손님에게 실제로 추천하는 경쟁 가게와 인용 출처**를 보고, 4주 홍보비를 집행해 보며 동네 AI 1등 공략법을 찾는 웹 네이티브 SSR 경영 시뮬레이션입니다.

- **지금까지**: 개업 홍보비 1,200만원을 네이버 블로그 체험단·네이버 플레이스·유튜브 중 어디에 먼저 써야 할지 감으로 정했습니다.
- **이 서비스로 나아지는 점**: 내가 고른 동네의 실제 AI 추천 1~5등 가게와 인용 출처(`blog.naver.com`, `map.naver.com`, `diningcode.com`, `siksinhot.com` 등), 지역별 4대 AI 가중치(네이버 AI 44% 등)를 책상 위 도장·전표·빨간 전화기·탁상 달력으로 엮어, 3분 만에 우리 동네에 가장 잘 먹히는 홍보 조합을 확인합니다.

---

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
- **폰트 & 오디오**: 둥근모꼴(`DungGeunMo.ttf`) 번들 및 WebAudio 절차적 사무실·장부 폴리 사운드 적용.
- **AI 도구 활용 내역**: 코드 구조화, SSR 템플릿, 테스트 자동화에 AI 코딩 어시스턴트(Antigravity)를 활용했습니다.
