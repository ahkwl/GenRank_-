import {
  MAX_CARDS_PER_LANE,
  createMatchState,
  evaluateLaneSide,
  findCoMentionPair,
  getTierGrade,
  playPlayerCard,
  previewCardDelta,
  resolveTurn,
  undoLastPlay,
} from './game-engine.js';
import { sound } from './sound.js';

const dom = {
  lobbyView: document.getElementById('lobby-view'),
  battleView: document.getElementById('battle-view'),
  hudCategoryPill: document.getElementById('hud-category-pill'),
  hudWeekPill: document.getElementById('hud-week-pill'),
  hudModeBadge: document.getElementById('hud-mode-badge'),
  hudBattleCenter: document.getElementById('hud-battle-center'),
  hudTurnVal: document.getElementById('hud-turn-val'),
  hudEnergyVal: document.getElementById('hud-energy-val'),
  btnHome: document.getElementById('btn-home'),
  btnBlindToggle: document.getElementById('btn-blind-toggle'),
  btnHelp: document.getElementById('btn-help'),
  btnMute: document.getElementById('btn-mute'),
  categorySearch: document.getElementById('category-search'),
  lobbyBlindCheckbox: document.getElementById('lobby-blind-checkbox'),
  categoryGrid: document.getElementById('category-grid'),
  lobbyError: document.getElementById('lobby-error'),
  lanesGrid: document.getElementById('lanes-grid'),
  playerHand: document.getElementById('player-hand'),
  handCount: document.getElementById('hand-count'),
  deckCount: document.getElementById('deck-count'),
  comboHintPill: document.getElementById('combo-hint-pill'),
  battleStatusText: document.getElementById('battle-status-text'),
  btnUndo: document.getElementById('btn-undo'),
  btnEndTurn: document.getElementById('btn-end-turn'),
  btnShowLog: document.getElementById('btn-show-log'),
  footerWeek: document.getElementById('footer-week'),
  footerApiNote: document.getElementById('footer-api-note'),
  toastContainer: document.getElementById('toast-container'),
  resultModal: document.getElementById('result-modal'),
  resultBadge: document.getElementById('result-badge'),
  resultTitle: document.getElementById('result-title'),
  resultSubtitle: document.getElementById('result-subtitle'),
  resultLanes: document.getElementById('result-lanes'),
  resultMvp: document.getElementById('result-mvp'),
  resultInsightsList: document.getElementById('result-insights-list'),
  resultWeekText: document.getElementById('result-week-text'),
  btnShareCopy: document.getElementById('btn-share-copy'),
  btnRematch: document.getElementById('btn-rematch'),
  btnBackLobby: document.getElementById('btn-back-lobby'),
  helpModal: document.getElementById('help-modal'),
  btnCloseHelp: document.getElementById('btn-close-help'),
  logModal: document.getElementById('log-modal'),
  btnCloseLog: document.getElementById('btn-close-log'),
  battleLogList: document.getElementById('battle-log-list'),
};

let allCategories = [];
let currentDeckBundle = null;
let matchState = null;

function showToast(message, variant = 'info') {
  while (dom.toastContainer.children.length >= 2) {
    dom.toastContainer.firstElementChild.remove();
  }
  const el = document.createElement('div');
  el.className = `toast ${variant === 'combo' ? 'toast-combo' : variant === 'error' ? 'toast-error' : ''}`;
  el.textContent = message;
  dom.toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 2400);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function updateModeBadge(mode, fromCache = false) {
  if (mode === 'live') {
    dom.hudModeBadge.className = 'pill pill-live';
    dom.hudModeBadge.textContent = fromCache ? '🟢 GenRank 실시간 (캐시)' : '🟢 GenRank API v2 실시간';
    dom.footerApiNote.textContent = 'GenRank API v2 서버 프록시 + 캐시 연동 중';
  } else {
    dom.hudModeBadge.className = 'pill pill-sample';
    dom.hudModeBadge.textContent = '🧪 프로토타입 샘플 데이터';
    dom.footerApiNote.textContent = '.env에 GENRANK_API_KEY 설정 시 실시간 API v2로 자동 전환';
  }
}

function updateWeekDisplay(week) {
  const label = `📅 ${week} 주차`;
  dom.hudWeekPill.textContent = label;
  dom.footerWeek.textContent = `측정 주차: ${week}`;
}

async function fetchJson(url) {
  const res = await fetch(url);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `요청 실패 (HTTP ${res.status})`);
    err.retryAfter = data.retryAfter;
    throw err;
  }
  return data;
}

async function loadLobbyCategories(query = '') {
  dom.lobbyError.classList.add('hidden');
  dom.categoryGrid.innerHTML = '<div class="pill">카테고리를 불러오는 중...</div>';

  try {
    const data = await fetchJson(`/api/categories${query ? `?q=${encodeURIComponent(query)}` : ''}`);
    allCategories = data.categories || [];
    updateModeBadge(data.mode, data.fromCache);
    updateWeekDisplay(data.editionWeek || '2026-12-20');
    renderCategoryGrid(allCategories);
  } catch (err) {
    dom.categoryGrid.innerHTML = '';
    dom.lobbyError.classList.remove('hidden');
    dom.lobbyError.textContent = `데이터를 불러오지 못했습니다: ${err.message}${err.retryAfter ? ` (${err.retryAfter}초 후 재시도)` : ''}`;
  }
}

function renderCategoryGrid(categories) {
  if (!categories.length) {
    dom.categoryGrid.innerHTML = '<div class="pill">검색 결과가 없습니다. 다른 키워드를 입력해 보세요.</div>';
    return;
  }

  dom.categoryGrid.innerHTML = categories
    .map(
      (cat) => `
      <button class="category-card" type="button" data-category-key="${escapeHtml(cat.key)}">
        <div class="cat-top">
          <div class="cat-title-wrap">
            <span class="cat-emoji">${escapeHtml(cat.emoji || '🏆')}</span>
            <div>
              <div class="cat-name">${escapeHtml(cat.name)}</div>
              <div class="cat-sub">${escapeHtml(cat.subtitle || '')}</div>
            </div>
          </div>
          <span class="cat-play-cta">대전 시작 ▶</span>
        </div>
        <div class="cat-brands">
          ${(cat.topBrands || [])
            .map((b, i) => `<span class="brand-chip">#${i + 1} ${escapeHtml(b)}</span>`)
            .join('')}
        </div>
      </button>
    `
    )
    .join('');

  dom.categoryGrid.querySelectorAll('.category-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.playSelect();
      startMatchForCategory(btn.dataset.categoryKey);
    });
  });
}

async function startMatchForCategory(categoryKey) {
  dom.lobbyError.classList.add('hidden');
  showToast('아레나 덱을 불러오는 중...', 'info');

  try {
    const bundle = await fetchJson(`/api/arena/${encodeURIComponent(categoryKey)}`);
    currentDeckBundle = bundle;
    updateModeBadge(bundle.mode, bundle.fromCache);
    updateWeekDisplay(bundle.editionWeek);

    matchState = createMatchState(bundle, {
      blindMode: dom.lobbyBlindCheckbox.checked,
    });

    dom.lobbyView.classList.add('hidden');
    dom.battleView.classList.remove('hidden');
    dom.hudBattleCenter.classList.remove('hidden');
    dom.hudCategoryPill.classList.remove('hidden');
    dom.hudCategoryPill.textContent = `${bundle.category.emoji} ${bundle.category.name}`;
    dom.resultModal.classList.add('hidden');

    renderBattle();
  } catch (err) {
    sound.playError();
    dom.lobbyError.classList.remove('hidden');
    dom.lobbyError.textContent = `덱 생성 실패: ${err.message}`;
    showToast(err.message, 'error');
  }
}

function getSelectedCard() {
  if (!matchState || !matchState.selectedCardUid) return null;
  return matchState.playerHand.find((c) => c.uid === matchState.selectedCardUid) || null;
}

function renderBattle() {
  if (!matchState) return;
  const selectedCard = getSelectedCard();

  // HUD 업데이트
  dom.hudTurnVal.textContent = `${matchState.turn} / ${matchState.maxTurns}`;
  dom.hudEnergyVal.textContent = `${matchState.energy} / ${matchState.maxEnergy}`;
  dom.btnBlindToggle.textContent = matchState.blindMode ? '🙈 추리 모드' : '👁️ 전략 모드';

  dom.handCount.textContent = String(matchState.playerHand.length);
  dom.deckCount.textContent = String(matchState.playerDrawPile.length);
  dom.btnUndo.disabled = matchState.pendingPlays.length === 0 || matchState.phase !== 'planning';
  dom.btnEndTurn.disabled = matchState.phase !== 'planning';
  dom.btnEndTurn.textContent =
    matchState.turn >= matchState.maxTurns ? '🏆 마지막 턴 · 최종 결산!' : '⚔️ 턴 종료 · 공개!';

  // 상태 문구
  if (selectedCard) {
    dom.battleStatusText.textContent =
      selectedCard.kind === 'brand'
        ? `[${selectedCard.name}] 선택됨 — 배치할 AI 아레나를 클릭(탭)하세요!`
        : `[${selectedCard.name}] 출처 버프 선택됨 — 내 브랜드가 있는 AI 아레나를 클릭하세요!`;
  } else if (matchState.pendingPlays.length > 0) {
    dom.battleStatusText.textContent = `이번 턴 ${matchState.pendingPlays.length}장 배치 완료! 추가 배치하거나 '턴 종료 · 공개!'를 누르세요.`;
  } else {
    dom.battleStatusText.textContent = `턴 ${matchState.turn}: 아래 손패에서 카드를 고르고 유리한 AI 아레나에 배치하세요!`;
  }

  // 전장 공언급 콤보 힌트
  const hasBoardComboPartner =
    selectedCard &&
    selectedCard.kind === 'brand' &&
    matchState.lanes.some((lane) =>
      lane.player.cards.some((bc) =>
        findCoMentionPair(selectedCard.entityId, bc.entityId, matchState.deckBundle.coMentions)
      )
    );
  dom.comboHintPill.classList.toggle('hidden', !hasBoardComboPartner);

  renderLanes(selectedCard);
  renderHand(selectedCard);
}

function renderLanes(selectedCard) {
  const coMentions = matchState.deckBundle.coMentions;

  dom.lanesGrid.innerHTML = matchState.lanes
    .map((lane) => {
      const pEval = evaluateLaneSide(lane, 'player', coMentions);
      const rEval = evaluateLaneSide(lane, 'rival', coMentions);
      const totalBoth = Math.max(1, pEval.total + rEval.total);
      const playerPct = pEval.total === rEval.total ? 50 : Math.round((pEval.total / totalBoth) * 100);

      const canDrop =
        selectedCard &&
        matchState.phase === 'planning' &&
        selectedCard.cost <= matchState.energy &&
        ((selectedCard.kind === 'brand' && lane.player.cards.length < MAX_CARDS_PER_LANE) ||
          (selectedCard.kind === 'spell' && lane.player.cards.length > 0));

      const preview = canDrop ? previewCardDelta(matchState, selectedCard, lane.index) : null;
      const laneStateCls =
        pEval.total > rEval.total ? 'player-winning' : rEval.total > pEval.total ? 'rival-winning' : '';

      const pComboSet = new Set();
      pEval.activeCombos.forEach((c) => {
        pComboSet.add(c.a);
        pComboSet.add(c.b);
      });

      const renderSideCards = (cards, evalResult, isRival) => {
        const items = [];
        for (let i = 0; i < MAX_CARDS_PER_LANE; i += 1) {
          const card = cards[i];
          if (!card) {
            items.push(`<div class="slot-empty">${isRival ? '라이벌' : '빈 슬롯'}</div>`);
            continue;
          }
          const bd = evalResult.cardBreakdowns.find((b) => b.uid === card.uid);
          const bonusSum = bd ? bd.trendBonus + bd.comboBonus + bd.spellBonus : 0;
          const comboGlow = !isRival && pComboSet.has(card.name) ? 'has-combo' : '';
          const tooltip = bd
            ? `${card.name} (${lane.model.name} 기본 ${bd.base}${bd.trendBonus ? ` + 트렌드 ${bd.trendBonus}` : ''}${bd.comboBonus ? ` + 콤보 ${bd.comboBonus}` : ''}${bd.spellBonus ? ` + 출처 ${bd.spellBonus}` : ''})`
            : card.name;
          items.push(`
            <div class="mini-card ${isRival ? 'rival-card' : ''} ${comboGlow}" style="--card-color:${escapeHtml(card.color)}" title="${escapeHtml(tooltip)}">
              ${bonusSum > 0 ? `<span class="mini-bonus-dot">+${bonusSum}</span>` : ''}
              <span class="mini-emoji">${escapeHtml(card.emoji)}</span>
              <span class="mini-name">${escapeHtml(card.name)}</span>
              <span class="mini-power">${bd ? bd.total : 0}</span>
            </div>
          `);
        }
        return items.join('');
      };

      const previewHtml = preview
        ? matchState.blindMode
          ? `<div class="preview-pill ${preview.newCombos.length ? 'preview-combo' : ''}">
               ${preview.newCombos.length ? '🔗 공언급 콤보 발동! · ' : ''}여기에 배치하기 (추리 모드)
             </div>`
          : `<div class="preview-pill ${preview.newCombos.length ? 'preview-combo' : ''}">
               +${preview.delta} 파워${preview.newCombos.length ? ` · 🔗 ${escapeHtml(preview.newCombos[0].label)}!` : ''}${preview.surfaceMatch ? ' · ✨ AI 최적 출처!' : ''}
             </div>`
        : '';

      return `
        <article
          class="arena-lane ${laneStateCls} ${canDrop ? 'droppable' : ''}"
          data-lane-index="${lane.index}"
          style="--lane-accent:${escapeHtml(lane.model.accent)}; --lane-glow:${escapeHtml(lane.model.bgGlow)}"
        >
          <!-- 라이벌 진영 -->
          <div class="lane-side lane-side-rival">
            <div class="side-header">
              <span>🤖 라이벌 AI</span>
              <span class="power-badge ${rEval.total > pEval.total ? 'leading' : pEval.total > rEval.total ? 'trailing' : ''}">${rEval.total}</span>
            </div>
            <div class="lane-cards-row">
              ${renderSideCards(lane.rival.cards, rEval, true)}
            </div>
            ${
              lane.rival.spells.length || rEval.activeCombos.length
                ? `<div class="lane-badges">
                    ${rEval.activeCombos.map((c) => `<span class="combo-badge">🔗 ${escapeHtml(c.label)}</span>`).join('')}
                    ${lane.rival.spells.map((s) => `<span class="spell-badge">📎 ${escapeHtml(s.name)}</span>`).join('')}
                  </div>`
                : ''
            }
          </div>

          <!-- 중앙 AI 심사 구역 배너 -->
          <div class="arena-center">
            <div class="arena-title-row">
              <span class="arena-icon">${escapeHtml(lane.model.icon)}</span>
              <span class="arena-name">${escapeHtml(lane.model.name)}</span>
              <span class="arena-weight">가중치 ${Math.round(lane.model.weight * 100)}%</span>
            </div>
            <div class="arena-trait">${escapeHtml(lane.model.trait)}</div>
            <div class="tug-bar" aria-label="아레나 우세 비율">
              <div class="tug-fill" style="width:${playerPct}%"></div>
            </div>
            ${previewHtml}
          </div>

          <!-- 플레이어 진영 -->
          <div class="lane-side lane-side-player">
            <div class="side-header">
              <span>🧑 내 진영 (${lane.player.cards.length}/${MAX_CARDS_PER_LANE})</span>
              <span class="power-badge ${pEval.total > rEval.total ? 'leading' : rEval.total > pEval.total ? 'trailing' : ''}">${pEval.total}</span>
            </div>
            <div class="lane-cards-row">
              ${renderSideCards(lane.player.cards, pEval, false)}
            </div>
            ${
              lane.player.spells.length || pEval.activeCombos.length
                ? `<div class="lane-badges">
                    ${pEval.activeCombos.map((c) => `<span class="combo-badge">🔗 ${escapeHtml(c.label)} +24</span>`).join('')}
                    ${lane.player.spells.map((s) => `<span class="spell-badge">📎 ${escapeHtml(s.name)}</span>`).join('')}
                  </div>`
                : ''
            }
          </div>
        </article>
      `;
    })
    .join('');

  dom.lanesGrid.querySelectorAll('.arena-lane').forEach((laneEl) => {
    const idx = Number(laneEl.dataset.laneIndex);
    laneEl.addEventListener('click', () => handleLaneClick(idx));
    laneEl.addEventListener('dragover', (e) => {
      if (getSelectedCard()) e.preventDefault();
    });
    laneEl.addEventListener('drop', (e) => {
      e.preventDefault();
      handleLaneClick(idx);
    });
  });
}

function renderHand(selectedCard) {
  const coMentions = matchState.deckBundle.coMentions;
  const activeModels = matchState.lanes.map((l) => l.model);

  dom.playerHand.innerHTML = matchState.playerHand
    .map((card) => {
      const affordable = card.cost <= matchState.energy;
      const isSelected = selectedCard?.uid === card.uid;
      const isPartner =
        selectedCard &&
        selectedCard.kind === 'brand' &&
        card.kind === 'brand' &&
        selectedCard.uid !== card.uid &&
        Boolean(findCoMentionPair(selectedCard.entityId, card.entityId, coMentions));

      if (card.kind === 'spell') {
        const targetModel = activeModels.find((m) => m.id === card.targetSurface);
        return `
          <button
            class="hand-card spell-card ${isSelected ? 'selected' : ''} ${!affordable ? 'unaffordable' : ''}"
            type="button"
            draggable="true"
            data-card-uid="${escapeHtml(card.uid)}"
          >
            <div class="card-top-row">
              <span class="cost-orb">${card.cost}</span>
              <span class="rank-tag">📎 인용 ${card.share}%</span>
            </div>
            <div class="card-center-art">
              <span class="card-emoji">✨</span>
              <div class="card-name">${escapeHtml(card.name)}</div>
            </div>
            <div class="spell-desc">${escapeHtml(card.desc)}</div>
            <div class="card-tagline">
              ${targetModel ? `⭐ ${escapeHtml(targetModel.shortName)} 아레나 보너스 증폭` : '출처 시너지 버프 카드'}
            </div>
          </button>
        `;
      }

      const affinitiesHtml = activeModels
        .map((m) => {
          const score = card.surfaceScores?.[m.id] ?? 40;
          const tier = getTierGrade(score);
          const displayVal = matchState.blindMode ? tier.label : score;
          return `<div class="aff-chip ${tier.cls}">${escapeHtml(m.shortName)} ${displayVal}</div>`;
        })
        .join('');

      return `
        <button
          class="hand-card ${isSelected ? 'selected' : ''} ${!affordable ? 'unaffordable' : ''} ${isPartner ? 'combo-partner' : ''}"
          type="button"
          draggable="true"
          data-card-uid="${escapeHtml(card.uid)}"
          style="--card-color:${escapeHtml(card.color)}"
        >
          <div class="card-top-row">
            <span class="cost-orb">${card.cost}</span>
            <span class="rank-tag">GenRank #${card.rank}</span>
          </div>
          <div class="card-center-art">
            <span class="card-emoji">${escapeHtml(card.emoji)}</span>
            <div>
              <div class="card-name">${escapeHtml(card.name)}</div>
              <div class="card-tagline">${escapeHtml(card.tagline)}</div>
            </div>
          </div>
          <div class="card-ability ${escapeHtml(card.ability.type)}" title="${escapeHtml(card.ability.desc)}">
            ${escapeHtml(card.ability.badge)} · ${escapeHtml(card.ability.shortLabel)}
          </div>
          <div class="card-affinities">
            ${affinitiesHtml}
          </div>
        </button>
      `;
    })
    .join('');

  dom.playerHand.querySelectorAll('.hand-card').forEach((cardEl) => {
    const uid = cardEl.dataset.cardUid;
    cardEl.addEventListener('click', () => handleSelectCard(uid));
    cardEl.addEventListener('dragstart', () => {
      if (matchState.selectedCardUid !== uid) {
        matchState.selectedCardUid = uid;
        renderBattle();
      }
    });
  });
}

function handleSelectCard(uid) {
  if (!matchState || matchState.phase !== 'planning') return;
  const card = matchState.playerHand.find((c) => c.uid === uid);
  if (!card) return;
  if (card.cost > matchState.energy) {
    sound.playError();
    showToast(`에너지가 부족합니다! (필요 ${card.cost}⚡ / 보유 ${matchState.energy}⚡)`, 'error');
    return;
  }

  sound.playSelect();
  matchState.selectedCardUid = matchState.selectedCardUid === uid ? null : uid;
  renderBattle();
}

function handleLaneClick(laneIndex) {
  if (!matchState || matchState.phase !== 'planning') return;
  const selected = getSelectedCard();
  if (!selected) return;

  const preview = previewCardDelta(matchState, selected, laneIndex);
  const res = playPlayerCard(matchState, selected.uid, laneIndex);
  if (!res.ok) {
    sound.playError();
    showToast(res.reason, 'error');
    return;
  }

  if (selected.kind === 'spell') {
    sound.playSpell();
    showToast(`✨ [${res.lane.model.shortName}]에 ${selected.name} 발동!`, 'combo');
  } else if (preview?.newCombos?.length) {
    sound.playCombo();
    showToast(`🔗 공언급 콤보 발동! ${preview.newCombos[0].label} (+24)`, 'combo');
  } else {
    sound.playPlace();
  }

  renderBattle();
}

function handleEndTurn() {
  if (!matchState || matchState.phase !== 'planning') return;
  matchState.phase = 'resolving';
  matchState.selectedCardUid = null;
  sound.playFlip();

  const turnOutcome = resolveTurn(matchState);
  renderBattle();

  if (turnOutcome.rivalPlays.length > 0) {
    const summary = turnOutcome.rivalPlays
      .map((r) => `${matchState.lanes[r.laneIndex].model.shortName}: ${r.card.name}`)
      .join(' / ');
    showToast(`🤖 라이벌 응수 — ${summary}`, 'info');
  }

  if (turnOutcome.finished) {
    setTimeout(() => openResultModal(turnOutcome.result), 520);
  }
}

function openResultModal(result) {
  dom.toastContainer.innerHTML = '';
  if (result.outcome === 'win') {
    sound.playWin();
    dom.resultBadge.className = 'result-badge win';
    dom.resultBadge.textContent = 'VICTORY';
    dom.resultTitle.textContent = 'AI 아레나 승리! 🏆';
  } else if (result.outcome === 'lose') {
    sound.playLose();
    dom.resultBadge.className = 'result-badge lose';
    dom.resultBadge.textContent = 'DEFEAT';
    dom.resultTitle.textContent = '아쉬운 패배! 다시 도전해 보세요';
  } else {
    sound.playCombo();
    dom.resultBadge.className = 'result-badge draw';
    dom.resultBadge.textContent = 'DRAW';
    dom.resultTitle.textContent = '치열한 무승부! 🤝';
  }

  dom.resultSubtitle.textContent = `${result.playerLanesWon}승 ${result.rivalLanesWon}패 · 총 파워 ${result.playerTotalPower} vs ${result.rivalTotalPower}`;

  dom.resultLanes.innerHTML = result.laneResults
    .map(
      (lr) => `
      <div class="result-lane-box ${lr.winner}">
        <div style="font-weight:800; font-size:0.84rem; margin-bottom:4px;">${escapeHtml(lr.model.name)}</div>
        <div style="font-size:1.05rem; font-weight:900;">${lr.playerPower} : ${lr.rivalPower}</div>
        <div style="font-size:0.74rem; color:#94a3b8; margin-top:2px;">
          ${lr.winner === 'player' ? '🟩 내 점령' : lr.winner === 'rival' ? '🟥 라이벌 점령' : '🟨 무승부'}
        </div>
      </div>
    `
    )
    .join('');

  dom.resultMvp.innerHTML = result.mvpCard
    ? `🌟 오늘의 MVP: <strong>${escapeHtml(result.mvpCard.name)}</strong> (${escapeHtml(result.mvpCard.arenaName)}에서 <strong>${result.mvpCard.total}점</strong>)`
    : '카드를 배치해 나만의 MVP 브랜드를 만들어 보세요!';

  dom.resultInsightsList.innerHTML = result.insights
    .map((line) => `<li>${escapeHtml(line)}</li>`)
    .join('');
  dom.resultWeekText.textContent = `측정 주차: ${matchState.deckBundle.editionWeek}`;

  dom.resultModal.classList.remove('hidden');
}

function goBackToLobby() {
  dom.resultModal.classList.add('hidden');
  dom.battleView.classList.add('hidden');
  dom.hudBattleCenter.classList.add('hidden');
  dom.hudCategoryPill.classList.add('hidden');
  dom.lobbyView.classList.remove('hidden');
  matchState = null;
}

// ===== 이벤트 바인딩 =====
dom.btnHome.addEventListener('click', goBackToLobby);
dom.btnBackLobby.addEventListener('click', goBackToLobby);

dom.btnRematch.addEventListener('click', () => {
  if (!currentDeckBundle) return;
  sound.playSelect();
  matchState = createMatchState(currentDeckBundle, { blindMode: matchState?.blindMode });
  dom.resultModal.classList.add('hidden');
  renderBattle();
});

dom.btnShareCopy.addEventListener('click', async () => {
  if (!matchState?.result?.shareText) return;
  try {
    await navigator.clipboard.writeText(matchState.result.shareText);
    sound.playCombo();
    showToast('결과 공유 텍스트가 복사되었습니다! SNS에 바로 붙여넣기 해보세요.', 'combo');
  } catch {
    showToast('클립보드 복사가 차단되었습니다. 결과 창에서 직접 복사해 주세요.', 'error');
  }
});

dom.btnUndo.addEventListener('click', () => {
  if (undoLastPlay(matchState)) {
    sound.playSelect();
    renderBattle();
  }
});

dom.btnEndTurn.addEventListener('click', handleEndTurn);

dom.btnBlindToggle.addEventListener('click', () => {
  if (!matchState) return;
  matchState.blindMode = !matchState.blindMode;
  sound.playSelect();
  showToast(
    matchState.blindMode
      ? '🙈 추리 모드: 카드에는 AI 적성 등급(S/A/B/C)만 표시됩니다!'
      : '👁️ 전략 모드: 각 AI 아레나의 실제 수치가 표시됩니다!',
    'info'
  );
  renderBattle();
});

dom.btnMute.addEventListener('click', () => {
  const muted = sound.toggleMute();
  dom.btnMute.textContent = muted ? '🔇' : '🔊';
});

dom.btnHelp.addEventListener('click', () => dom.helpModal.classList.remove('hidden'));
dom.btnCloseHelp.addEventListener('click', () => dom.helpModal.classList.add('hidden'));
dom.helpModal.addEventListener('click', (e) => {
  if (e.target === dom.helpModal) dom.helpModal.classList.add('hidden');
});

dom.btnShowLog.addEventListener('click', () => {
  if (!matchState) return;
  dom.battleLogList.innerHTML = matchState.logs.map((l) => `<li>${escapeHtml(l)}</li>`).join('');
  dom.logModal.classList.remove('hidden');
});
dom.btnCloseLog.addEventListener('click', () => dom.logModal.classList.add('hidden'));
dom.logModal.addEventListener('click', (e) => {
  if (e.target === dom.logModal) dom.logModal.classList.add('hidden');
});

let searchTimer = null;
dom.categorySearch.addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  const q = e.target.value;
  searchTimer = setTimeout(() => loadLobbyCategories(q), 240);
});

// 초기 로드
loadLobbyCategories();
