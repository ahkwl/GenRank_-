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
  const local = bootData?.deck?.isRegional;
  const canonical = `${origin}${pathUrl}`;
  const ogImg = `${origin}/og.png${ogQuery ? `?${ogQuery}` : ''}`;
  const modeLabel = mode === 'live' ? 'GenRank API v2' : '연습용 예시 데이터';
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
  <link rel="preload" href="/euljiro/fonts/NanumSquareNeo-Bold.ttf" as="font" type="font/ttf" crossorigin />
  <link rel="stylesheet" href="/euljiro/styles.css" />
  <link rel="stylesheet" href="/euljiro/tycoon.css" />
  ${local ? '<link rel="preload" href="/fonts/DungGeunMo.ttf" as="font" type="font/ttf" crossorigin />' : ''}
</head>
<body class="${bootData?.deck?.isRegional ? 'local-game' : ''}">
  <header class="site-header">
    <div class="header-inner">
      <a class="brand-mark" href="/">
        <svg width="32" height="32" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">
          <path fill="#173553" d="M2 1h12v2h1v2h1v4h-1v6H1V9H0V5h1V3h1z"/>
          <path fill="#fff2ba" d="M2 8h12v6H2z"/><path fill="#429ce4" d="M3 2h10v2h1v2h1v2H1V6h1V4h1z"/>
          <path fill="white" d="M5 2h2v6H4V5h1zM9 2h2v3h1v3H9z"/>
          <path fill="#173553" d="M3 10h5v3H3zM10 10h3v4h-3z"/><path fill="#b9e3ff" d="M4 10h3v2H4z"/>
        </svg>
        <span>${esc(SITE_NAME)}</span>
      </a>
      <nav class="top-nav" aria-label="주요 메뉴">
        ${local ? `<a href="#tycoon-desk">가게 경영</a><a href="#ledger-panel">순위표</a><a href="#local-evidence">AI 인용 장부</a><a href="#local-directory">상권 탐색</a>` : `
        <a href="/">내 동네 개업</a>
        <a href="/r/seoul-gangnam/places-cafes">강남 카페</a>
        <a href="/r/busan-haeundae/places-cafes">해운대 카페</a>`}
        <a href="${mode === 'live' ? '/c/products-electronics' : '/c/cafe-franchise'}">전국 브랜드</a>

      </nav>
      ${local ? `<div class="top-tools">
        <button id="btn-launch-ojt" type="button">게임 방법</button>
        <button type="button" id="btn-sound-toggle">소리 켜짐</button>
        <button type="button" id="btn-reset-match">처음부터</button>
      </div>` : `<div class="header-meta">
        <span class="week-stamp">${esc(weekText)}</span>
        <span class="mode-stamp ${mode === 'live' ? 'is-live' : ''}">${esc(modeLabel)}</span>
      </div>`}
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
      <span>${mode === 'sample' ? '연습용 예시 데이터입니다.' : '가게와 인용 출처는 GenRank.com에서 가져옵니다. 게임 순위와 홍보 효과는 가상입니다.'}</span>
    </div>
  </footer>

  ${bootData ? `<script>window.__EULJIRO_BOOT__ = ${safeJsonForScript(bootData)};</script>` : ''}
  <script type="module" src="/euljiro/app.js"></script>
</body>
</html>`;
}

function ogBarsQuery(deck, accent = 'red') {
  if (deck?.isRegional) return `accent=${accent}&bars=${deck.citations.slice(0,4).map(c => c.share).join(',')}`;
  const top = (deck?.entities || []).find((e) => !e.isNewShop) || (deck?.entities || [])[0];
  const ss = top?.surfaceScores || { chatgpt: 65, naver_ai: 78, gemini: 62, claude: 54 };
  return `accent=${accent}&bars=${Math.round(ss.chatgpt ?? 60)},${Math.round(ss.naver_ai ?? 75)},${Math.round(ss.gemini ?? 60)},${Math.round(ss.claude ?? 55)}`;
}

function renderOpening(deck) {
  const sample = deck.mode === 'sample';
  return `
    <section class="opening" id="game-top">
      <h1>${esc(deck.category.name)} <span>4주 안에 1위에 도전하세요!</span></h1>
      <button type="button" id="change-shop" aria-expanded="false" aria-controls="quick-settings">가게 변경 ▾</button>
      <p>순위·점수·홍보 효과는 가상입니다. <a href="#local-evidence">${sample ? '연습용 예시' : (deck.stale ? '저장본 · ' : '') + esc(deck.editionWeek) + ' · 출처 GenRank.com'}</a></p>
    </section>`;
}

function renderQuickSetupBar({ regionsRes, deck, myShopName }) {
  const regions = regionsRes?.regions || [];
  const curRegion = deck.region;
  const curLeaf = deck.leaf;
  const leaves = deck.availableLeaves || curRegion?.leaves || [];
  const myShop = (deck.entities || []).find((e) => e.isNewShop);

  return `
    <section id="quick-settings" class="quick-open-bar" aria-label="동네·업종·내 가게 빠른 설정">
      <div class="quick-select-group">
        <label for="quick-region-select">동네</label>
        <select id="quick-region-select" aria-label="동네 선택">
          ${regions.map((r) => `
            <option value="${esc(r.slug)}" ${r.slug === curRegion?.slug ? 'selected' : ''}>${esc(r.name)}</option>
          `).join('')}
        </select>
      </div>
      <div class="quick-select-group">
        <label for="quick-leaf-select">업종</label>
        <select id="quick-leaf-select" aria-label="가게 업종 선택">
          ${leaves.map((l) => `
            <option value="${esc(l.key)}" ${l.key === curLeaf?.key ? 'selected' : ''}>${esc(l.name)}</option>
          `).join('')}
        </select>
      </div>
      <form id="my-shop-form" class="quick-shop-form">
        <label for="my-shop-input">가게 이름</label>
        <input id="my-shop-input" name="shop" type="text" maxlength="24" value="${esc(myShopName || myShop?.name || '')}" placeholder="내 가게 이름 (예: 골목 단골커피)" />
        <button type="submit" class="btn-paper btn-red btn-sm">새로 개업</button>
      </form>

    </section>
  `;
}

function renderLocalSetupLedger({ regionsRes, deck }) {
  const week = deck.editionWeek;
  const regions = regionsRes?.regions || [];
  const curRegion = deck.region;
  const curLeaf = deck.leaf;
  const leaves = deck.availableLeaves || curRegion?.leaves || [];
  const realShops = (deck.entities || []).filter((e) => !e.isNewShop);
  const myShop = (deck.entities || []).find((e) => e.isNewShop);

  return `
    <section id="local-directory" class="ledger-paper">
      <div class="section-head">
        <h2>[${esc(curRegion?.name || '우리 동네')} ${esc(curLeaf?.name || '')}] 경쟁 가게의 언급 기록과 도전</h2>
        <span class="week-inline">측정 주: ${esc(week)} · <a class="ext-link" href="${esc(curLeaf?.genrankUrl || 'https://www.genrank.com/ko-kr/r')}" target="_blank" rel="noopener noreferrer">"${esc(curLeaf?.questionText || '')}" 원본 ↗</a></span>
      </div>
      <div id="lobby-brand-list" class="nameplate-list">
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

      <div class="section-head" style="margin-top: 16px;">
        <h2>[${esc(curRegion?.name || '우리 동네')}] 다른 업종 바로 열어보기</h2>
        <a class="ext-link" href="${esc(curLeaf?.categoryRegionUrl || curRegion?.genrankUrl || 'https://www.genrank.com/ko-kr/r')}" target="_blank" rel="noopener noreferrer">GenRank 지역 순위 ↗</a>
      </div>
      <div class="nameplate-list">
        ${leaves.slice(0, 14).map((l) => `
          <a class="nameplate ${l.key === curLeaf?.key ? 'is-selected' : ''}" href="/r/${encodeURIComponent(curRegion?.slug || 'seoul-gangnam')}/${encodeURIComponent(l.key)}">
            ${esc(l.name)}
          </a>
        `).join('')}
      </div>

      <div class="section-head" style="margin-top: 16px;">
        <h2>전국 동네 상권 바로가기 (${regions.length}개 지역)</h2>
        <a class="ext-link" href="https://www.genrank.com/ko-kr/r" target="_blank" rel="noopener noreferrer">GenRank 지역 지수 전체 ↗</a>
      </div>
      <div class="nameplate-list">
        ${regions.slice(0, 18).map((r) => `
          <a class="nameplate ${r.slug === curRegion?.slug ? 'is-selected' : ''}" href="/r/${encodeURIComponent(r.slug)}/${encodeURIComponent(curLeaf?.key || 'places-cafes')}">
            ${esc(r.name)}
          </a>
        `).join('')}
      </div>
    </section>
  `;
}

function sameEdition(challenge, deck) {
  return Boolean(challenge?.week && challenge.week === deck.editionWeek && challenge.mode === deck.mode);
}

function renderChallengeBanner(challenge, deck) {
  if (!challenge) return '';
  return `
    <section id="challenge-banner" class="challenge-banner" role="region" aria-label="친구 도전장">
      <div class="challenge-banner-copy">
        <span class="challenge-tag">도전장 도착</span>
        <strong>${esc(challenge.shop)}</strong> 사장님이 <strong>${esc(deck.category.name)}</strong>에서
        <strong>${esc(challenge.score)}점 (${esc(challenge.rank)}위 · ${esc(challenge.grade)}등급)</strong>을 기록했습니다.
        ${sameEdition(challenge, deck)
          ? '같은 주 데이터로 기록을 넘어보세요!'
          : '측정 주차나 모드가 다르거나 확인되지 않아 기록만 표시합니다.'}
      </div>
    </section>`;
}

/**
 * 1) 메인 홈 (/) — 동네 가게 창업 테마 첫 화면 + 동네/업종/브랜드 통합 검색 + 즉시 플레이 가능한 장사 책상
 */
export function renderHomePage({ origin, regionsRes, categoriesRes, defaultDeck, initialClientId, myShopName = '', challenge = null }) {
  const week = defaultDeck.editionWeek || regionsRes?.editionWeek || '2026-12-20';
  const cats = categoriesRes?.categories || [];

  const bodyHtml = `
    ${renderOpening(defaultDeck)}
    ${renderChallengeBanner(challenge, defaultDeck)}
    ${renderQuickSetupBar({ regionsRes, deck: defaultDeck, myShopName })}
    ${renderTycoonDeskSection(defaultDeck, initialClientId)}
    ${renderLocalEvidenceBlock(defaultDeck)}
    <section class="ledger-paper">
      <!-- 동네 · 가게 · 전국 브랜드 통합 검색 -->
      <form id="global-search-form" class="search-ledger search-compact" action="/" method="get">
        <div class="search-row">
          <label for="global-search-input" class="sr-only">동네 이름이나 가게·브랜드 검색</label>
          <input id="global-search-input" name="q" type="search" placeholder="동네·가게·브랜드 검색 (예: 강남, 마포, 도봉, 해운대, 제주, 스타벅스)" autocomplete="off" />
          <button type="submit" class="btn-paper btn-ink btn-sm">장부 검색</button>
        </div>
        <div id="search-feedback" class="search-feedback hidden" role="status" aria-live="polite"></div>
        <div id="search-results" class="search-results hidden"></div>
      </form>
    </section>
    ${renderLocalSetupLedger({ regionsRes, deck: defaultDeck })}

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
    ogQuery: ogBarsQuery(defaultDeck, 'red'),
    editionWeek: week,
    mode: defaultDeck.mode,
    bodyHtml,
    bootData: {
      pageType: 'home',
      deck: defaultDeck,
      initialClientId,
      challenge: sameEdition(challenge, defaultDeck) ? challenge : null,
      autoTutorial: false,
    },
  });
}

/**
 * 2) 개별 동네 × 가게 업종 페이지 (/r/:regionSlug, /r/:regionSlug/:leafKey)
 */
export function renderRegionShopPage({ origin, regionsRes, deck, initialClientId, myShopName = '', challenge = null }) {
  const reg = deck.region;
  const leaf = deck.leaf;
  const week = deck.editionWeek;
  const bodyHtml = `
    ${renderOpening(deck)}
    ${renderChallengeBanner(challenge, deck)}
    ${renderQuickSetupBar({ regionsRes, deck, myShopName })}

    ${renderTycoonDeskSection(deck, initialClientId)}

    ${renderLocalEvidenceBlock(deck)}
    ${renderLocalSetupLedger({ regionsRes, deck })}
  `;

  return layoutHtml({
    origin,
    pathUrl: `/r/${encodeURIComponent(reg.slug)}/${encodeURIComponent(leaf.key)}`,
    title: `${reg.name} ${leaf.name} AI 추천 1등 가게 도전 — ${SITE_NAME}`,
    description: `${week} 주차 "${leaf.questionText}" GenRank.com 추천 가게와 인용 출처로 ${reg.name}에서 ${leaf.name} 4주 개업 홍보를 미리 돌려보세요.`,
    ogQuery: ogBarsQuery(deck, 'green'),
    editionWeek: week,
    mode: deck.mode,
    bodyHtml,
    bootData: {
      pageType: 'region',
      deck,
      initialClientId,
      challenge: sameEdition(challenge, deck) ? challenge : null,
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
    <section id="local-evidence" class="ledger-paper">
      <div class="section-head">
        <h2>${deck.mode === 'sample' ? '연습용 예시' : esc(week) + ' 측정'} · 인용 장부</h2>
        <a class="ext-link" href="${esc(leaf.genrankUrl)}" target="_blank" rel="noopener noreferrer">출처 GenRank.com ↗</a>
      </div>
      <p>${deck.totalCites ? '도메인이 있는 인용 ' + deck.totalCites + '건을 중복 포함해 집계했습니다.' : '인용이 없어 모든 채널에 같은 기본 점수를 적용합니다.'} 채널 분류와 점수는 게임 규칙입니다.</p>
      <div class="citation-summary">${deck.citations.map(c => `<span>${esc(c.name)} <b>${c.count}건 · ${c.share}%</b></span>`).join('')}</div>
      <details><summary>점수 계산과 방어 방법</summary>
        <p>신규 가게는 44점으로 시작합니다. 경쟁 가게의 시작 점수는 최근 4주 서비스별 언급률과 가중치로 계산한 상대 점수입니다. 4주 기록이 없으면 이번 주 언급 답변 수를 씁니다.</p>
        <p>각 서비스의 채널별 인용 비율에 서비스 가중치를 곱해 더합니다. 가중치가 없으면 균등 배분합니다. 상권의 주력 채널에는 5.1점, 나머지 채널에는 각 합을 최댓값으로 나눈 비율에 따라 최대 3점의 게임 보너스를 줍니다. 네 채널 모두 0이면 4.6점씩 줍니다.</p>
        <p>홍보 한 번에 기본 4.9점과 보너스를 받습니다. 채널마다 처음은 1.9점 추가, 세 번째부터는 1.1점 차감합니다. 이 상권의 핵심 조합(${esc(deck.insights?.archetype?.comboLabel || '상권 조합')})을 달성하면 콤보 +2.5점, 2·3주차 직원 제보 전화 단서에 맞춰 대응하면 단서 보너스 +2.5점이 붙습니다. 총점 상한은 99.5점입니다.</p>
        <p>주 마감 때 경쟁 가게가 1.7 / 2.1 / 2.5 / 2.9점씩 오르고 신뢰가 1 줄어듭니다. 지도 정비(2.플레이스)로 둘 다 막거나 전화로 신뢰를 회복하세요. 신뢰가 0이면 폐업합니다.</p>
      </details>
      <a href="/q/${encodeURIComponent(leaf.questionSlug)}">질문별 답변 보기 →</a>
    </section>
    ${domains.length ? `
      <section class="ledger-paper">
        <div class="section-head">
          <h2>[${esc(deck.category.name)}] 인용 도메인 (${esc(week)} 주차)</h2>
          <a class="ext-link" href="${esc(leaf?.genrankUrl || deck.category.genrankUrl)}" target="_blank" rel="noopener noreferrer">GenRank 원본 ↗</a>
        </div>
        <table class="ledger-table">
          <thead>
            <tr><th>인용 도메인</th><th>비중</th><th>연계 홍보 기획안</th></tr>
          </thead>
          <tbody>
            ${domains.map((d) => `
              <tr>
                <td><strong>${esc(d.domain)}</strong></td>
                <td>${d.count}건 · ${esc(d.share)}%</td>
                <td>${esc(d.bucket === 'other' ? '기타' : d.bucket === 'blog' ? '1.블로그 체험단' : d.bucket === 'official' ? '2.플레이스·지도' : d.bucket === 'youtube' ? '3.유튜브·리뷰앱' : '4.입소문')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </section>
    ` : ''}

    ${responses.length ? `
      <section class="ledger-paper">
        <div class="section-head">
          <h2>"${esc(leaf?.questionText || '')}" — 서비스별 추천 가게 (${esc(week)} 주차)</h2>
          <a class="ext-link" href="${esc(leaf?.genrankUrl || deck.category.genrankUrl)}" target="_blank" rel="noopener noreferrer">GenRank 전문 ↗</a>
        </div>
        <div class="response-list">
          ${responses.map((r) => `
            <article class="response-sheet">
              <div class="resp-head">
                <strong>${esc(r.model_name || r.model_id)}</strong>
                ${deck.models.find(m => m.id === r.model_id)?.weight != null ? `<span>가중치 ${+(deck.models.find(m => m.id === r.model_id).weight * 100).toFixed(2)}%</span>` : ''}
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
                  <strong>인용 ${r.citationCount ?? r.citations.length}건</strong>
                  ${r.citations.map((c) => `<code>${esc(c.domain || c.url)} ×${c.count ?? 1}</code>`).join(' · ')}
                </p>
              ` : '<p>인용 없음</p>'}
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
              <td>${esc(d.bucket === 'blog' ? '1.블로그' : d.bucket === 'official' ? '2.플레이스·공식홈' : d.bucket === 'youtube' ? '3.유튜브·리뷰앱' : '4.입소문')}</td>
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
    ogQuery: ogBarsQuery(deck, 'green'),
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
  const tab3Label = isReg ? '3.영상·앱' : '3.유튜브';
  const tab4Label = isReg ? '4.입소문' : '4.커뮤니티';

  return `
    <section id="tycoon-desk" class="desk-shell" aria-label="동네 사장님 4주 장사 책상">
      ${isReg ? `<div class="resource-bar">
        <strong id="hud-client-label">${esc(client.name)}</strong>
        <div class="resource time"><span>영업 주차</span><b id="hud-week"></b><div id="week-track" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div>
        <div class="resource money"><span>보유 자금</span><b id="hud-budget"></b></div>
        <div class="resource actions"><span>남은 행동</span><b id="hud-ap"></b></div>
        <div class="resource trust"><span>단골 신뢰</span><b id="hud-trust"></b></div>
        <button type="button" id="btn-tut-reopen" class="btn-paper hidden">안내 보기</button>
      </div>` : `<div class="desk-hud">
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
      </div>`}
      ${isReg && deck.insights?.archetype ? `
      <div class="archetype-strip" aria-label="이 동네 상권 공략 특성">
        <div class="archetype-info">
          <span class="archetype-badge">${esc(deck.insights.archetype.badge)}</span>
          <span class="archetype-text">${esc(deck.insights.archetype.summary)}</span>
          <span id="hud-combo-badge" class="combo-pill">${esc(deck.insights.archetype.comboLabel)} +2.5점</span>
        </div>
        <button type="button" id="btn-intel-call" class="btn-intel-call hidden">
          <img src="/sprites/phone_red.png" alt="" class="px-icon" width="24" height="16" />
          <span id="btn-intel-call-label">직원 제보 전화 도착!</span>
        </button>
      </div>` : ''}

      <div class="desk-top-grid">
        <div class="cork-col">
          <div id="corkboard-stage" class="corkboard-stage ${isReg ? 'has-storefront' : ''}">
            ${isReg ? `
              <div class="storefront-stage">
                <div class="shop-heading"><strong id="shop-name">${esc(client.name)}</strong><b id="shop-rank"></b></div>
                <div id="shop-feedback" class="shop-feedback" aria-hidden="true"></div>
                <canvas id="shop-stage-canvas" width="320" height="112" aria-label="가상 동네 가게 성장 거리"></canvas>
                <div class="storefront-caption">
                  <span id="storefront-stage-label">가상 가게 성장 · 1단계 (작은 빈 가게)</span>
                  <span id="storefront-rival-hint">옆집 1위: ${esc(deck.entities[0]?.name || '')}</span>
                </div>
              </div>
            ` : `<img src="/sprites/desk_scene.png" alt="동네 가게 사장님 코르크보드와 장부 책상" class="desk-bg-img" />`}
            ${isReg ? '<div class="source-head"><strong>채널별 AI 인용</strong><a href="#local-evidence">근거 보기 ↓</a></div>' : ''}
            <div id="sticky-notes-row" class="sticky-notes-row">
              ${isReg ? deck.citations.filter(c => c.id !== 'other').map((c, idx) => `
                <div class="sticky-note note-${idx}" data-surface="${c.id}">
                  <span class="thumbtack"></span>
                  <strong>${esc(c.name)}</strong>
                  <div class="note-score">${c.count}건</div>
                  <span>${c.share}%</span><meter min="0" max="100" value="${c.share}" aria-label="${esc(c.name)} 인용 비율"></meter>
                </div>`).join('') : ['chatgpt', 'naver_ai', 'gemini', 'claude'].map((sid, idx) => {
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

          ${isReg ? '<div class="news"><img class="px-icon" width="44" height="34" src="/sprites/portrait_director.png" alt="직원">' : ''}
          <div id="desk-ticker" class="ticker-slip" role="status" aria-live="polite">
            ${client?.rank === 1
              ? `[1위 수성전] ${esc(client?.name || '')} 현재 1위 — 2위 ${esc(deck.entities[1]?.name || '경쟁 가게')}의 추격을 막아 4주 내내 1위를 지켜내세요.`
              : `[개업 시작] ${esc(client?.name || '')} 현재 ${esc(client?.rank || 6)}위 — 4주 안에 ${esc(deck.category.name)} 1위 ${esc(deck.entities[0]?.name || '')}를 넘어보세요.`}
          </div>
          ${isReg ? '</div>' : ''}
        </div>

        <aside id="ledger-panel" class="rank-ledger-box">
          <div class="ledger-title-row">
            <h3>${isReg ? '게임 순위 · 목표 1위' : 'AI 추천 순위 (목표: 1위)'}</h3>
            <span class="week-inline" id="gap-label">${esc(week)} 주차</span>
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
              ${esc(deck.category.name)} 원본 (GenRank.com) ↗
            </a>
          </div>
        </aside>
      </div>

      <div class="desk-bottom-grid">
        <div id="folder-panel" class="manila-folder">
          ${isReg ? `<div class="action-head"><strong>이번 주 홍보</strong><span>채널을 선택하세요</span></div>` : ''}
          <div class="proposal-tabs" role="tablist" aria-label="홍보 활동 선택">
            ${isReg ? ['blog','official','youtube','community'].map((id,i) => `
              <button type="button" class="prop-tab" data-channel="${id}" role="tab">
                <img class="px-icon" src="/sprites/staff_${['blog','seo','video','director'][i]}.png" width="32" height="32" alt="">
                <span>${['블로그','플레이스','영상·앱','입소문'][i]}</span><b></b>
              </button>`).join('') : `
            <button type="button" class="prop-tab is-active" data-channel="blog" role="tab">1.블로그</button>
            <button type="button" class="prop-tab" data-channel="official" role="tab">${tab2Label}</button>
            <button type="button" class="prop-tab" data-channel="youtube" role="tab">${tab3Label}</button>
            <button type="button" class="prop-tab" data-channel="community" role="tab">${tab4Label}</button>`}
          </div>
          <div id="selected-offer" class="proposal-sheet" role="tabpanel">
            <div class="prop-copy">
              <h3 id="prop-title">[홍보안] 네이버 블로그 체험단·리뷰</h3>
              <p id="prop-meta" class="prop-meta">비용 300만원 · 인용 비중 ${esc(deck.citations[0]?.share ?? 0)}%</p>
              ${isReg ? '<div id="action-preview" aria-live="polite"></div>' : ''}
              <p id="prop-body" class="prop-body">[${esc(deck.category.name)}] 채널을 고르고 도장을 찍으면 게임 점수가 올라갑니다.</p>
            </div>
            <button type="button" id="btn-stamp-approve" class="btn-stamp">
              <img src="/sprites/stamp_wood.png" alt="실행 도장" class="px-icon" width="38" height="32" />
              <span id="btn-stamp-text">홍보 집행<br />(300만원)</span>
            </button>
          </div>
        ${isReg ? '' : '</div>'}

        <div id="props-col" class="desk-props-col">
          <button type="button" id="btn-phone-pitch" class="prop-tool-btn prop-phone">
            <img src="/sprites/phone_red.png" alt="빨간 탁상 전화기" class="px-icon" width="44" height="28" />
            <span>
              <strong>${isReg ? '협찬 전화' : '긴급 예산 전화 (0원)'}</strong>
              <small>${isReg ? '자금 +250만 · 신뢰 +1' : '예산 +250만 · 신뢰 +1'}</small>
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
        ${isReg ? '</div>' : ''}
      </div>
    </section>

    <dialog id="match-dialog" aria-labelledby="match-dialog-title">
      <form method="dialog">
        <h2 id="match-dialog-title"></h2>
        <p id="match-dialog-copy"></p>
        <div class="modal-actions">
          <button value="cancel" autofocus class="btn-paper btn-sheet">계속 플레이</button>
          <button value="ok" class="btn-paper btn-red"></button>
        </div>
      </form>
    </dialog>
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

    <!-- 직원 실제 AI 답변 단서 전화 모달 -->
    <div id="intel-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="intel-headline">
      <div class="modal-frame modal-frame-sm">
        <div class="modal-sheet modal-sheet-red">
          <div class="tut-head">
            <div class="portrait-frame">
              <img src="/sprites/phone_red.png" alt="직원 제보 전화" class="px-icon" width="44" height="28" />
            </div>
            <div>
              <strong id="intel-headline" class="tut-badge">직원 긴급 제보 · 실제 AI 답변 분석</strong>
              <p id="intel-dialogue" class="tut-text"></p>
            </div>
          </div>
          <div id="intel-tip" class="tut-goal"></div>
          <div id="intel-choices" class="intel-choices"></div>
          <div class="modal-actions">
            <a id="btn-intel-source" class="btn-paper btn-sheet btn-sm" href="${isReg ? `/q/${encodeURIComponent(deck.leaf?.questionSlug || '')}` : '#local-evidence'}" target="_blank" rel="noopener noreferrer">${deck.mode === 'sample' ? '예시 답변 보기' : 'AI 답변 발췌 보기'} ↗</a>
            <button type="button" id="btn-intel-close" class="btn-paper btn-manila btn-sm">나중에 결정</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 4주차 최종 결산 보고서 모달 -->
    <div id="ending-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="end-grade">
      <div class="modal-frame modal-frame-lg">
        <div class="modal-sheet">
          <div class="end-head">
            <img id="end-seal-img" src="/sprites/seal_gold.png" alt="S등급 인장" class="px-icon" width="44" height="44" />
            <div>
              <span id="end-owner-title" class="end-owner-pill">동네 개업 사장님</span>
              <h2 id="end-grade">최종 평가: S등급</h2>
              <p id="end-title" class="end-title"></p>
            </div>
          </div>
          <div id="end-challenge-compare" class="end-challenge-compare hidden"></div>
          <p id="end-summary" class="end-summary"></p>

          <div class="end-grid">
            <div class="end-col">
              <div id="end-prescription" class="end-prescription"></div>
              <div id="end-findings-box" class="end-checklist-box hidden">
                <h4>${deck.mode === 'sample' ? '연습용 데이터에서 찾은 단서' : 'AI 답변에서 찾은 단서'}</h4>
                <ul id="end-findings"></ul>
                <h4>이번 주 확인할 일</h4>
                <ul id="end-checklist" class="check-list"></ul>
              </div>
              <details id="sales-log">
                <summary>영업 기록과 점수 변화</summary>
                <ol id="action-history"></ol>
                <div id="end-report" class="end-report"></div>
              </details>
            </div>
            <div class="end-card-col ${isReg ? '' : 'hidden'}" id="end-card-col">
              <canvas id="share-card-canvas" width="600" height="660" class="share-card-preview" aria-label="결산 결과 공유 카드"></canvas>
              <div class="share-card-actions">
                <button type="button" id="btn-end-card-dl" class="btn-paper btn-green btn-sm">결과 카드 PNG 저장</button>
                <button type="button" id="btn-end-challenge" class="btn-paper btn-red btn-sm">친구 도전 링크 복사</button>
              </div>
            </div>
          </div>

          <div class="modal-actions">
            <button type="button" id="btn-end-copy" class="btn-paper btn-brass">결산·체크리스트 복사</button>
            <button type="button" id="btn-end-retry" class="btn-paper btn-red">다시 경영하기</button>
            ${isReg ? `<a id="btn-end-answers" class="btn-paper btn-sheet" href="/q/${encodeURIComponent(deck.leaf?.questionSlug || '')}">${deck.mode === 'sample' ? '예시 답변 보기' : 'AI 답변 보기'}</a>` : ''}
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
