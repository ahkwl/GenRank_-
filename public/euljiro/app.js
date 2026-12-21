/**
 * 우리 동네 AI 1등 가게 — 웹 네이티브 인터랙션 엔진
 * 1) 동네(지역)·가게·전국 브랜드 통합 검색 (/api/search) — 로딩·빈 결과·오류 안내 완비
 * 2) 내 가게 상호명 즉시 개업 + 실존 동네 가게 상세 카드 팝업
 * 3) 4주 동네 가게 경영 게임 (실제 GenRank.com 지역 순위·AI 가중치·인용 출처 기반)
 * 4) 별도 4단계 초보 사장님 안내창 (비대상 흐림 + 0.65초 연출 대기)
 * 5) WebAudio 절차적 사무실·가게 장부 폴리 사운드
 */

// ==================== 1. 절차적 아날로그 장부·사무실 사운드 ====================
class OfficeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, dur, type = 'triangle', gainVal = 0.14, delay = 0, endFreq = null) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + dur);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  noise(dur, gainVal = 0.08, delay = 0, highpass = 900) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.45));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(highpass, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  click() {
    this.tone(420, 0.045, 'square', 0.06, 0, 220);
    this.noise(0.03, 0.04, 0, 1800);
  }

  stamp() {
    this.tone(155, 0.14, 'sine', 0.24, 0, 52);
    this.noise(0.09, 0.11, 0.01, 450);
  }

  memo() {
    this.noise(0.08, 0.08, 0.06, 1400);
    this.tone(540, 0.07, 'triangle', 0.07, 0.08, 720);
  }

  phone() {
    for (let i = 0; i < 3; i++) {
      const t = i * 0.09;
      this.tone(740, 0.06, 'sine', 0.09, t);
      this.tone(932, 0.06, 'sine', 0.07, t);
    }
  }

  calendar() {
    this.noise(0.16, 0.12, 0, 1200);
    this.tone(280, 0.09, 'triangle', 0.08, 0.06, 170);
  }

  rankUp() {
    this.tone(587.3, 0.16, 'triangle', 0.12, 0.02);
    this.tone(880, 0.26, 'triangle', 0.13, 0.12);
  }

  rival() {
    this.tone(240, 0.12, 'sawtooth', 0.09, 0, 195);
    this.tone(185, 0.16, 'sawtooth', 0.08, 0.13, 150);
  }

  victory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.tone(f, 0.22, 'triangle', 0.13, idx * 0.1);
    });
  }

  fail() {
    [349.23, 311.13, 261.63].forEach((f, idx) => {
      this.tone(f, 0.24, 'sawtooth', 0.08, idx * 0.13);
    });
  }
}

const sfx = new OfficeAudio();

// ==================== 2. 동네 · 가게 · 브랜드 통합 검색 (/api/search) ====================
function initGlobalSearch() {
  const form = document.getElementById('global-search-form');
  const input = document.getElementById('global-search-input');
  const feedback = document.getElementById('search-feedback');
  const resultsBox = document.getElementById('search-results');
  if (!form || !input || !feedback || !resultsBox) return;

  const esc = (s) =>
    String(s ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');

  const showFeedback = (text, isError = false) => {
    feedback.textContent = text;
    feedback.classList.remove('hidden', 'is-error');
    if (isError) feedback.classList.add('is-error');
  };

  async function runSearch(query) {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      resultsBox.classList.add('hidden');
      showFeedback('동네 이름이나 가게·브랜드명을 2글자 이상 입력해 주세요. (예: 강남, 도봉, 해운대, 제주, 스타벅스)');
      return;
    }

    sfx.click();
    showFeedback(`"${trimmed}" 키워드로 GenRank.com 지역·브랜드 장부를 조회하는 중...`);
    resultsBox.classList.add('hidden');

    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        const retryMsg = payload.retryAfter ? ` (${payload.retryAfter}초 후 재시도)` : '';
        showFeedback(`검색 요청을 처리하지 못했습니다: ${payload.error || `HTTP ${res.status}`}${retryMsg}`, true);
        return;
      }

      const regs = payload.regions || [];
      const cats = payload.categories || [];
      const ents = payload.entities || [];

      if (regs.length === 0 && cats.length === 0 && ents.length === 0) {
        showFeedback(`"${trimmed}"에 일치하는 동네나 가게·브랜드가 없습니다. 다른 키워드(예: 강남, 마포, 해운대, 스타벅스)로 찾아보세요.`);
        resultsBox.classList.add('hidden');
        return;
      }

      feedback.classList.add('hidden');
      const parts = [];

      if (regs.length > 0) {
        parts.push(`
          <div>
            <h3 class="search-group-title">우리 동네 상권 (${regs.length}곳 · ${esc(payload.editionWeek)} 주차)</h3>
            <ul class="search-hit-list">
              ${regs.slice(0, 6).map((r) => `
                <li>
                  <div class="search-hit-main">
                    <a href="/r/${encodeURIComponent(r.slug)}/places-cafes">${esc(r.name)}</a>
                    <span class="search-hit-sub">실측 업종 ${esc(r.leafCount || r.leaves?.length || 0)}개 (카페·미용실·치과·꽃집 등)</span>
                  </div>
                  <div class="search-hit-links">
                    <a href="/r/${encodeURIComponent(r.slug)}/places-cafes">이 동네 개업 →</a>
                    <a class="r-ext" href="${esc(r.genrankUrl)}" target="_blank" rel="noopener noreferrer">GenRank ↗</a>
                  </div>
                </li>
              `).join('')}
            </ul>
          </div>
        `);
      }

      if (ents.length > 0) {
        parts.push(`
          <div>
            <h3 class="search-group-title">가게 · 브랜드 (${ents.length}건 · ${esc(payload.editionWeek)} 주차)</h3>
            <ul class="search-hit-list">
              ${ents.slice(0, 6).map((e) => `
                <li>
                  <div class="search-hit-main">
                    <a href="/b/${encodeURIComponent(e.slug || e.id)}">${esc(e.name)}</a>
                    <span class="search-hit-sub">${esc(e.categoryName || '')}${e.inclusionRate4w != null ? ` · 최근 4주 포함률 ${esc(e.inclusionRate4w)}%` : ''}</span>
                  </div>
                  <div class="search-hit-links">
                    <a href="/b/${encodeURIComponent(e.slug || e.id)}">4주 도전 →</a>
                    <a class="r-ext" href="${esc(e.genrankUrl)}" target="_blank" rel="noopener noreferrer">GenRank ↗</a>
                  </div>
                </li>
              `).join('')}
            </ul>
          </div>
        `);
      }

      if (cats.length > 0) {
        parts.push(`
          <div>
            <h3 class="search-group-title">전국 업종 장부 (${cats.length}건)</h3>
            <ul class="search-hit-list">
              ${cats.slice(0, 5).map((c) => `
                <li>
                  <div class="search-hit-main">
                    <a href="/c/${encodeURIComponent(c.key)}">${esc(c.name)}</a>
                    <span class="search-hit-sub">${esc(c.subtitle || '')}</span>
                  </div>
                  <div class="search-hit-links">
                    <a href="/c/${encodeURIComponent(c.key)}">업종 열기 →</a>
                    <a class="r-ext" href="${esc(c.genrankUrl)}" target="_blank" rel="noopener noreferrer">GenRank ↗</a>
                  </div>
                </li>
              `).join('')}
            </ul>
          </div>
        `);
      }

      resultsBox.innerHTML = parts.join('');
      resultsBox.classList.remove('hidden');
    } catch {
      showFeedback('네트워크 연결이 불안정하거나 응답이 지연되었습니다. 잠시 후 다시 시도해 주세요.', true);
    }
  }

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    runSearch(input.value);
  });

  const initialQ = new URLSearchParams(window.location.search).get('q');
  if (initialQ) {
    input.value = initialQ;
    runSearch(initialQ);
  }
}

// ==================== 3. 동네 가게 경영 타이쿤 엔진 ====================
function buildChannelDefs(isRegional) {
  if (isRegional) {
    return {
      blog: {
        id: 'blog',
        tabLabel: '1.블로그',
        title: '네이버 블로그 체험단·방문 후기',
        cost: 300,
        primarySurface: 'naver_ai',
        secondarySurface: 'gemini',
        primaryLabel: '네이버 AI',
        secondaryLabel: 'Gemini',
        primaryBase: 14,
        secondaryBase: 6,
        shield: false,
      },
      official: {
        id: 'official',
        tabLabel: '2.플레이스',
        title: '네이버 지도·플레이스·가게 정보 정비',
        cost: 350,
        primarySurface: 'naver_ai',
        secondarySurface: 'chatgpt',
        primaryLabel: '네이버 AI',
        secondaryLabel: 'ChatGPT',
        primaryBase: 12,
        secondaryBase: 9,
        shield: true,
      },
      youtube: {
        id: 'youtube',
        tabLabel: '3.유튜브·앱',
        title: '유튜브 숏폼·맛집/리뷰앱 등록',
        cost: 400,
        primarySurface: 'chatgpt',
        secondarySurface: 'gemini',
        primaryLabel: 'ChatGPT',
        secondaryLabel: 'Gemini',
        primaryBase: 14,
        secondaryBase: 9,
        shield: false,
      },
      community: {
        id: 'community',
        tabLabel: '4.동네입소문',
        title: '동네 카페·커뮤니티 단골 후기 확산',
        cost: 250,
        primarySurface: 'claude',
        secondarySurface: 'naver_ai',
        primaryLabel: 'Claude',
        secondaryLabel: '네이버 AI',
        primaryBase: 14,
        secondaryBase: 5,
        shield: false,
      },
    };
  }

  return {
    blog: {
      id: 'blog',
      tabLabel: '1.블로그',
      title: '네이버 블로그 체험단·리뷰 배포',
      cost: 300,
      primarySurface: 'naver_ai',
      secondarySurface: 'gemini',
      primaryLabel: '네이버 AI',
      secondaryLabel: 'Gemini',
      primaryBase: 14,
      secondaryBase: 5,
      shield: false,
    },
    official: {
      id: 'official',
      tabLabel: '2.공식홈',
      title: '공식홈 구조화 SEO·FAQ 정비',
      cost: 350,
      primarySurface: 'chatgpt',
      secondarySurface: 'claude',
      primaryLabel: 'ChatGPT',
      secondaryLabel: 'Claude',
      primaryBase: 13,
      secondaryBase: 7,
      shield: true,
    },
    youtube: {
      id: 'youtube',
      tabLabel: '3.유튜브',
      title: '유튜브 비교 리뷰·숏폼 제작',
      cost: 400,
      primarySurface: 'gemini',
      secondarySurface: 'chatgpt',
      primaryLabel: 'Gemini',
      secondaryLabel: 'ChatGPT',
      primaryBase: 15,
      secondaryBase: 7,
      shield: false,
    },
    community: {
      id: 'community',
      tabLabel: '4.커뮤니티',
      title: '커뮤니티 실사용 후기·Q&A 확산',
      cost: 250,
      primarySurface: 'claude',
      secondarySurface: 'naver_ai',
      primaryLabel: 'Claude',
      secondaryLabel: '네이버 AI',
      primaryBase: 13,
      secondaryBase: 5,
      shield: false,
    },
  };
}

const SURFACE_ORDER = [
  { id: 'chatgpt', name: 'ChatGPT', defaultWeight: 0.18 },
  { id: 'naver_ai', name: '네이버 AI', defaultWeight: 0.44 },
  { id: 'gemini', name: 'Gemini', defaultWeight: 0.25 },
  { id: 'claude', name: 'Claude', defaultWeight: 0.13 },
];

function buildTutorialSteps(isRegional) {
  if (isRegional) {
    return [
      {
        badge: '초보 사장님 안내 1/4 · 홍보안 고르기',
        text: '개업 축하하네! 옆집 장사 선배야. 위 코르크보드의 4개 AI 추천 점수를 올려서 4주 안에 우리 동네 1등 가게를 만들면 성공이지. 먼저 아래 [1.블로그] 탭을 눌러 홍보안을 살펴보게.',
        goal: '목표 1: 아래 [1.블로그] 탭 누르기',
        targetSelector: '.prop-tab[data-channel="blog"]',
        activePanels: ['folder-panel'],
      },
      {
        badge: '초보 사장님 안내 2/4 · 첫 홍보 집행하기',
        text: '우리 동네에서 AI가 실제로 많이 참고하는 출처일수록 효과가 쑥쑥 오르네! 이제 오른쪽 [홍보 집행] 도장을 쾅 찍어 첫 홍보를 시작해 보게.',
        goal: '목표 2: [홍보 집행] 도장 버튼 누르기',
        targetSelector: '#btn-stamp-approve',
        activePanels: ['folder-panel', 'corkboard-stage'],
      },
      {
        badge: '초보 사장님 안내 3/4 · 단골·지인 협찬 전화',
        text: '방금 점수가 오르고 전표가 날아간 것 봤지? 장사 자금이 빠듯하거나 단골 신뢰가 떨어질 땐 오른쪽 [빨간 전화기]로 협찬 자금 250만원과 신뢰 +1을 챙길 수 있네.',
        goal: '목표 3: [단골·지인 협찬 전화] 누르기',
        targetSelector: '#btn-phone-pitch',
        activePanels: ['props-col'],
      },
      {
        badge: '초보 사장님 안내 4/4 · 탁상 달력 찢고 2주차로',
        text: '이번 주 홍보 2회를 모두 썼네! 이제 아래 [탁상 달력]을 눌러 1주차 영업을 마감하면, 옆 블록 경쟁 가게의 반격을 확인하고 2주차가 열리네.',
        goal: '목표 4: [탁상 달력] 눌러 1주차 마감하기',
        targetSelector: '#btn-calendar-end',
        activePanels: ['props-col', 'ledger-panel'],
      },
    ];
  }
  return [
    {
      badge: '신입 OJT 1/4 · 기획안 서류철 확인',
      text: '위 코르크보드의 4개 AI 점수를 끌어올려 4주 안에 1위를 만들면 성공이야. 먼저 아래 마닐라 서류철에서 [1.블로그] 탭을 눌러 살펴보게.',
      goal: '목표 1: 아래 [1.블로그] 탭 누르기',
      targetSelector: '.prop-tab[data-channel="blog"]',
      activePanels: ['folder-panel'],
    },
    {
      badge: '신입 OJT 2/4 · 첫 결재 도장 찍기',
      text: '실측 출처 비중이 높을수록 효과가 커지지. 이제 [홍보 집행] 도장을 찍어 첫 캠페인을 집행해 보게.',
      goal: '목표 2: [홍보 집행] 버튼 누르기',
      targetSelector: '#btn-stamp-approve',
      activePanels: ['folder-panel', 'corkboard-stage'],
    },
    {
      badge: '신입 OJT 3/4 · 긴급 예산 전화',
      text: '예산이 빠듯하거나 신뢰가 떨어질 땐 오른쪽 [빨간 전화기]로 추가 자금 250만원과 신뢰 +1을 확보할 수 있네.',
      goal: '목표 3: [긴급 예산 전화] 누르기',
      targetSelector: '#btn-phone-pitch',
      activePanels: ['props-col'],
    },
    {
      badge: '신입 OJT 4/4 · 탁상 달력 찢고 2주차로',
      text: '이번 주 횟수를 모두 썼네! 이제 아래 [탁상 달력]을 눌러 1주차를 마감하고 2주차를 열어보게.',
      goal: '목표 4: [탁상 달력] 눌러 1주차 마감하기',
      targetSelector: '#btn-calendar-end',
      activePanels: ['props-col', 'ledger-panel'],
    },
  ];
}

class EuljiroTycoon {
  constructor(boot) {
    this.deck = boot.deck;
    this.isRegional = Boolean(boot.deck?.isRegional);
    this.channels = buildChannelDefs(this.isRegional);
    this.ojtSteps = buildTutorialSteps(this.isRegional);
    this.initialClientId = boot.initialClientId;
    this.autoTutorial = Boolean(boot.autoTutorial);
    this.selectedChannel = 'blog';
    this.modalClientId = null;
    this.tutorialActive = false;
    this.tutorialStep = 0;

    this.el = {
      hudClient: document.getElementById('hud-client-label'),
      hudWeek: document.getElementById('hud-week'),
      hudAp: document.getElementById('hud-ap'),
      hudBudget: document.getElementById('hud-budget'),
      hudTrust: document.getElementById('hud-trust'),
      btnTutReopen: document.getElementById('btn-tut-reopen'),
      btnSound: document.getElementById('btn-sound-toggle'),
      btnReset: document.getElementById('btn-reset-match'),
      corkStage: document.getElementById('corkboard-stage'),
      stickyRow: document.getElementById('sticky-notes-row'),
      stampFx: document.getElementById('stamp-fx-layer'),
      clientPortraitFrame: document.getElementById('client-portrait-frame'),
      clientPortraitImg: document.getElementById('client-portrait-img'),
      clientPortraitLabel: document.getElementById('client-portrait-label'),
      ticker: document.getElementById('desk-ticker'),
      ledgerPanel: document.getElementById('ledger-panel'),
      rankList: document.getElementById('rank-ledger-list'),
      folderPanel: document.getElementById('folder-panel'),
      propTitle: document.getElementById('prop-title'),
      propMeta: document.getElementById('prop-meta'),
      propBody: document.getElementById('prop-body'),
      btnStamp: document.getElementById('btn-stamp-approve'),
      btnStampText: document.getElementById('btn-stamp-text'),
      propsCol: document.getElementById('props-col'),
      btnPhone: document.getElementById('btn-phone-pitch'),
      btnCalendar: document.getElementById('btn-calendar-end'),
      btnCalendarText: document.getElementById('btn-calendar-text'),
      myShopForm: document.getElementById('my-shop-form'),
      myShopInput: document.getElementById('my-shop-input'),
      // Client Card Modal
      ccModal: document.getElementById('client-card-modal'),
      ccRank: document.getElementById('cc-rank'),
      ccDiff: document.getElementById('cc-diff'),
      ccName: document.getElementById('cc-name'),
      ccMeta: document.getElementById('cc-meta'),
      ccBars: document.getElementById('cc-bars'),
      ccIntel: document.getElementById('cc-intel'),
      btnCcStart: document.getElementById('btn-cc-start'),
      btnCcPage: document.getElementById('btn-cc-page'),
      btnCcGenrank: document.getElementById('btn-cc-genrank'),
      btnCcClose: document.getElementById('btn-cc-close'),
      // Tutorial Modal
      tutModal: document.getElementById('tutorial-modal'),
      tutBadge: document.getElementById('tut-badge'),
      tutText: document.getElementById('tut-text'),
      tutGoal: document.getElementById('tut-goal'),
      tutStepActions: document.getElementById('tut-step-actions'),
      tutDoneActions: document.getElementById('tut-done-actions'),
      btnTutOk: document.getElementById('btn-tut-ok'),
      btnTutSkip: document.getElementById('btn-tut-skip'),
      btnTutKeep: document.getElementById('btn-tut-keep'),
      btnTutPick: document.getElementById('btn-tut-pick'),
      btnLaunchOjt: document.getElementById('btn-launch-ojt'),
      // Ending Modal
      endModal: document.getElementById('ending-modal'),
      endSeal: document.getElementById('end-seal-img'),
      endGrade: document.getElementById('end-grade'),
      endTitle: document.getElementById('end-title'),
      endSummary: document.getElementById('end-summary'),
      endReport: document.getElementById('end-report'),
      btnEndCopy: document.getElementById('btn-end-copy'),
      btnEndRetry: document.getElementById('btn-end-retry'),
      btnEndGenrank: document.getElementById('btn-end-genrank'),
    };

    this.bindEvents();
    this.startMatch(this.initialClientId);

    if (this.autoTutorial) {
      let seen = false;
      try {
        seen = window.localStorage.getItem('local_shop_ojt_seen_v1') === '1';
      } catch {
        seen = false;
      }
      if (!seen) {
        this.startTutorial();
      }
    }
  }

  getWeights() {
    const map = {};
    let total = 0;
    for (const s of SURFACE_ORDER) {
      const m = (this.deck.models || []).find((x) => x.id === s.id);
      const rawW = m && typeof m.weight === 'number' && m.weight > 0 ? m.weight : s.defaultWeight;
      const w = rawW > 1 ? rawW / 100 : rawW;
      map[s.id] = w;
      total += w;
    }
    return { map, total: total || 1 };
  }

  computeWeightedScore(surfaceScores) {
    const { map, total } = this.getWeights();
    let acc = 0;
    for (const s of SURFACE_ORDER) {
      acc += Number(surfaceScores[s.id] ?? 50) * (map[s.id] / total);
    }
    return Number(acc.toFixed(1));
  }

  getCitationInfo(channelId) {
    const found = (this.deck.citations || []).find((c) => c.id === channelId);
    return found || { id: channelId, name: this.channels[channelId]?.title || '', domain: '', share: 24 };
  }

  findCoMentionRival(clientId) {
    const edges = (this.deck.coMentions || []).filter(
      (ed) => String(ed.source) === String(clientId) || String(ed.target) === String(clientId)
    );
    edges.sort((a, b) => Number(b.weight || 0) - Number(a.weight || 0));
    if (edges.length > 0) {
      const rivalId = String(edges[0].source) === String(clientId) ? String(edges[0].target) : String(edges[0].source);
      const ent = this.state.entities.find((e) => String(e.id) === rivalId);
      if (ent) return ent;
    }
    return this.state.entities.find((e) => String(e.id) !== String(clientId) && !e.isNewShop) || this.state.entities[0];
  }

  startMatch(clientId) {
    const clonedEntities = (this.deck.entities || []).map((e) => {
      const ss = {
        chatgpt: Number(e.surfaceScores?.chatgpt ?? 45),
        naver_ai: Number(e.surfaceScores?.naver_ai ?? 48),
        gemini: Number(e.surfaceScores?.gemini ?? 42),
        claude: Number(e.surfaceScores?.claude ?? 40),
      };
      return {
        ...e,
        surfaceScores: ss,
        score: Number(e.score ?? this.computeWeightedScore(ss)),
      };
    });

    const chosen =
      clonedEntities.find((e) => String(e.id) === String(clientId) || String(e.slug) === String(clientId)) ||
      clonedEntities.find((e) => e.isNewShop) ||
      clonedEntities[Math.min(3, Math.max(0, clonedEntities.length - 1))] ||
      clonedEntities[0];

    const baseWeighted = this.computeWeightedScore(chosen.surfaceScores);
    const scoreOffset = Number((chosen.score - baseWeighted).toFixed(1));

    this.state = {
      clientId: chosen.id,
      startRank: chosen.rank,
      startScore: chosen.score,
      scoreOffset,
      week: 1,
      maxWeeks: 4,
      ap: 2,
      maxAp: 2,
      budget: 1200,
      trust: 3,
      maxTrust: 3,
      officialShield: false,
      finished: false,
      channelCounts: { blog: 0, official: 0, youtube: 0, community: 0 },
      logs: [],
      entities: clonedEntities,
    };

    this.selectedChannel = 'blog';
    this.reRank();
    this.closeModal(this.el.endModal);
    this.updateBrandPillsSelection();
    this.renderAll();

    const updatedClient = this.getClient();
    if (updatedClient.rank === 1) {
      const second = this.state.entities[1];
      this.setTicker(
        `[1위 수성전] ${updatedClient.name} 현재 1위 — 2위 ${second?.name || '경쟁 가게'}의 추격을 막아 4주 내내 1위를 지켜내세요.`
      );
    } else {
      const prefix = this.isRegional ? '[개업 시작]' : '[계약 시작]';
      this.setTicker(
        `${prefix} ${updatedClient.name} 현재 ${updatedClient.rank}위 — 4주 안에 ${this.deck.category.name} 1위 ${this.state.entities[0]?.name || ''}를 넘어보세요.`
      );
    }
  }

  getClient() {
    return this.state.entities.find((e) => String(e.id) === String(this.state.clientId)) || this.state.entities[0];
  }

  reRank() {
    this.state.entities.sort((a, b) => b.score - a.score);
    this.state.entities.forEach((e, idx) => {
      e.rank = idx + 1;
    });
  }

  bindEvents() {
    // 내 가게 상호명 즉시 개업 폼
    this.el.myShopForm?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const raw = (this.el.myShopInput?.value || '').trim();
      const myShop = (this.deck.entities || []).find((e) => e.id === '__my_shop__');
      if (!myShop) return;
      if (raw.length > 0) {
        myShop.name = raw.slice(0, 24);
      }
      const myBtn = document.querySelector('.brand-trigger[data-entity-id="__my_shop__"]');
      if (myBtn) {
        myBtn.textContent = `${myShop.name} (내 신규 가게)`;
      }
      sfx.stamp();
      this.startMatch('__my_shop__');
      document.getElementById('tycoon-desk')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // 가게/브랜드 이름표 클릭 -> 상세 카드 팝업
    document.querySelectorAll('.brand-trigger').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.click();
        this.openClientCard(btn.dataset.entityId);
      });
    });

    this.el.btnCcClose?.addEventListener('click', () => {
      sfx.click();
      this.closeModal(this.el.ccModal);
    });
    this.el.ccModal?.addEventListener('click', (ev) => {
      if (ev.target === this.el.ccModal) this.closeModal(this.el.ccModal);
    });
    this.el.btnCcStart?.addEventListener('click', () => {
      if (!this.modalClientId) return;
      sfx.stamp();
      this.startMatch(this.modalClientId);
      this.closeModal(this.el.ccModal);
      document.getElementById('tycoon-desk')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // 서류철 4개 홍보 탭
    document.querySelectorAll('.prop-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        sfx.click();
        this.selectedChannel = tab.dataset.channel || 'blog';
        this.renderProposal();
        if (this.tutorialActive && this.tutorialStep === 0 && this.selectedChannel === 'blog') {
          this.advanceTutorialAfterDelay(260);
        }
      });
    });

    this.el.btnStamp?.addEventListener('click', () => this.executeProposal());
    this.el.btnPhone?.addEventListener('click', () => this.executePhonePitch());
    this.el.btnCalendar?.addEventListener('click', () => this.endWeek());

    this.el.btnSound?.addEventListener('click', () => {
      sfx.muted = !sfx.muted;
      this.el.btnSound.textContent = sfx.muted ? '소리 꺼짐' : '소리 켜짐';
      if (!sfx.muted) sfx.click();
    });
    this.el.btnReset?.addEventListener('click', () => {
      sfx.click();
      this.startMatch(this.state.clientId);
    });

    this.el.btnLaunchOjt?.addEventListener('click', () => {
      sfx.click();
      this.startMatch(this.state.clientId);
      document.getElementById('tycoon-desk')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      this.startTutorial();
    });
    this.el.btnTutReopen?.addEventListener('click', () => {
      sfx.click();
      this.openTutorialModal();
    });
    this.el.btnTutOk?.addEventListener('click', () => {
      sfx.click();
      this.closeModal(this.el.tutModal);
      this.applyTutorialSpotlight();
    });
    this.el.btnTutSkip?.addEventListener('click', () => {
      sfx.click();
      this.stopTutorial();
    });
    this.el.btnTutKeep?.addEventListener('click', () => {
      sfx.click();
      this.stopTutorial();
    });
    this.el.btnTutPick?.addEventListener('click', () => {
      sfx.click();
      this.stopTutorial();
      document.getElementById('lobby-brand-list')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    this.el.btnEndRetry?.addEventListener('click', () => {
      sfx.click();
      this.startMatch(this.state.clientId);
    });
    this.el.btnEndCopy?.addEventListener('click', async () => {
      const text = this.el.endReport?.textContent || '';
      try {
        await navigator.clipboard.writeText(text);
        sfx.rankUp();
        this.el.btnEndCopy.textContent = '복사 완료!';
        setTimeout(() => {
          this.el.btnEndCopy.textContent = '결산서 복사';
        }, 1800);
      } catch {
        this.el.btnEndCopy.textContent = '직접 드래그 복사';
      }
    });
  }

  openClientCard(entityId) {
    const ent = (this.deck.entities || []).find((e) => String(e.id) === String(entityId));
    if (!ent || !this.el.ccModal) return;

    this.modalClientId = ent.id;
    const leader = this.deck.entities[0];
    const gap = Math.max(0, Number(((leader?.score || 80) - ent.score).toFixed(1)));
    const diff = gap >= 22 ? '최상 (대역전 도전)' : gap >= 12 ? '어려움' : '보통';
    const rival = this.findCoMentionRival(ent.id);
    const topCite = [...(this.deck.citations || [])].sort((a, b) => (b.share || 0) - (a.share || 0))[0];

    this.el.ccRank.textContent = ent.isNewShop
      ? `신규 개업 (${ent.rank}위 출발) · ${this.deck.editionWeek} 주차`
      : `현재 ${ent.rank}위 · ${this.deck.editionWeek} 주차 실측`;
    this.el.ccDiff.textContent = `난이도: ${diff}`;
    this.el.ccName.textContent = ent.name;
    this.el.ccMeta.textContent = `종합 ${ent.score}점 · 1위 ${leader?.name || ''}와 격차 -${gap}점`;

    this.el.ccBars.innerHTML = SURFACE_ORDER.map((s) => {
      const val = ent.surfaceScores?.[s.id] ?? 45;
      return `
        <div class="cc-bar-row">
          <span>${s.name}</span>
          <div class="note-bar"><div class="note-bar-fill fill-${s.id}" style="width:${val}%"></div></div>
          <strong>${val}점</strong>
        </div>
      `;
    }).join('');

    this.el.ccIntel.innerHTML = `
      <strong>동네 상권 메모:</strong>
      가장 견제해야 할 경쟁 가게는 <strong>${rival?.name || '선두 가게'}</strong>이며,
      이 동네에서 AI가 가장 많이 참고한 출처는 <strong>${topCite?.name || '네이버 블로그'} (${topCite?.share || 34}%)</strong>입니다.
    `;

    if (ent.isNewShop) {
      this.el.btnCcPage?.classList.add('hidden');
    } else {
      this.el.btnCcPage?.classList.remove('hidden');
      this.el.btnCcPage.href = `/b/${encodeURIComponent(ent.slug || ent.id)}`;
    }
    this.el.btnCcGenrank.href = ent.genrankUrl || this.deck.category.genrankUrl;
    this.openModal(this.el.ccModal);
  }

  executeProposal() {
    if (this.state.finished) return;
    const ch = this.channels[this.selectedChannel];
    if (!ch) return;

    if (this.state.ap <= 0) {
      sfx.rival();
      this.setTicker('이번 주 홍보 횟수를 모두 썼습니다. 오른쪽 [탁상 달력]을 눌러 다음 주로 넘어가세요.', 'alert');
      return;
    }
    if (this.state.budget < ch.cost) {
      sfx.rival();
      this.setTicker(`자금이 부족합니다 (필요 ${ch.cost}만원). [빨간 전화기]로 +250만원을 확보해 보세요.`, 'alert');
      return;
    }

    const client = this.getClient();
    const prevRank = client.rank;
    const cite = this.getCitationInfo(ch.id);
    const shareMul = Math.max(0.7, Math.min(1.65, Number(cite.share || 24) / 24));

    const pGain = Math.max(5, Math.round(ch.primaryBase * shareMul));
    const sGain = Math.max(3, Math.round(ch.secondaryBase * shareMul));

    client.surfaceScores[ch.primarySurface] = Math.min(99, client.surfaceScores[ch.primarySurface] + pGain);
    client.surfaceScores[ch.secondarySurface] = Math.min(99, client.surfaceScores[ch.secondarySurface] + sGain);

    const newScore = Number(Math.min(99.5, this.computeWeightedScore(client.surfaceScores) + this.state.scoreOffset).toFixed(1));
    const scoreDelta = Number((newScore - client.score).toFixed(1));
    client.score = newScore;

    this.state.budget -= ch.cost;
    this.state.ap -= 1;
    this.state.channelCounts[ch.id] += 1;
    if (ch.shield) this.state.officialShield = true;

    this.reRank();
    const rankImproved = client.rank < prevRank;

    sfx.stamp();
    sfx.memo();
    if (rankImproved) {
      setTimeout(() => sfx.rankUp(), 160);
    }

    this.playStampAndMemoFx([
      { surface: ch.primarySurface, delta: pGain },
      { surface: ch.secondarySurface, delta: sGain },
    ]);

    this.state.logs.push(`${this.state.week}주차 [${ch.tabLabel}] (-${ch.cost}만) -> ${ch.primaryLabel} +${pGain}, ${ch.secondaryLabel} +${sGain} (종합 +${scoreDelta})`);
    this.renderAll();

    const rankMsg = rankImproved
      ? ` 순위 급상승! ${prevRank}위 -> ${client.rank}위!`
      : ` (현재 ${client.rank}위, 종합 ${client.score}점)`;
    const shieldMsg = ch.shield ? ' 이번 주 경쟁 가게 견제 방어 확보!' : '';
    this.setTicker(`[홍보 집행] ${ch.title}: ${ch.primaryLabel} +${pGain}, ${ch.secondaryLabel} +${sGain}.${rankMsg}${shieldMsg}`, 'good');

    if (this.tutorialActive && this.tutorialStep === 1) {
      this.advanceTutorialAfterDelay(680);
    }
  }

  executePhonePitch() {
    if (this.state.finished) return;
    if (this.state.ap <= 0) {
      sfx.rival();
      this.setTicker('이번 주 홍보 횟수가 남지 않았습니다. [탁상 달력]을 눌러 다음 주를 열어주세요.', 'alert');
      return;
    }

    this.state.ap -= 1;
    this.state.budget += 250;
    const prevTrust = this.state.trust;
    this.state.trust = Math.min(this.state.maxTrust, this.state.trust + 1);
    const trustNote = this.state.trust > prevTrust ? ' · 단골 신뢰 +1 회복' : ' · 단골 신뢰 최상 유지';

    this.state.logs.push(`${this.state.week}주차 [협찬·지원 전화] 자금 +250만원${trustNote}`);
    sfx.phone();
    this.renderAll();
    const msg = this.isRegional
      ? `[전화 완료] 단골·지인 공동 이벤트로 운영 자금 250만원을 확보했습니다!${trustNote}`
      : `[전화 보고 완료] 고객사 대표가 추가 예산 250만원을 승인했습니다!${trustNote}`;
    this.setTicker(msg, 'good');

    if (this.tutorialActive && this.tutorialStep === 2) {
      this.advanceTutorialAfterDelay(650);
    }
  }

  endWeek() {
    if (this.state.finished) return;
    sfx.calendar();

    const client = this.getClient();
    const rival = this.findCoMentionRival(client.id);

    let eventText = '';
    if (rival && String(rival.id) !== String(client.id)) {
      const rivalBoost = Number((1.3 + this.state.week * 0.4).toFixed(1));
      rival.score = Number(Math.min(97.5, rival.score + rivalBoost).toFixed(1));

      if (this.state.officialShield) {
        eventText = this.isRegional
          ? `[동네 소식] 경쟁 가게 ${rival.name}가 할인 이벤트(+${rivalBoost}점)를 열었지만, 플레이스·가게 정보 정비 덕분에 단골 신뢰를 지켰습니다!`
          : `[주간 팩스] 공언급 경쟁사 ${rival.name}의 역공(+${rivalBoost}점)을 공식홈 SEO 방어로 막아냈습니다!`;
      } else {
        this.state.trust = Math.max(0, this.state.trust - 1);
        eventText = this.isRegional
          ? `[동네 소식] 경쟁 가게 ${rival.name}가 신메뉴·리뷰 이벤트(+${rivalBoost}점)로 치고 올라와 단골 신뢰가 1 하락했습니다! (${this.state.trust}/3)`
          : `[주간 팩스] 공언급 경쟁사 ${rival.name}가 반격(+${rivalBoost}점)해 신뢰가 1 하락했습니다! (${this.state.trust}/3)`;
        setTimeout(() => sfx.rival(), 180);
      }
    }

    this.state.officialShield = false;
    this.reRank();

    if (this.state.trust <= 0) {
      this.state.finished = true;
      this.renderAll();
      this.setTicker(eventText, 'alert');
      this.openEndingModal(true);
      return;
    }

    if (this.state.week >= this.state.maxWeeks) {
      this.state.finished = true;
      this.renderAll();
      this.setTicker(eventText || '4주차 최종 집계가 완료되었습니다!', 'good');
      this.openEndingModal(false);
      return;
    }

    this.state.week += 1;
    this.state.ap = this.state.maxAp;
    this.renderAll();
    this.setTicker(`${eventText} — ${this.state.week}주차 영업이 시작되었습니다 (홍보 2/2).`, this.state.trust <= 1 ? 'alert' : '');

    if (this.tutorialActive && this.tutorialStep === 3) {
      this.advanceTutorialAfterDelay(650);
    }
  }

  playStampAndMemoFx(boosts) {
    if (!this.el.stampFx) return;

    const mark = document.createElement('img');
    mark.src = '/sprites/ink_approved.png';
    mark.alt = '';
    mark.className = 'fx-stamp-mark';
    this.el.stampFx.appendChild(mark);
    setTimeout(() => mark.remove(), 900);

    const offsets = { chatgpt: -150, naver_ai: -55, gemini: 55, claude: 150 };
    boosts.forEach((b, i) => {
      const memo = document.createElement('img');
      memo.src = '/sprites/memo_slip.png';
      memo.alt = '';
      memo.className = 'fx-memo-slip';
      memo.style.setProperty('--dx', `${offsets[b.surface] ?? 0}px`);
      memo.style.setProperty('--dy', `${-135 - i * 16}px`);
      this.el.stampFx.appendChild(memo);
      setTimeout(() => memo.remove(), 680);

      const noteEl = this.el.stickyRow?.querySelector(`.sticky-note[data-surface="${b.surface}"]`);
      if (noteEl) {
        noteEl.classList.add('is-boosted');
        const badge = document.createElement('span');
        badge.className = 'note-delta';
        badge.textContent = `+${b.delta}`;
        noteEl.appendChild(badge);
        setTimeout(() => {
          noteEl.classList.remove('is-boosted');
          badge.remove();
        }, 1120);
      }
    });
  }

  openEndingModal(terminated) {
    const client = this.getClient();
    let grade = 'C';
    let title = '1등까지 조금 부족 — 홍보 채널 재조정 필요';
    let summary = '4주 영업을 마쳤지만 동네 선두권에 조금 못 미쳤습니다. 우리 동네에서 AI가 가장 많이 인용하는 출처에 집중해 보세요.';

    if (terminated) {
      grade = '폐업 위기';
      title = '단골 신뢰 0 — 4주 영업 조기 종료';
      summary = '옆 블록 경쟁 가게의 견제를 막지 못해 단골 신뢰가 바닥났습니다. [2.플레이스] 방어나 [빨간 전화기]로 신뢰를 관리해 보세요.';
      sfx.fail();
    } else if (client.rank === 1) {
      grade = 'S';
      title = `${this.deck.category.name} AI 추천 1등 가게 달성!`;
      summary = `${client.name}가 ${this.state.startRank}위에서 당당히 동네 1위에 올랐습니다! 실제 GenRank.com 지역 출처 비중을 정확히 공략한 결과입니다.`;
      sfx.victory();
    } else if (client.rank <= 2 || client.rank <= this.state.startRank - 2) {
      grade = 'A';
      title = '동네 인기 가게 등극 — 단골 손님 북적!';
      summary = `${client.name}가 ${this.state.startRank}위에서 ${client.rank}위까지 도약했습니다. 1위까지 딱 한 걸음 남았습니다.`;
      sfx.victory();
    } else if (client.rank < this.state.startRank) {
      grade = 'B';
      title = '입소문 시작 — 꾸준한 상승세';
      summary = `${client.name}가 ${this.state.startRank}위에서 ${client.rank}위로 올라섰습니다.`;
      sfx.rankUp();
    } else {
      sfx.fail();
    }

    const usedChannels = Object.entries(this.state.channelCounts)
      .filter(([, cnt]) => cnt > 0)
      .map(([k, cnt]) => `${this.channels[k].tabLabel} ${cnt}회`)
      .join(', ') || '집행 없음';

    const reportText = [
      `[우리 동네 AI 1등 가게 — 4주 영업 결산서]`,
      `상권·업종: ${this.deck.category.name} | 내 가게: ${client.name}`,
      `평가: ${terminated ? '영업 조기 종료' : `${grade}등급`} | 순위: ${this.state.startRank}위 -> ${client.rank}위 (종합 ${this.state.startScore} -> ${client.score}점)`,
      `남은 자금: ${this.state.budget.toLocaleString()}만원 | 단골 신뢰: ${this.state.trust}/3`,
      `집행 홍보: ${usedChannels}`,
      `출처: GenRank.com (${this.deck.editionWeek} 주차 실측) | ${this.deck.category.genrankUrl}`,
    ].join('\n');

    this.el.endSeal.style.display = grade === 'S' || grade === 'A' ? 'inline-block' : 'none';
    this.el.endGrade.textContent = terminated ? '최종 평가: 영업 조기 종료' : `최종 평가: ${grade}등급`;
    this.el.endTitle.textContent = title;
    this.el.endSummary.textContent = summary;
    this.el.endReport.textContent = reportText;
    this.el.btnEndGenrank.href = client.genrankUrl || this.deck.category.genrankUrl;
    this.openModal(this.el.endModal);
  }

  startTutorial() {
    this.tutorialActive = true;
    this.tutorialStep = 0;
    this.el.btnTutReopen?.classList.remove('hidden');
    this.openTutorialModal();
  }

  openTutorialModal() {
    if (!this.tutorialActive || !this.el.tutModal) return;

    if (this.tutorialStep >= this.ojtSteps.length) {
      this.clearTutorialSpotlight();
      this.el.tutBadge.textContent = '초보 사장님 안내 완료 · 1주차 실습 끝!';
      this.el.tutText.textContent =
        '이제 가게 장부의 모든 도구를 익혔네! 이대로 4주 안에 우리 동네 1등 가게를 찍거나, 위에서 내가 사는 다른 동네와 업종을 골라 새롭게 창업해 보게.';
      this.el.tutGoal.textContent = '실습 완료: [1.블로그 확인 -> 홍보 집행 -> 협찬 전화 -> 탁상 달력]';
      this.el.tutStepActions?.classList.add('hidden');
      this.el.tutDoneActions?.classList.remove('hidden');
      this.openModal(this.el.tutModal);
      try {
        window.localStorage.setItem('local_shop_ojt_seen_v1', '1');
      } catch {}
      return;
    }

    const step = this.ojtSteps[this.tutorialStep];
    this.el.tutBadge.textContent = step.badge;
    this.el.tutText.textContent = step.text;
    this.el.tutGoal.textContent = step.goal;
    this.el.tutStepActions?.classList.remove('hidden');
    this.el.tutDoneActions?.classList.add('hidden');
    this.openModal(this.el.tutModal);
  }

  advanceTutorialAfterDelay(ms) {
    this.clearTutorialSpotlight();
    this.tutorialStep += 1;
    setTimeout(() => {
      if (this.tutorialActive) {
        this.openTutorialModal();
      }
    }, ms);
  }

  applyTutorialSpotlight() {
    this.clearTutorialSpotlight();
    if (!this.tutorialActive || this.tutorialStep >= this.ojtSteps.length) return;
    const step = this.ojtSteps[this.tutorialStep];

    const panelIds = ['corkboard-stage', 'ledger-panel', 'folder-panel', 'props-col'];
    panelIds.forEach((id) => {
      const node = document.getElementById(id);
      if (node && !step.activePanels.includes(id)) {
        node.classList.add('is-dimmed');
      }
    });

    const target = document.querySelector(step.targetSelector);
    if (target) {
      target.classList.add('is-tut-target');
    }
  }

  clearTutorialSpotlight() {
    document.querySelectorAll('.is-dimmed').forEach((n) => n.classList.remove('is-dimmed'));
    document.querySelectorAll('.is-tut-target').forEach((n) => n.classList.remove('is-tut-target'));
  }

  stopTutorial() {
    this.tutorialActive = false;
    this.clearTutorialSpotlight();
    this.closeModal(this.el.tutModal);
    this.el.btnTutReopen?.classList.add('hidden');
    try {
      window.localStorage.setItem('local_shop_ojt_seen_v1', '1');
    } catch {}
  }

  renderAll() {
    const client = this.getClient();

    if (this.el.hudClient) {
      this.el.hudClient.textContent = `[${this.deck.category.name}] ${client.name} (현재 ${client.rank}위)`;
    }
    if (this.el.hudWeek) this.el.hudWeek.textContent = `${this.state.week}/${this.state.maxWeeks}주차`;
    if (this.el.hudAp) this.el.hudAp.textContent = `${this.isRegional ? '홍보' : '결재'} ${this.state.ap}/${this.state.maxAp}`;
    if (this.el.hudBudget) {
      this.el.hudBudget.textContent = `${this.isRegional ? '자금' : '예산'} ${this.state.budget.toLocaleString()}만원`;
      this.el.hudBudget.classList.toggle('is-warn', this.state.budget < 300);
    }
    if (this.el.hudTrust) {
      this.el.hudTrust.textContent = `${this.isRegional ? '단골 신뢰' : '신뢰'} ${this.state.trust}/${this.state.maxTrust}`;
      this.el.hudTrust.classList.toggle('is-warn', this.state.trust <= 1);
    }

    if (this.el.clientPortraitImg) {
      const stressed = this.state.trust <= 1;
      this.el.clientPortraitImg.src = stressed ? '/sprites/portrait_client_warn.png' : '/sprites/portrait_client_ok.png';
      this.el.clientPortraitFrame?.classList.toggle('is-warn', stressed);
      if (this.el.clientPortraitLabel) {
        this.el.clientPortraitLabel.textContent = this.isRegional
          ? (stressed ? '단골 (발길 뚝)' : '동네 단골 손님')
          : (stressed ? '대표 (불만족)' : '클라이언트 대표');
      }
    }

    const { map } = this.getWeights();
    SURFACE_ORDER.forEach((s) => {
      const note = this.el.stickyRow?.querySelector(`.sticky-note[data-surface="${s.id}"]`);
      if (!note) return;
      const val = Math.round(client.surfaceScores[s.id] ?? 45);
      const pctLabel = Math.round((map[s.id] || s.defaultWeight) * 100);
      const wSpan = note.querySelector('.note-head span');
      const scoreEl = note.querySelector('.note-score');
      const fillEl = note.querySelector('.note-bar-fill');
      if (wSpan) wSpan.textContent = `비중 ${pctLabel}%`;
      if (scoreEl) scoreEl.textContent = String(val);
      if (fillEl) fillEl.style.width = `${Math.max(4, Math.min(100, val))}%`;
    });

    if (this.el.rankList) {
      const top5 = this.state.entities.slice(0, 5);
      const visible = top5.some((e) => String(e.id) === String(client.id)) ? top5 : [...top5, client];
      this.el.rankList.innerHTML = visible
        .map((e) => {
          const isMine = String(e.id) === String(client.id);
          const safeName = String(e.name).replaceAll('&', '&amp;').replaceAll('<', '&lt;');
          const nameNode = e.isNewShop
            ? `<span>${safeName}</span>`
            : `<a href="/b/${encodeURIComponent(e.slug || e.id)}">${safeName}</a>`;
          const mineTag = isMine ? `<em class="tag-mine">${this.isRegional ? '[내 가게]' : '[내 담당]'}</em>` : '';
          return `
            <li class="rank-row ${isMine ? 'is-client' : ''}">
              <span class="r-pos">${e.rank}위</span>
              <span class="r-name">${nameNode}${mineTag}</span>
              <a class="r-ext" href="${e.genrankUrl || this.deck.category.genrankUrl}" target="_blank" rel="noopener noreferrer" title="GenRank.com 원본 페이지">원본↗</a>
              <strong class="r-score">${Number(e.score).toFixed(1)}점</strong>
            </li>
          `;
        })
        .join('');
    }

    this.renderProposal();
    this.renderPropsButtons();
  }

  renderProposal() {
    const ch = this.channels[this.selectedChannel] || this.channels.blog;
    const cite = this.getCitationInfo(ch.id);
    const shareMul = Math.max(0.7, Math.min(1.65, Number(cite.share || 24) / 24));
    const estPrimary = Math.max(5, Math.round(ch.primaryBase * shareMul));
    const estSecondary = Math.max(3, Math.round(ch.secondaryBase * shareMul));

    document.querySelectorAll('.prop-tab').forEach((tab) => {
      const active = tab.dataset.channel === ch.id;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    if (this.el.propTitle) this.el.propTitle.textContent = `[홍보안] ${ch.title}`;
    if (this.el.propMeta) {
      this.el.propMeta.textContent = `비용 ${ch.cost}만원 · 실측 출처 비중 ${cite.share}% · 예상 ${ch.primaryLabel} +${estPrimary}, ${ch.secondaryLabel} +${estSecondary}`;
    }
    if (this.el.propBody) {
      const shieldNote = ch.shield ? ' + 이번 주 경쟁 가게 견제 시 단골 신뢰 방어.' : '.';
      const domainNote = cite.domain ? ` (${cite.domain} 중심)` : '';
      this.el.propBody.textContent = `[${this.deck.category.name}] 실측 인용 비중 ${cite.share}%${domainNote}을 반영해 ${ch.primaryLabel}와 ${ch.secondaryLabel} 추천 점수를 끌어올립니다${shieldNote}`;
    }
    if (this.el.btnStampText) {
      this.el.btnStampText.innerHTML = `${this.isRegional ? '홍보 집행' : '결재 도장'}<br />(${ch.cost}만원)`;
    }
    if (this.el.btnStamp) {
      this.el.btnStamp.disabled = this.state.finished || this.state.ap <= 0 || this.state.budget < ch.cost;
    }
  }

  renderPropsButtons() {
    if (this.el.btnPhone) {
      this.el.btnPhone.disabled = this.state.finished || this.state.ap <= 0;
    }
    if (this.el.btnCalendar && this.el.btnCalendarText) {
      this.el.btnCalendar.disabled = this.state.finished;
      const ready = this.state.ap === 0;
      this.el.btnCalendar.classList.toggle('is-ready', ready);
      const actionTitle =
        this.state.week >= this.state.maxWeeks
          ? '4주차 최종 결산'
          : ready
            ? `${this.state.week}주차 마감 -> ${this.state.week + 1}주차`
            : `${this.state.week}주차 영업 마감`;
      const subText = ready ? '이번 주 홍보 완료 · 달력 찢기' : `홍보 ${this.state.ap}회 남음 · 달력 찢기`;
      this.el.btnCalendarText.innerHTML = `<strong>${actionTitle}</strong><small>${subText}</small>`;
    }
  }

  updateBrandPillsSelection() {
    document.querySelectorAll('.brand-trigger').forEach((btn) => {
      btn.classList.toggle('is-selected', String(btn.dataset.entityId) === String(this.state.clientId));
    });
  }

  setTicker(text, tone = '') {
    if (!this.el.ticker) return;
    this.el.ticker.textContent = text;
    this.el.ticker.classList.remove('is-alert', 'is-good');
    if (tone === 'alert') this.el.ticker.classList.add('is-alert');
    if (tone === 'good') this.el.ticker.classList.add('is-good');
  }

  openModal(el) {
    el?.classList.remove('hidden');
  }

  closeModal(el) {
    el?.classList.add('hidden');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initGlobalSearch();
  if (window.__EULJIRO_BOOT__ && window.__EULJIRO_BOOT__.deck) {
    window.__EULJIRO_APP__ = new EuljiroTycoon(window.__EULJIRO_BOOT__);
  }
});
