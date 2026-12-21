/**
 * 우리 동네 AI 1등 가게 (가제) — 완전 서버사이드 렌더링(SSR) HTML 템플릿
 * - 내가 사는 동네(/r/:region/:leaf)에서 실제 GenRank.com 지역 지수 데이터로 가게를 경영해 보는 웹 네이티브 게임
 * - 전국 브랜드·업종(/c/:key, /b/:id, /q/:slug) 개별 SSR 페이지도 함께 지원
 * - 파랑/보라 그라데이션·유리상자·이모지·AI 상투어 ZERO
 */

const SITE_NAME = '우리 동네 AI 1등 가게';

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function safeJsonForScript(obj) {
  return JSON.stringify(obj).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e').replaceAll('&', '\\u0026');
}

function layoutHtml({
  origin,
  pathUrl,
  title,
  description,
  ogQuery = '',
  editionWeek,
  mode,
  bodyHtml,
  bootData = null,
}) {
  const canonical = `${origin}${pathUrl}`;
  const ogImg = `${origin}/og.png${ogQuery ? `?${ogQuery}` : ''}`;
  const modeLabel = mode === 'live' ? 'GenRank API v2 실시간 연동' : '샘플 장부 (.env 키 설정 시 실시간)';
  const weekText = String(editionWeek || '최신').endsWith('주차') ? editionWeek : `${editionWeek} 주차`;

  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="${esc(canonical)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="${esc(SITE_NAME)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonical)}" />
  <meta property="og:image" content="${esc(ogImg)}" />
  <meta property="og:image:width" content="600" />
  <meta property="og:image:height" content="315" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${esc(ogImg)}" />
  <link rel="stylesheet" href="/euljiro/styles.css" />
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a class="brand-mark" href="/">
        <img src="/sprites/stamp_wood.png" alt="가게 개업 도장" class="px-icon" width="24" height="22" />
        <span>${esc(SITE_NAME)}</span>
      </a>
      <nav class="top-nav" aria-label="주요 메뉴">
        <a href="/">내 동네 개업</a>
        <a href="/r/seoul-gangnam/places-cafes">강남 카페</a>
        <a href="/r/busan-haeundae/places-cafes">해운대 카페</a>
        <a href="${mode === 'live' ? '/c/products-electronics' : '/c/cafe-franchise'}">전국 브랜드</a>
        <a href="https://www.genrank.com/ko-kr/r" target="_blank" rel="noopener noreferrer">GenRank 지역지수 ↗</a>
      </nav>
      <div class="header-meta">
        <span class="week-stamp">${esc(weekText)}</span>
        <span class="mode-stamp ${mode === 'live' ? 'is-live' : ''}">${esc(modeLabel)}</span>
      </div>
    </div>
  </header>

  <main class="page-wrap">
    ${bodyHtml}
  </main>

  <footer class="site-footer">
    <div class="footer-inner">
      <span><strong>출처: <a href="https://www.genrank.com/ko-kr/r" target="_blank" rel="noopener noreferrer">GenRank.com</a></strong></span>
      <span class="sep">|</span>
      <span>기준 측정 주: ${esc(editionWeek)}</span>
      <span class="sep">|</span>
      <span>동네 실존 경쟁 가게·AI 가중치·인용 출처는 GenRank.com API 실측값, 내 가게 1~4주차 성장은 가상 경영 시뮬레이션입니다.</span>
    </div>
  </footer>

  ${bootData ? `<script>window.__EULJIRO_BOOT__ = ${safeJsonForScript(bootData)};</script>` : ''}
  <script type="module" src="/euljiro/app.js"></script>
</body>
</html>`;
}

function renderLocalSetupLedger({ regionsRes, deck, myShopName }) {
  const week = deck.editionWeek;
  const regions = regionsRes?.regions || [];
  const curRegion = deck.region;
  const curLeaf = deck.leaf;
  const leaves = deck.availableLeaves || curRegion?.leaves || [];
  const realShops = (deck.entities || []).filter((e) => !e.isNewShop);
  const myShop = (deck.entities || []).find((e) => e.isNewShop);

  return `
    <section class="ledger-paper">
      <div class="section-head">
        <h2>1. 내가 가게를 차릴 동네 고르기 (${regions.length}개 실측 지역)</h2>
        <a class="ext-link" href="${esc(curRegion?.genrankUrl || 'https://www.genrank.com/ko-kr/r')}" target="_blank" rel="noopener noreferrer">GenRank 지역 지수 원본 ↗</a>
      </div>
      <div class="nameplate-list">
        ${regions.slice(0, 18).map((r) => `
          <a class="nameplate ${r.slug === curRegion?.slug ? 'is-selected' : ''}" href="/r/${encodeURIComponent(r.slug)}/${encodeURIComponent(curLeaf?.key || 'places-cafes')}">
            ${esc(r.name)}
          </a>
        `).join('')}
      </div>

      <div class="section-head" style="margin-top: 16px;">
        <h2>2. [${esc(curRegion?.name || '우리 동네')}]에서 차려볼 가게 업종</h2>
        <span class="week-inline">측정 주: ${esc(week)} · <a class="ext-link" href="${esc(curLeaf?.genrankUrl || 'https://www.genrank.com/ko-kr/r')}" target="_blank" rel="noopener noreferrer">"${esc(curLeaf?.questionText || '')}" 원본 ↗</a></span>
      </div>
      <div class="nameplate-list">
        ${leaves.slice(0, 14).map((l) => `
          <a class="nameplate ${l.key === curLeaf?.key ? 'is-selected' : ''}" href="/r/${encodeURIComponent(curRegion?.slug || 'seoul-gangnam')}/${encodeURIComponent(l.key)}">
            ${esc(l.name)}
          </a>
        `).join('')}
      </div>

      <div class="section-head" style="margin-top: 16px;">
        <h2>3. 내 가게 이름 짓기 — 또는 [${esc(curRegion?.name || '')}] 실존 가게 직접 경영</h2>
        <span class="week-inline">실존 가게 이름을 누르면 상세 카드가 열립니다</span>
      </div>

      <form id="my-shop-form" class="shop-name-bar">
        <label for="my-shop-input" class="shop-name-label">내 신규 가게 상호명</label>
        <input id="my-shop-input" name="shop" type="text" maxlength="24" value="${esc(myShopName || myShop?.name || '')}" placeholder="예: 골목 로스터스, 우리동네 단골미용실" />
        <button type="submit" class="btn-paper btn-red">이 이름으로 신규 개업</button>
      </form>

      <div id="lobby-brand-list" class="nameplate-list" style="margin-top: 10px;">
        ${myShop ? `
          <button type="button" class="nameplate brand-trigger is-selected" data-entity-id="__my_shop__">
            ${esc(myShop.name)} (내 신규 가게)
          </button>
        ` : ''}
        ${realShops.slice(0, 7).map((e) => `
          <button type="button" class="nameplate brand-trigger" data-entity-id="${esc(e.id)}">
            ${esc(e.name)}
          </button>
        `).join('')}
      </div>
    </section>
  `;
}

/**
 * 1) 메인 홈 (/) — 동네 가게 창업 테마 첫 화면 + 동네/업종/브랜드 통합 검색 + 즉시 플레이 가능한 장사 책상
 */
export function renderHomePage({ origin, regionsRes, categoriesRes, defaultDeck, initialClientId, myShopName = '' }) {
  const week = defaultDeck.editionWeek || regionsRes?.editionWeek || '2026-12-20';
  const cats = categoriesRes?.categories || [];

  const bodyHtml = `
    <section class="masthead-paper">
      <div class="masthead-top">
        <div class="masthead-copy">
          <h1>내가 사는 동네에 가게를 열기 전, 실제 GenRank.com 지역 데이터로 4주 장사를 굴려보는 사장님 게임</h1>
          <p class="one-liner">
            우리 동네에 카페·미용실·꽃집·치과를 열었거나 개업을 준비하는 사장님이 홍보비 쓰기 전날 밤 —
            ChatGPT와 네이버 AI가 <strong>우리 동네 손님에게 실제로 추천하는 경쟁 가게와 출처</strong>를 보며 4주 홍보비를 결재해 봅니다.
          </p>
        </div>
        <div class="masthead-actions">
          <button type="button" id="btn-launch-ojt" class="btn-paper btn-red">
            <img src="/sprites/portrait_director.png" alt="옆집 장사 선배" class="px-icon" width="28" height="20" />
            <span>30초 초보 사장님 안내</span>
          </button>
        </div>
      </div>

      <div class="before-after-strip">
        <div class="ba-col">
          <strong>지금까지</strong>
          <span>개업 홍보비 1,200만원을 블로그 체험단·네이버 플레이스·유튜브 중 어디에 먼저 써야 할지 감으로 정했습니다.</span>
        </div>
        <div class="ba-col">
          <strong>이 서비스로 나아지는 점</strong>
          <span>우리 동네 AI 추천 1~5등 실존 가게와 실제 인용 출처 비중으로 4주 홍보를 미리 돌려보며, 동네 1등 공략법을 3분 만에 확인합니다.</span>
        </div>
      </div>

      <!-- 동네 · 가게 · 전국 브랜드 통합 검색 -->
      <form id="global-search-form" class="search-ledger" action="/" method="get">
        <label for="global-search-input" class="search-label">우리 동네 이름이나 궁금한 가게·브랜드를 바로 검색해 보세요</label>
        <div class="search-row">
          <input id="global-search-input" name="q" type="search" placeholder="예: 강남, 마포, 도봉, 해운대, 제주, 스타벅스..." autocomplete="off" />
          <button type="submit" class="btn-paper btn-ink">장부 검색</button>
        </div>
        <div id="search-feedback" class="search-feedback hidden" role="status" aria-live="polite"></div>
        <div id="search-results" class="search-results hidden"></div>
      </form>
    </section>

    ${renderLocalSetupLedger({ regionsRes, deck: defaultDeck, myShopName })}

    ${renderTycoonDeskSection(defaultDeck, initialClientId)}

    ${renderLocalEvidenceBlock(defaultDeck)}

    ${cats.length ? `
      <section class="ledger-paper">
        <div class="section-head">
          <h2>전국 브랜드 순위 도전 장부 (전국 지수)</h2>
          <a class="ext-link" href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer">GenRank.com 전국 지수 ↗</a>
        </div>
        <div class="nameplate-list">
          ${cats.slice(0, 10).map((c) => `
            <a class="nameplate" href="/c/${encodeURIComponent(c.key)}">${esc(c.name)}</a>
          `).join('')}
        </div>
      </section>
    ` : ''}
  `;

  return layoutHtml({
    origin,
    pathUrl: '/',
    title: `${SITE_NAME} — 내가 사는 동네에서 실제 GenRank.com 데이터로 가게 경영해 보기`,
    description: '내가 사는 동네(강남·마포·도봉·해운대·제주 등 75개 지역)의 실제 GenRank.com AI 추천 가게와 인용 출처로 4주 개업 홍보를 시뮬레이션하는 동네 사장님 게임입니다.',
    ogQuery: 'accent=red',
    editionWeek: week,
    mode: defaultDeck.mode,
    bodyHtml,
    bootData: {
      pageType: 'home',
      deck: defaultDeck,
      initialClientId,
      autoTutorial: true,
    },
  });
}

/**
 * 2) 개별 동네 × 가게 업종 페이지 (/r/:regionSlug, /r/:regionSlug/:leafKey)
 */
export function renderRegionShopPage({ origin, regionsRes, deck, initialClientId, myShopName = '' }) {
  const reg = deck.region;
  const leaf = deck.leaf;
  const week = deck.editionWeek;
  const realLeader = (deck.entities || []).find((e) => !e.isNewShop);
  const topCite = (deck.citations || []).slice().sort((a, b) => (b.share || 0) - (a.share || 0))[0];

  const bodyHtml = `
    <nav class="breadcrumb" aria-label="현재 위치">
      <a href="/">내 동네 개업</a> /
      <a href="/r/${encodeURIComponent(reg.slug)}">${esc(reg.name)}</a> /
      <span>${esc(leaf.name)}</span>
    </nav>

    <section class="masthead-paper">
      <div class="masthead-top">
        <div class="masthead-copy">
          <h1>[${esc(reg.name)} ${esc(leaf.name)}] 우리 동네 AI 추천 1등 가게 도전</h1>
          <p class="one-liner">
            ${esc(week)} 주차 실측 질문 <strong>"${esc(leaf.questionText)}"</strong> 기준
            현재 동네 1위는 <strong>${esc(realLeader?.name || '-')}</strong>이며,
            AI가 가장 자주 참고한 출처는 <strong>${esc(topCite?.name || '네이버 블로그')} (${esc(topCite?.share || 34)}%)</strong>입니다.
          </p>
        </div>
        <div class="masthead-actions">
          <a class="btn-paper btn-manila" href="${esc(leaf.genrankUrl)}" target="_blank" rel="noopener noreferrer">GenRank 질문 원본 ↗</a>
          <a class="btn-paper btn-sheet" href="/q/${encodeURIComponent(leaf.questionSlug)}">AI 답변 전문 보기</a>
        </div>
      </div>
    </section>

    ${renderLocalSetupLedger({ regionsRes, deck, myShopName })}

    ${renderTycoonDeskSection(deck, initialClientId)}

    ${renderLocalEvidenceBlock(deck)}
  `;

  return layoutHtml({
    origin,
    pathUrl: `/r/${encodeURIComponent(reg.slug)}/${encodeURIComponent(leaf.key)}`,
    title: `${reg.name} ${leaf.name} AI 추천 1등 가게 도전 — ${SITE_NAME}`,
    description: `${week} 주차 "${leaf.questionText}" GenRank.com 실측 순위(1위 ${realLeader?.name || ''})와 인용 출처로 ${reg.name}에서 ${leaf.name} 4주 개업 홍보를 미리 돌려보세요.`,
    ogQuery: 'accent=green',
    editionWeek: week,
    mode: deck.mode,
    bodyHtml,
    bootData: {
      pageType: 'region',
      deck,
      initialClientId,
      autoTutorial: false,
    },
  });
}

function renderLocalEvidenceBlock(deck) {
  const week = deck.editionWeek;
  const leaf = deck.leaf;
  const domains = deck.topDomains || [];
  const responses = deck.responses || [];

  return `
    ${domains.length ? `
      <section class="ledger-paper">
        <div class="section-head">
          <h2>[${esc(deck.category.name)}] AI가 실제로 끌어다 쓴 동네 출처 (${esc(week)} 주차)</h2>
          <a class="ext-link" href="${esc(leaf?.genrankUrl || deck.category.genrankUrl)}" target="_blank" rel="noopener noreferrer">GenRank 원본 ↗</a>
        </div>
        <table class="ledger-table">
          <thead>
            <tr><th>인용 도메인</th><th>비중</th><th>연계 홍보 기획안</th></tr>
          </thead>
          <tbody>
            ${domains.slice(0, 6).map((d) => `
              <tr>
                <td><strong>${esc(d.domain)}</strong></td>
                <td>${esc(d.share)}%</td>
                <td>${esc(d.bucket === 'blog' ? '1.블로그 체험단' : d.bucket === 'official' ? '2.플레이스·지도' : d.bucket === 'youtube' ? '3.유튜브·리뷰앱' : '4.동네입소문')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </section>
    ` : ''}

    ${responses.length ? `
      <section class="ledger-paper">
        <div class="section-head">
          <h2>"${esc(leaf?.questionText || '')}" — AI 서비스별 실제 추천 가게 (${esc(week)} 주차)</h2>
          <a class="ext-link" href="${esc(leaf?.genrankUrl || deck.category.genrankUrl)}" target="_blank" rel="noopener noreferrer">GenRank 전문 ↗</a>
        </div>
        <div class="response-list">
          ${responses.slice(0, 4).map((r) => `
            <article class="response-sheet">
              <div class="resp-head">
                <strong>${esc(r.model_name || r.model_id)}</strong>
                <span class="week-inline">측정 주: ${esc(week)}</span>
              </div>
              <p class="resp-brands">
                <strong>추천 가게:</strong>
                ${(r.entities || []).map((ent) => {
                  const name = typeof ent === 'string' ? ent : ent.name;
                  const slug = typeof ent === 'string' ? null : (ent.slug || ent.id);
                  return slug ? `<a href="/b/${encodeURIComponent(slug)}">${esc(name)}</a>` : esc(name);
                }).join(', ') || '언급 없음'}
              </p>
              ${(r.citations || []).length ? `
                <p class="resp-cites">
                  <strong>인용 출처:</strong>
                  ${r.citations.map((c) => `<code>${esc(c.domain || c.url)}</code>`).join(' · ')}
                </p>
              ` : ''}
            </article>
          `).join('')}
        </div>
      </section>
    ` : ''}
  `;
}

/**
 * 3) 개별 전국 카테고리 페이지 (/c/:key)
 */
export function renderCategoryPage({ origin, deck, initialClientId }) {
  const cat = deck.category;
  const week = deck.editionWeek;
  const leader = deck.entities[0];
  const topCite = deck.citations[0];

  const bodyHtml = `
    <nav class="breadcrumb" aria-label="현재 위치">
      <a href="/">내 동네 개업</a> / <span>전국 업종: ${esc(cat.name)}</span>
    </nav>

    <section class="masthead-paper">
      <div class="masthead-top">
        <div class="masthead-copy">
          <h1>[${esc(cat.name)}] 전국 AI 추천 1위 공략 장부</h1>
          <p class="one-liner">
            ${esc(week)} 기준 1위는 <strong>${esc(leader?.name || '-')}</strong>이며,
            이 업종에서 AI가 가장 자주 끌어다 쓴 출처는 <strong>${esc(topCite?.name || '블로그')} (${esc(topCite?.share || 30)}%)</strong>입니다.
          </p>
        </div>
        <div class="masthead-actions">
          <a class="btn-paper btn-manila" href="${esc(cat.genrankUrl)}" target="_blank" rel="noopener noreferrer">GenRank.com 원본 ↗</a>
        </div>
      </div>

      <div class="section-head" style="margin-top: 12px;">
        <h2>도전할 브랜드를 골라 상세 카드를 열거나 바로 4주 경영을 시작하세요</h2>
        <span class="week-inline">기준 주: ${esc(week)}</span>
      </div>
      <div id="lobby-brand-list" class="nameplate-list">
        ${deck.entities.slice(1, 10).map((e) => `
          <button type="button" class="nameplate brand-trigger ${e.id === initialClientId ? 'is-selected' : ''}" data-entity-id="${esc(e.id)}">
            ${esc(e.name)}
          </button>
        `).join('')}
      </div>
    </section>

    ${renderTycoonDeskSection(deck, initialClientId)}

    <section class="ledger-paper">
      <div class="section-head">
        <h2>실측 인용 출처 도메인 (${esc(week)} 주차)</h2>
        <a class="ext-link" href="${esc(cat.genrankUrl)}" target="_blank" rel="noopener noreferrer">GenRank 출처 원본 ↗</a>
      </div>
      <table class="ledger-table">
        <thead>
          <tr><th>도메인 / 채널</th><th>비중</th><th>연계 공략 기획안</th></tr>
        </thead>
        <tbody>
          ${(deck.topDomains || []).slice(0, 6).map((d) => `
            <tr>
              <td><strong>${esc(d.domain)}</strong></td>
              <td>${esc(d.share)}%</td>
              <td>${esc(d.bucket === 'blog' ? '1.블로그' : d.bucket === 'official' ? '2.플레이스·공식홈' : d.bucket === 'youtube' ? '3.유튜브·리뷰앱' : '4.동네입소문')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </section>

    ${renderQuestionsBlock(deck.questions, week)}
  `;

  return layoutHtml({
    origin,
    pathUrl: `/c/${encodeURIComponent(cat.key)}`,
    title: `${cat.name} AI 추천 순위 공략 — ${SITE_NAME}`,
    description: `${week} 주차 ${cat.name} 업종 GenRank.com 실제 AI 추천 순위(1위 ${leader?.name || ''})와 출처 인용 비중으로 4주 홍보를 시뮬레이션하세요.`,
    ogQuery: 'accent=green',
    editionWeek: week,
    mode: deck.mode,
    bodyHtml,
    bootData: {
      pageType: 'category',
      deck,
      initialClientId,
      autoTutorial: false,
    },
  });
}

/**
 * 4) 개별 브랜드/가게 페이지 (/b/:id)
 */
export function renderBrandPage({ origin, overview, deck }) {
  const ent = overview.entity;
  const cat = overview.primaryCategory;
  const week = overview.editionWeek;
  const ss = overview.surfaceScores || {};
  const site = ent.site;

  const siteBoxHtml = site
    ? `
      <div class="site-audit-box">
        <strong>공식 사이트 AI 크롤러 실측 (GenRank API 2.12.0)</strong>
        <p>
          호스트: <code>${esc(site.host || ent.website || '-')}</code> ·
          최근 4주 자체 사이트 인용 답변: <strong>${esc(site.cited_answers ?? 0)}건</strong>
          ${site.reading ? ` · robots.txt: ${site.reading.robots_found ? '있음' : '없음'} · llms.txt: ${site.reading.llms_txt ? '있음' : '없음'}` : ''}
        </p>
      </div>
    `
    : '';

  const bodyHtml = `
    <nav class="breadcrumb" aria-label="현재 위치">
      <a href="/">내 동네 개업</a> /
      ${cat ? `<a href="/c/${encodeURIComponent(cat.key)}">${esc(cat.name)}</a> / ` : ''}
      <span>${esc(ent.name)}</span>
    </nav>

    <section class="masthead-paper">
      <div class="masthead-top">
        <div class="masthead-copy">
          <h1>[${esc(ent.name)}] 가게·브랜드 상세 분석 및 AI 1위 도전</h1>
          <p class="one-liner">
            ${cat ? `<strong>${esc(cat.name)}</strong> 업종 현재 <strong>${esc(cat.rank)}위</strong> (${esc(week)} 주차 실측).` : `${esc(week)} 주차 실측 데이터.`}
            4대 AI별 노출 격차와 경쟁 상대를 확인하고 아래 장사 책상에서 4주 홍보를 바로 돌려보세요.
          </p>
        </div>
        <div class="masthead-actions">
          <a class="btn-paper btn-manila" href="${esc(ent.genrankUrl)}" target="_blank" rel="noopener noreferrer">GenRank 원본 페이지 ↗</a>
          ${cat ? `<a class="btn-paper btn-sheet" href="${esc(cat.genrankUrl)}" target="_blank" rel="noopener noreferrer">업종 순위 원본 ↗</a>` : ''}
        </div>
      </div>

      <div class="brand-stats-row">
        <div class="stat-ledger">
          <h3>4대 AI별 실측 노출 점수 (${esc(week)} 주차)</h3>
          <ul class="meter-list">
            ${['chatgpt', 'naver_ai', 'gemini', 'claude'].map((sid, idx) => {
              const names = ['ChatGPT', '네이버 AI', 'Gemini', 'Claude'];
              const cssCls = ['m-gpt', 'm-nvr', 'm-gem', 'm-cld'][idx];
              const mDef = (deck?.models || []).find((m) => m.id === sid);
              const rawW = mDef?.weight ?? [0.25, 0.31, 0.25, 0.19][idx];
              const pctW = Math.round((rawW > 1 ? rawW / 100 : rawW) * 100);
              const val = ss[sid] ?? 50;
              return `<li><span>${names[idx]} (${pctW}%)</span><div class="meter-track"><div class="meter-fill ${cssCls}" style="width:${esc(val)}%"></div></div><strong>${esc(val)}점</strong></li>`;
            }).join('')}
          </ul>
        </div>
        <div class="stat-ledger">
          <h3>함께 거론되는 경쟁사 & 인용 출처</h3>
          <p class="ledger-note">
            <strong>공언급 경쟁사:</strong>
            ${(overview.coMentions || []).length
              ? overview.coMentions.slice(0, 5).map((cm) => `<a href="/b/${encodeURIComponent(cm.slug || cm.id)}">${esc(cm.name)}</a>`).join(', ')
              : '수집된 공언급 경쟁사 없음'}
          </p>
          <p class="ledger-note">
            <strong>주요 인용 도메인:</strong>
            ${(overview.sources || []).slice(0, 5).map((s) => `<code>${esc(s.domain)}</code>`).join(' · ') || '업종 출처 참고'}
          </p>
          ${siteBoxHtml}
        </div>
      </div>
    </section>

    ${deck ? renderTycoonDeskSection(deck, ent.id) : ''}
    ${renderQuestionsBlock(overview.questions, week)}
  `;

  return layoutHtml({
    origin,
    pathUrl: `/b/${encodeURIComponent(ent.slug || ent.id)}`,
    title: `${ent.name} AI 추천 1위 도전 — ${SITE_NAME}`,
    description: `${ent.name}의 ${week} 주차 GenRank.com 실제 ChatGPT(${ss.chatgpt ?? 50})·네이버 AI(${ss.naver_ai ?? 50})·Gemini(${ss.gemini ?? 50})·Claude(${ss.claude ?? 50}) 노출 데이터로 4주 홍보를 시뮬레이션하세요.`,
    ogQuery: `accent=red&bars=${ss.chatgpt ?? 50},${ss.naver_ai ?? 50},${ss.gemini ?? 50},${ss.claude ?? 50}`,
    editionWeek: week,
    mode: overview.mode,
    bodyHtml,
    bootData: deck
      ? {
          pageType: 'brand',
          deck,
          initialClientId: ent.id,
          autoTutorial: false,
        }
      : null,
  });
}

/**
 * 5) 개별 질문 페이지 (/q/:slug)
 */
export function renderQuestionPage({ origin, qData }) {
  const q = qData.question;
  const week = qData.editionWeek;

  const bodyHtml = `
    <nav class="breadcrumb" aria-label="현재 위치">
      <a href="/">내 동네 개업</a> /
      ${q.categoryKey ? `<a href="/c/${encodeURIComponent(q.categoryKey)}">${esc(q.categoryName)}</a> / ` : ''}
      <span>질문 분석</span>
    </nav>

    <section class="masthead-paper">
      <div class="masthead-top">
        <div class="masthead-copy">
          <h1>"${esc(q.text)}"</h1>
          <p class="one-liner">
            ${esc(week)} 주차에 주요 AI 서비스가 손님에게 실제로 추천한 가게·브랜드와 인용 출처입니다.
          </p>
        </div>
        <div class="masthead-actions">
          <a class="btn-paper btn-manila" href="${esc(q.genrankUrl)}" target="_blank" rel="noopener noreferrer">GenRank 질문 원본 ↗</a>
          ${q.slug.includes('--')
            ? `<a class="btn-paper btn-red" href="/r/${encodeURIComponent(q.slug.split('--')[1])}/${encodeURIComponent(q.slug.split('--')[0])}">이 동네 가게 경영하기</a>`
            : (q.categoryKey ? `<a class="btn-paper btn-red" href="/c/${encodeURIComponent(q.categoryKey)}">이 업종 1위 도전하기</a>` : '')}
        </div>
      </div>
    </section>

    <section class="ledger-paper">
      <div class="section-head">
        <h2>AI 서비스별 실제 답변 및 추천 가게 (${esc(week)} 주차)</h2>
        <a class="ext-link" href="${esc(q.genrankUrl)}" target="_blank" rel="noopener noreferrer">전문 보기 (GenRank.com) ↗</a>
      </div>
      <div class="response-list">
        ${(qData.responses || []).map((r) => `
          <article class="response-sheet">
            <div class="resp-head">
              <strong>${esc(r.model_name || r.model_id)}</strong>
              <span class="week-inline">측정 주: ${esc(week)}</span>
            </div>
            <p class="resp-brands">
              <strong>추천 가게·브랜드:</strong>
              ${(r.entities || []).map((ent) => {
                const name = typeof ent === 'string' ? ent : ent.name;
                const slug = typeof ent === 'string' ? null : (ent.slug || ent.id);
                return slug ? `<a href="/b/${encodeURIComponent(slug)}">${esc(name)}</a>` : esc(name);
              }).join(', ') || '언급 없음'}
            </p>
            <p class="resp-excerpt">${esc(r.excerpt || '')}</p>
            ${(r.citations || []).length ? `
              <p class="resp-cites">
                <strong>인용 출처:</strong>
                ${r.citations.map((c) => `<code>${esc(c.domain || c.url)}</code>`).join(' · ')}
              </p>
            ` : ''}
          </article>
        `).join('')}
      </div>
    </section>
  `;

  return layoutHtml({
    origin,
    pathUrl: `/q/${encodeURIComponent(q.slug)}`,
    title: `"${q.text}" AI 추천 결과 — ${SITE_NAME}`,
    description: `${week} 주차 "${q.text}" 질문에 대한 ChatGPT·네이버 AI·Gemini·Claude의 실제 추천 가게와 인용 출처를 확인하세요.`,
    ogQuery: 'accent=green',
    editionWeek: week,
    mode: qData.mode,
    bodyHtml,
    bootData: null,
  });
}

function renderTycoonDeskSection(deck, initialClientId) {
  const client =
    deck.entities.find((e) => e.id === initialClientId) ||
    deck.entities.find((e) => e.isNewShop) ||
    deck.entities[Math.min(3, deck.entities.length - 1)] ||
    deck.entities[0];
  const week = deck.editionWeek;
  const isReg = Boolean(deck.isRegional);
  const tab2Label = isReg ? '2.플레이스' : '2.공식홈';
  const tab3Label = isReg ? '3.유튜브·앱' : '3.유튜브';
  const tab4Label = isReg ? '4.동네입소문' : '4.커뮤니티';

  return `
    <section id="tycoon-desk" class="desk-shell" aria-label="동네 사장님 4주 장사 책상">
      <div class="desk-hud">
        <div class="desk-hud-left">
          <strong id="hud-client-label">[${esc(deck.category.name)}] ${esc(client?.name || '')} (현재 ${esc(client?.rank || 6)}위)</strong>
          <span class="hud-chip" id="hud-week">1/4주차</span>
          <span class="hud-chip" id="hud-ap">홍보 2/2</span>
          <span class="hud-chip" id="hud-budget">자금 1,200만원</span>
          <span class="hud-chip" id="hud-trust">단골 신뢰 3/3</span>
        </div>
        <div class="desk-hud-right">
          <button type="button" id="btn-tut-reopen" class="btn-paper btn-red btn-sm hidden">안내 다시보기</button>
          <button type="button" id="btn-sound-toggle" class="btn-paper btn-sheet btn-sm">소리 켜짐</button>
          <button type="button" id="btn-reset-match" class="btn-paper btn-manila btn-sm">초기화</button>
        </div>
      </div>

      <div class="desk-top-grid">
        <div class="cork-col">
          <div id="corkboard-stage" class="corkboard-stage">
            <img src="/sprites/desk_scene.png" alt="동네 가게 사장님 코르크보드와 장부 책상" class="desk-bg-img" />
            <div id="sticky-notes-row" class="sticky-notes-row">
              ${['chatgpt', 'naver_ai', 'gemini', 'claude'].map((sid, idx) => {
                const names = ['ChatGPT', '네이버 AI', 'Gemini', 'Claude'];
                const mDef = (deck.models || []).find((m) => m.id === sid);
                const rawW = mDef?.weight ?? [0.18, 0.44, 0.25, 0.13][idx];
                const pctW = Math.round((rawW > 1 ? rawW / 100 : rawW) * 100);
                const val = client?.surfaceScores?.[sid] ?? 45;
                return `
                  <div class="sticky-note note-${idx}" data-surface="${sid}">
                    <span class="thumbtack"></span>
                    <div class="note-head">
                      <strong>${names[idx]}</strong>
                      <span>비중 ${pctW}%</span>
                    </div>
                    <div class="note-score">${esc(val)}</div>
                    <div class="note-bar"><div class="note-bar-fill fill-${sid}" style="width:${esc(val)}%"></div></div>
                  </div>
                `;
              }).join('')}
            </div>

            <div class="desk-portraits">
              <div class="portrait-frame">
                <img src="/sprites/portrait_director.png" alt="초보 사장님" class="px-icon" width="44" height="32" />
                <span>${isReg ? '사장님(나)' : '기획팀장(나)'}</span>
              </div>
              <div id="stamp-fx-layer" class="stamp-fx-layer" aria-hidden="true"></div>
              <div class="portrait-frame" id="client-portrait-frame">
                <img id="client-portrait-img" src="/sprites/portrait_client_ok.png" alt="동네 단골 손님" class="px-icon" width="44" height="32" />
                <span id="client-portrait-label">${isReg ? '동네 단골 손님' : '클라이언트 대표'}</span>
              </div>
            </div>
          </div>

          <div id="desk-ticker" class="ticker-slip" role="status" aria-live="polite">
            ${client?.rank === 1
              ? `[1위 수성전] ${esc(client?.name || '')} 현재 1위 — 2위 ${esc(deck.entities[1]?.name || '경쟁 가게')}의 추격을 막아 4주 내내 1위를 지켜내세요.`
              : `[개업 시작] ${esc(client?.name || '')} 현재 ${esc(client?.rank || 6)}위 — 4주 안에 ${esc(deck.category.name)} 1위 ${esc(deck.entities[0]?.name || '')}를 넘어보세요.`}
          </div>
        </div>

        <aside id="ledger-panel" class="rank-ledger-box">
          <div class="ledger-title-row">
            <h3>${isReg ? '동네 AI 추천 순위 (목표: 1위)' : 'AI 추천 순위 (목표: 1위)'}</h3>
            <span class="week-inline">${esc(week)} 주차</span>
          </div>
          <ol id="rank-ledger-list" class="rank-ledger-list">
            ${deck.entities.slice(0, 6).map((e) => `
              <li class="rank-row ${e.id === client?.id ? 'is-client' : ''}">
                <span class="r-pos">${esc(e.rank)}위</span>
                <span class="r-name">
                  ${e.isNewShop
                    ? `<span>${esc(e.name)}</span>`
                    : `<a href="/b/${encodeURIComponent(e.slug || e.id)}">${esc(e.name)}</a>`}
                  ${e.id === client?.id ? `<em class="tag-mine">${isReg ? '[내 가게]' : '[내 담당]'}</em>` : ''}
                </span>
                <a class="r-ext" href="${esc(e.genrankUrl)}" target="_blank" rel="noopener noreferrer" title="GenRank.com 원본 페이지">원본↗</a>
                <strong class="r-score">${esc(e.score)}점</strong>
              </li>
            `).join('')}
          </ol>
          <div class="ledger-foot">
            <a class="ext-link" href="${esc(deck.category.genrankUrl)}" target="_blank" rel="noopener noreferrer">
              ${esc(deck.category.name)} 실제 순위 (GenRank.com) ↗
            </a>
          </div>
        </aside>
      </div>

      <div class="desk-bottom-grid">
        <div id="folder-panel" class="manila-folder">
          <div class="proposal-tabs" role="tablist" aria-label="홍보 활동 선택">
            <button type="button" class="prop-tab is-active" data-channel="blog" role="tab">1.블로그</button>
            <button type="button" class="prop-tab" data-channel="official" role="tab">${tab2Label}</button>
            <button type="button" class="prop-tab" data-channel="youtube" role="tab">${tab3Label}</button>
            <button type="button" class="prop-tab" data-channel="community" role="tab">${tab4Label}</button>
          </div>
          <div class="proposal-sheet">
            <div class="prop-copy">
              <h3 id="prop-title">[홍보안] 네이버 블로그 체험단·리뷰</h3>
              <p id="prop-meta" class="prop-meta">비용 300만원 · 실측 출처 비중 ${esc(deck.citations[0]?.share || 34)}% · 주력 네이버 AI</p>
              <p id="prop-body" class="prop-body">[${esc(deck.category.name)}] 실측 인용 비중을 반영해 우리 가게 AI 추천 점수를 끌어올립니다.</p>
            </div>
            <button type="button" id="btn-stamp-approve" class="btn-stamp">
              <img src="/sprites/stamp_wood.png" alt="실행 도장" class="px-icon" width="38" height="32" />
              <span id="btn-stamp-text">홍보 집행<br />(300만원)</span>
            </button>
          </div>
        </div>

        <div id="props-col" class="desk-props-col">
          <button type="button" id="btn-phone-pitch" class="prop-tool-btn prop-phone">
            <img src="/sprites/phone_red.png" alt="빨간 탁상 전화기" class="px-icon" width="44" height="28" />
            <span>
              <strong>${isReg ? '단골·지인 협찬 전화 (0원)' : '긴급 예산 전화 (0원)'}</strong>
              <small>${isReg ? '자금 +250만 · 단골 신뢰 +1' : '예산 +250만 · 신뢰 +1'}</small>
            </span>
          </button>
          <button type="button" id="btn-calendar-end" class="prop-tool-btn prop-calendar">
            <img src="/sprites/calendar_desk.png" alt="탁상 달력" class="px-icon" width="36" height="38" />
            <span id="btn-calendar-text">
              <strong>1주차 영업 마감</strong>
              <small>홍보 2회 남음 · 달력 찢기</small>
            </span>
          </button>
        </div>
      </div>
    </section>

    <!-- 카드게임 스타일 가게/고객사 상세 카드 팝업 -->
    <div id="client-card-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="cc-name">
      <div class="modal-frame">
        <div class="modal-sheet">
          <div class="cc-top-band">
            <span id="cc-rank">현재 4위</span>
            <span id="cc-diff">난이도: 어려움</span>
          </div>
          <div class="cc-hero">
            <div class="portrait-frame">
              <img src="/sprites/portrait_client_ok.png" alt="가게 대표" class="px-icon" width="52" height="38" />
            </div>
            <div>
              <h3 id="cc-name">가게명</h3>
              <p id="cc-meta" class="cc-meta"></p>
            </div>
          </div>
          <div id="cc-bars" class="cc-bars"></div>
          <div id="cc-intel" class="cc-intel"></div>
          <div class="modal-actions">
            <button type="button" id="btn-cc-start" class="btn-paper btn-red">
              <img src="/sprites/stamp_wood.png" alt="도장" class="px-icon" width="22" height="18" />
              <span>이 가게 사장님으로 도전</span>
            </button>
            <a id="btn-cc-page" class="btn-paper btn-sheet" href="#">상세 분석 페이지</a>
            <a id="btn-cc-genrank" class="btn-paper btn-manila" href="#" target="_blank" rel="noopener noreferrer">GenRank ↗</a>
            <button type="button" id="btn-cc-close" class="btn-paper btn-manila">닫기</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 별도 4단계 초보 사장님 안내창 -->
    <div id="tutorial-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="tut-badge">
      <div class="modal-frame modal-frame-sm">
        <div class="modal-sheet modal-sheet-red">
          <div class="tut-head">
            <div class="portrait-frame">
              <img src="/sprites/portrait_director.png" alt="옆집 장사 선배" class="px-icon" width="44" height="32" />
            </div>
            <div>
              <strong id="tut-badge" class="tut-badge">초보 사장님 안내 1/4 · 홍보안 고르기</strong>
              <p id="tut-text" class="tut-text"></p>
            </div>
          </div>
          <div id="tut-goal" class="tut-goal"></div>
          <div id="tut-step-actions" class="modal-actions">
            <button type="button" id="btn-tut-ok" class="btn-paper btn-green">알겠어요 (직접 해보기)</button>
            <button type="button" id="btn-tut-skip" class="btn-paper btn-manila">건너뛰기</button>
          </div>
          <div id="tut-done-actions" class="modal-actions hidden">
            <button type="button" id="btn-tut-keep" class="btn-paper btn-green">이대로 2주차 장사 계속</button>
            <button type="button" id="btn-tut-pick" class="btn-paper btn-red">다른 동네·가게 고르기</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 4주차 최종 결산 보고서 모달 -->
    <div id="ending-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="end-grade">
      <div class="modal-frame">
        <div class="modal-sheet">
          <div class="end-head">
            <img id="end-seal-img" src="/sprites/seal_gold.png" alt="S등급 인장" class="px-icon" width="44" height="44" />
            <div>
              <h2 id="end-grade">최종 평가: S등급</h2>
              <p id="end-title" class="end-title"></p>
            </div>
          </div>
          <p id="end-summary" class="end-summary"></p>
          <div id="end-report" class="end-report"></div>
          <div class="modal-actions">
            <button type="button" id="btn-end-copy" class="btn-paper btn-brass">결산서 복사</button>
            <button type="button" id="btn-end-retry" class="btn-paper btn-red">다시 경영하기</button>
            <a id="btn-end-genrank" class="btn-paper btn-manila" href="${esc(deck.category.genrankUrl)}" target="_blank" rel="noopener noreferrer">GenRank 원본 보기 ↗</a>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderQuestionsBlock(questions = [], week) {
  if (!questions || questions.length === 0) return '';
  return `
    <section class="ledger-paper">
      <div class="section-head">
        <h2>AI에게 실제로 던진 질문 원문 (${esc(week)} 주차)</h2>
        <span class="week-inline">질문을 누르면 AI별 실제 답변과 인용 출처를 볼 수 있습니다</span>
      </div>
      <ul class="question-links">
        ${questions.slice(0, 6).map((q) => `
          <li>
            <a class="q-local" href="/q/${encodeURIComponent(q.slug)}">"${esc(q.text)}"</a>
            <a class="r-ext" href="${esc(q.genrankUrl)}" target="_blank" rel="noopener noreferrer">GenRank 원본 ↗</a>
          </li>
        `).join('')}
      </ul>
    </section>
  `;
}

export function renderErrorPage({ origin, statusCode, message, retryAfter = null }) {
  return layoutHtml({
    origin,
    pathUrl: '/',
    title: `안내 (${statusCode}) — ${SITE_NAME}`,
    description: '요청한 GenRank.com 데이터를 불러오는 중 문제가 발생했습니다.',
    editionWeek: '최신',
    mode: 'live',
    bodyHtml: `
      <section class="masthead-paper error-sheet">
        <h1>데이터를 불러오지 못했습니다 (HTTP ${esc(statusCode)})</h1>
        <p>${esc(message)}${retryAfter ? ` (${esc(retryAfter)}초 후 다시 시도해 주세요.)` : ''}</p>
        <div class="modal-actions" style="justify-content:flex-start; margin-top:14px;">
          <a class="btn-paper btn-red" href="/">내 동네 개업으로 돌아가기</a>
          <a class="btn-paper btn-manila" href="https://www.genrank.com/ko-kr/r" target="_blank" rel="noopener noreferrer">GenRank.com 바로가기 ↗</a>
        </div>
      </section>
    `,
  });
}
