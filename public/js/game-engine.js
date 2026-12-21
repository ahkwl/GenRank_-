/**
 * AI 아레나 (AI Arena) 핵심 게임 엔진
 * - 3개의 AI 아레나(ChatGPT / 네이버 AI 브리핑 / Gemini / Claude 중 3개) × 4턴 전략 카드 배틀
 * - GenRank 4대 데이터 축(AI별 언급률 차이, 순위 변동, 공언급 관계망, 인용 출처)을 게임 메커니즘으로 변환
 */

export const MAX_TURNS = 4;
export const MAX_CARDS_PER_LANE = 3;
export const ENERGY_BY_TURN = [0, 3, 4, 5, 6];

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getCardCost(rank) {
  if (rank <= 2) return 4;
  if (rank <= 5) return 3;
  if (rank <= 8) return 2;
  return 1;
}

export function getTrendAbility(entity) {
  const delta = (entity.previousRank ?? entity.rank) - entity.rank;
  if (delta >= 2) {
    return {
      delta,
      type: 'surge',
      badge: `▲${delta} 급상승`,
      shortLabel: '배치 +10',
      desc: '전주 대비 2계단 이상 급상승! 배치 시 모멘텀 보너스 +10',
    };
  }
  if (delta === 1) {
    return {
      delta,
      type: 'rise',
      badge: '▲1 상승',
      shortLabel: '배치 +5',
      desc: '전주 대비 순위 상승! 배치 시 모멘텀 보너스 +5',
    };
  }
  if (delta <= -1) {
    return {
      delta,
      type: 'underdog',
      badge: `▼${Math.abs(delta)} 반격`,
      shortLabel: '열세 시 +12',
      desc: '순위 하락의 반격! 상대보다 열세인 구역에 배치 시 +12',
    };
  }
  return {
    delta: 0,
    type: 'steady',
    badge: '━ 유지',
    shortLabel: '동료 시 +5',
    desc: '꾸준한 강자! 같은 아레나에 아군 카드가 있으면 +5',
  };
}

export function getBestSurfaceForEntity(entity, models) {
  let best = models[0];
  let bestScore = -1;
  for (const m of models) {
    const s = entity.surfaceScores?.[m.id] ?? 40;
    if (s > bestScore) {
      bestScore = s;
      best = m;
    }
  }
  return { model: best, score: bestScore };
}

export function getTierGrade(score) {
  if (score >= 70) return { label: 'S', cls: 'tier-s' };
  if (score >= 58) return { label: 'A', cls: 'tier-a' };
  if (score >= 46) return { label: 'B', cls: 'tier-b' };
  return { label: 'C', cls: 'tier-c' };
}

export function buildCardFromEntity(entity, owner, instanceSuffix = '') {
  const ability = getTrendAbility(entity);
  return {
    uid: `${owner}-brand-${entity.id}${instanceSuffix}`,
    kind: 'brand',
    entityId: entity.id,
    name: entity.name,
    tagline: entity.tagline || '',
    emoji: entity.emoji || '🏆',
    color: entity.color || '#3b82f6',
    rank: entity.rank,
    previousRank: entity.previousRank ?? entity.rank,
    score: entity.score,
    cost: getCardCost(entity.rank),
    surfaceScores: { ...entity.surfaceScores },
    ability,
    owner,
  };
}

export function buildSpellCard(citation, owner, idx) {
  return {
    uid: `${owner}-spell-${citation.id}-${idx}`,
    kind: 'spell',
    citationId: citation.id,
    domain: citation.domain,
    name: citation.name,
    share: citation.share,
    targetSurface: citation.targetSurface,
    desc: citation.desc,
    cost: 2,
    owner,
  };
}

export function findCoMentionPair(entityA, entityB, coMentions) {
  return coMentions.find(
    (c) =>
      (c.source === entityA && c.target === entityB) ||
      (c.source === entityB && c.target === entityA)
  ) || null;
}

/**
 * 특정 아레나(구역)의 한쪽 진영(player 또는 rival) 총 파워 및 세부 내역 계산
 */
export function evaluateLaneSide(lane, side, coMentions) {
  const cards = lane[side].cards;
  const spells = lane[side].spells;
  const opponentSide = side === 'player' ? 'rival' : 'player';
  const opponentCards = lane[opponentSide].cards;

  // 먼저 상대 기본 파워 추정 (언더독 반격 판정용)
  const opponentBaseSum = opponentCards.reduce(
    (acc, c) => acc + (c.surfaceScores?.[lane.model.id] ?? 40),
    0
  );
  const myBaseSum = cards.reduce(
    (acc, c) => acc + (c.surfaceScores?.[lane.model.id] ?? 40),
    0
  );

  // 1) 카드별 기본 파워 + 트렌드 패시브
  const cardBreakdowns = cards.map((card) => {
    const base = card.surfaceScores?.[lane.model.id] ?? 40;
    let trendBonus = 0;
    if (card.ability.type === 'surge') trendBonus = 10;
    else if (card.ability.type === 'rise') trendBonus = 5;
    else if (card.ability.type === 'steady' && cards.length >= 2) trendBonus = 5;
    else if (card.ability.type === 'underdog' && myBaseSum <= opponentBaseSum) trendBonus = 12;

    return {
      uid: card.uid,
      entityId: card.entityId,
      name: card.name,
      rank: card.rank,
      base,
      trendBonus,
      comboBonus: 0,
      spellBonus: 0,
      total: base + trendBonus,
    };
  });

  // 2) 공언급 그래프 콤보 (/graph)
  const activeCombos = [];
  for (let i = 0; i < cards.length; i += 1) {
    for (let j = i + 1; j < cards.length; j += 1) {
      const pair = findCoMentionPair(cards[i].entityId, cards[j].entityId, coMentions);
      if (pair) {
        cardBreakdowns[i].comboBonus += 12;
        cardBreakdowns[j].comboBonus += 12;
        activeCombos.push({
          a: cards[i].name,
          b: cards[j].name,
          label: pair.label || '공언급 콤보',
          bonus: 24,
        });
      }
    }
  }

  // 3) 인용 출처 스펠 버프 (/citations)
  for (const spell of spells) {
    const isMatchedSurface = spell.targetSurface === lane.model.id;
    if (cardBreakdowns.length === 0) continue;

    if (spell.citationId === 'blog') {
      const boost = isMatchedSurface ? 13 : 9;
      cardBreakdowns.forEach((cb) => { cb.spellBonus += boost; });
    } else if (spell.citationId === 'youtube') {
      const boost = isMatchedSurface ? 22 : 16;
      let weakest = cardBreakdowns[0];
      for (const cb of cardBreakdowns) {
        if (cb.base < weakest.base) weakest = cb;
      }
      weakest.spellBonus += boost;
    } else if (spell.citationId === 'official') {
      const boost = isMatchedSurface ? 16 : 12;
      cardBreakdowns.forEach((cb) => {
        if (cb.rank <= 4) cb.spellBonus += boost;
      });
    } else if (spell.citationId === 'community') {
      const boost = isMatchedSurface ? 18 : 14;
      cardBreakdowns.forEach((cb) => {
        if (cb.rank >= 5) cb.spellBonus += boost;
      });
    }
  }

  let total = 0;
  for (const cb of cardBreakdowns) {
    cb.total = cb.base + cb.trendBonus + cb.comboBonus + cb.spellBonus;
    total += cb.total;
  }

  return {
    total,
    cardBreakdowns,
    activeCombos,
  };
}

/**
 * 카드를 특정 아레나에 배치했을 때의 예상 파워 증가량 프리뷰 계산
 */
export function previewCardDelta(state, card, laneIndex) {
  const lane = state.lanes[laneIndex];
  if (!lane) return null;

  const before = evaluateLaneSide(lane, 'player', state.deckBundle.coMentions);
  const simulatedLane = {
    ...lane,
    player: {
      cards: card.kind === 'brand' ? [...lane.player.cards, card] : [...lane.player.cards],
      spells: card.kind === 'spell' ? [...lane.player.spells, card] : [...lane.player.spells],
    },
    rival: lane.rival,
  };
  const after = evaluateLaneSide(simulatedLane, 'player', state.deckBundle.coMentions);

  const newCombos = after.activeCombos.filter(
    (c) => !before.activeCombos.some((b) => b.a === c.a && b.b === c.b)
  );

  return {
    delta: after.total - before.total,
    afterTotal: after.total,
    newCombos,
    surfaceMatch: card.kind === 'spell' && card.targetSurface === lane.model.id,
  };
}

/**
 * 새 매치 상태 초기화
 */
export function createMatchState(deckBundle, options = {}) {
  // ChatGPT와 네이버 AI 브리핑을 우선 포함해 대조감을 살리고, 나머지 1개(Gemini/Claude) 선택
  const allModels = deckBundle.models || [];
  const primary = allModels.filter((m) => m.id === 'chatgpt' || m.id === 'naver_ai');
  const secondary = shuffle(allModels.filter((m) => m.id !== 'chatgpt' && m.id !== 'naver_ai'));
  const selectedModels = shuffle([...primary, ...secondary].slice(0, 3));

  const entities = [...(deckBundle.entities || [])];
  // 양쪽이 균형 잡힌 티어(상·중·하위권)로 카드를 나눠 갖도록 스네이크 분배
  const playerEntities = [];
  const rivalEntities = [];
  entities.forEach((ent, idx) => {
    const pairIdx = Math.floor(idx / 2);
    const goPlayer = pairIdx % 2 === 0 ? idx % 2 === 0 : idx % 2 === 1;
    if (goPlayer) playerEntities.push(ent);
    else rivalEntities.push(ent);
  });

  // 덱이 충분하도록 최소 6장 보장
  const citations = deckBundle.citations || [];
  const playerBrandDeck = shuffle(playerEntities).map((e) => buildCardFromEntity(e, 'player'));
  const rivalBrandDeck = shuffle(rivalEntities).map((e) => buildCardFromEntity(e, 'rival'));

  const playerSpells = shuffle(citations).slice(0, 3).map((c, i) => buildSpellCard(c, 'player', i));
  const rivalSpells = shuffle(citations).slice(0, 3).map((c, i) => buildSpellCard(c, 'rival', i));

  // 첫 손패: 브랜드 4장(저코스트 1장 이상 보장) + 출처 스펠 1장
  playerBrandDeck.sort((a, b) => a.cost - b.cost);
  const starterLow = playerBrandDeck.shift();
  const restPlayerBrands = shuffle(playerBrandDeck);
  const playerHand = [starterLow, ...restPlayerBrands.splice(0, 3), playerSpells.shift()].filter(Boolean);
  const playerDrawPile = shuffle([...restPlayerBrands, ...playerSpells]);

  rivalBrandDeck.sort((a, b) => a.cost - b.cost);
  const rivalLow = rivalBrandDeck.shift();
  const restRivalBrands = shuffle(rivalBrandDeck);
  const rivalHand = [rivalLow, ...restRivalBrands.splice(0, 3), rivalSpells.shift()].filter(Boolean);
  const rivalDrawPile = shuffle([...restRivalBrands, ...rivalSpells]);

  const lanes = selectedModels.map((model, idx) => ({
    index: idx,
    model,
    player: { cards: [], spells: [] },
    rival: { cards: [], spells: [] },
  }));

  return {
    deckBundle,
    blindMode: Boolean(options.blindMode),
    turn: 1,
    maxTurns: MAX_TURNS,
    energy: ENERGY_BY_TURN[1],
    maxEnergy: ENERGY_BY_TURN[1],
    phase: 'planning', // 'planning' | 'resolving' | 'finished'
    selectedCardUid: null,
    pendingPlays: [], // 이번 턴에 플레이어가 배치한 카드 기록 (취소 가능)
    playerHand,
    playerDrawPile,
    rivalHand,
    rivalDrawPile,
    lanes,
    logs: [
      `[${deckBundle.category.name}] ${deckBundle.editionWeek} 주차 에디션 아레나가 열렸습니다!`,
      '카드를 선택하고 강점을 발휘할 AI 아레나에 배치하세요.',
    ],
    result: null,
  };
}

/**
 * 플레이어 카드 배치 (planning 페이즈)
 */
export function playPlayerCard(state, cardUid, laneIndex) {
  if (state.phase !== 'planning') return { ok: false, reason: '배치 단계가 아닙니다.' };
  const cardIdx = state.playerHand.findIndex((c) => c.uid === cardUid);
  if (cardIdx === -1) return { ok: false, reason: '손패에 없는 카드입니다.' };
  const card = state.playerHand[cardIdx];
  const lane = state.lanes[laneIndex];
  if (!lane) return { ok: false, reason: '잘못된 아레나입니다.' };

  if (card.cost > state.energy) {
    return { ok: false, reason: `에너지가 부족합니다! (필요 ${card.cost}⚡ / 보유 ${state.energy}⚡)` };
  }
  if (card.kind === 'brand' && lane.player.cards.length >= MAX_CARDS_PER_LANE) {
    return { ok: false, reason: `이 아레나는 최대 ${MAX_CARDS_PER_LANE}장까지만 배치할 수 있습니다.` };
  }
  if (card.kind === 'spell' && lane.player.cards.length === 0) {
    return { ok: false, reason: '출처 버프 카드는 내 브랜드 카드가 1장 이상 있는 아레나에 사용하세요!' };
  }

  state.playerHand.splice(cardIdx, 1);
  state.energy -= card.cost;
  if (card.kind === 'brand') {
    lane.player.cards.push(card);
  } else {
    lane.player.spells.push(card);
  }
  state.pendingPlays.push({ card, laneIndex });
  state.selectedCardUid = null;
  return { ok: true, card, lane };
}

/**
 * 이번 턴에 배치한 마지막 카드 되돌리기
 */
export function undoLastPlay(state) {
  if (state.phase !== 'planning' || state.pendingPlays.length === 0) return false;
  const last = state.pendingPlays.pop();
  const lane = state.lanes[last.laneIndex];
  if (last.card.kind === 'brand') {
    const idx = lane.player.cards.findIndex((c) => c.uid === last.card.uid);
    if (idx !== -1) lane.player.cards.splice(idx, 1);
  } else {
    const idx = lane.player.spells.findIndex((c) => c.uid === last.card.uid);
    if (idx !== -1) lane.player.spells.splice(idx, 1);
  }
  state.energy += last.card.cost;
  state.playerHand.push(last.card);
  return true;
}

/**
 * 라이벌 AI의 턴 배치 결정 (각 아레나의 실제 AI 적성 + 공언급 콤보 고려)
 */
export function computeRivalTurnPlays(state) {
  let energy = ENERGY_BY_TURN[state.turn];
  const plays = [];
  const coMentions = state.deckBundle.coMentions;

  // 그리디하게 에너지 내 최고 기대값 플레이 선택
  for (let step = 0; step < 3; step += 1) {
    let bestMove = null;

    for (const card of state.rivalHand) {
      if (card.cost > energy) continue;
      for (const lane of state.lanes) {
        if (card.kind === 'brand' && lane.rival.cards.length >= MAX_CARDS_PER_LANE) continue;
        if (card.kind === 'spell' && lane.rival.cards.length === 0) continue;

        const before = evaluateLaneSide(lane, 'rival', coMentions).total;
        const simLane = {
          ...lane,
          rival: {
            cards: card.kind === 'brand' ? [...lane.rival.cards, card] : [...lane.rival.cards],
            spells: card.kind === 'spell' ? [...lane.rival.spells, card] : [...lane.rival.spells],
          },
          player: lane.player,
        };
        const after = evaluateLaneSide(simLane, 'rival', coMentions).total;
        const gain = after - before;

        // 이미 크게 이기고 있는 구역보다는 접전 구역에 가중치 부여
        const playerScore = evaluateLaneSide(lane, 'player', coMentions).total;
        const gap = before - playerScore;
        const tacticalWeight = gap > 35 ? 0.65 : gap < -45 ? 0.8 : 1.15;
        const value = gain * tacticalWeight + Math.random() * 4;

        if (!bestMove || value > bestMove.value) {
          bestMove = { card, laneIndex: lane.index, gain, value };
        }
      }
    }

    if (!bestMove) break;

    const handIdx = state.rivalHand.findIndex((c) => c.uid === bestMove.card.uid);
    state.rivalHand.splice(handIdx, 1);
    energy -= bestMove.card.cost;

    const lane = state.lanes[bestMove.laneIndex];
    if (bestMove.card.kind === 'brand') {
      lane.rival.cards.push({ ...bestMove.card, justPlayed: true });
    } else {
      lane.rival.spells.push({ ...bestMove.card, justPlayed: true });
    }
    plays.push(bestMove);
  }

  return plays;
}

/**
 * 턴 종료 처리 -> 라이벌 행동 실행 -> 다음 턴 드로우 또는 게임 종료 판정
 */
export function resolveTurn(state) {
  const rivalPlays = computeRivalTurnPlays(state);
  const turnEvents = [];

  for (const p of state.pendingPlays) {
    const laneName = state.lanes[p.laneIndex].model.name;
    turnEvents.push(`내 배치: [${laneName}]에 ${p.card.name}`);
  }
  for (const r of rivalPlays) {
    const laneName = state.lanes[r.laneIndex].model.name;
    turnEvents.push(`라이벌 배치: [${laneName}]에 ${r.card.name}`);
  }

  // 새로 발동된 공언급 콤보 체크
  const coMentions = state.deckBundle.coMentions;
  const comboAlerts = [];
  for (const lane of state.lanes) {
    const pEval = evaluateLaneSide(lane, 'player', coMentions);
    for (const c of pEval.activeCombos) {
      comboAlerts.push(`[${lane.model.shortName}] 🔗 ${c.label} (${c.a} + ${c.b}, +${c.bonus})`);
    }
  }

  state.logs = [...turnEvents, ...comboAlerts, ...state.logs].slice(0, 14);
  state.pendingPlays = [];

  if (state.turn >= state.maxTurns) {
    state.phase = 'finished';
    state.result = computeFinalResult(state);
    return { finished: true, rivalPlays, comboAlerts, result: state.result };
  }

  // 다음 턴 준비 + 2장 드로우
  state.turn += 1;
  state.energy = ENERGY_BY_TURN[state.turn];
  state.maxEnergy = ENERGY_BY_TURN[state.turn];

  for (let i = 0; i < 2; i += 1) {
    if (state.playerDrawPile.length > 0 && state.playerHand.length < 7) {
      state.playerHand.push(state.playerDrawPile.shift());
    }
    if (state.rivalDrawPile.length > 0 && state.rivalHand.length < 7) {
      state.rivalHand.push(state.rivalDrawPile.shift());
    }
  }

  state.phase = 'planning';
  return { finished: false, rivalPlays, comboAlerts };
}

export function computeFinalResult(state) {
  const coMentions = state.deckBundle.coMentions;
  let playerLanesWon = 0;
  let rivalLanesWon = 0;
  let playerTotalPower = 0;
  let rivalTotalPower = 0;
  let mvpCard = null;

  const laneResults = state.lanes.map((lane) => {
    const p = evaluateLaneSide(lane, 'player', coMentions);
    const r = evaluateLaneSide(lane, 'rival', coMentions);
    playerTotalPower += p.total;
    rivalTotalPower += r.total;

    for (const cb of p.cardBreakdowns) {
      if (!mvpCard || cb.total > mvpCard.total) {
        mvpCard = { ...cb, arenaName: lane.model.name };
      }
    }

    let winner = 'draw';
    if (p.total > r.total) {
      winner = 'player';
      playerLanesWon += 1;
    } else if (r.total > p.total) {
      winner = 'rival';
      rivalLanesWon += 1;
    }
    return {
      model: lane.model,
      playerPower: p.total,
      rivalPower: r.total,
      playerCombos: p.activeCombos,
      winner,
    };
  });

  let outcome = 'draw';
  if (playerLanesWon > rivalLanesWon) outcome = 'win';
  else if (rivalLanesWon > playerLanesWon) outcome = 'lose';
  else if (playerTotalPower > rivalTotalPower) outcome = 'win';
  else if (rivalTotalPower > playerTotalPower) outcome = 'lose';

  // 실제 데이터 기반 인사이트 문장 생성
  const entities = state.deckBundle.entities;
  const topGpt = [...entities].sort((a, b) => (b.surfaceScores.chatgpt || 0) - (a.surfaceScores.chatgpt || 0))[0];
  const topNaver = [...entities].sort((a, b) => (b.surfaceScores.naver_ai || 0) - (a.surfaceScores.naver_ai || 0))[0];
  const biggestSurge = [...entities].sort(
    (a, b) => ((b.previousRank ?? b.rank) - b.rank) - ((a.previousRank ?? a.rank) - a.rank)
  )[0];

  const insights = [];
  if (topGpt && topNaver) {
    if (topGpt.id !== topNaver.id) {
      insights.push(
        `ChatGPT 1위는 ${topGpt.name}(${topGpt.surfaceScores.chatgpt}점)이지만, 네이버 AI 브리핑에서는 ${topNaver.name}(${topNaver.surfaceScores.naver_ai}점)이 1위를 차지했습니다.`
      );
    } else {
      insights.push(
        `${topGpt.name}은(는) ChatGPT(${topGpt.surfaceScores.chatgpt})와 네이버 AI(${topNaver.surfaceScores.naver_ai}) 양쪽에서 모두 강세를 보였습니다.`
      );
    }
  }
  if (biggestSurge && (biggestSurge.previousRank - biggestSurge.rank) > 0) {
    insights.push(
      `이번 주 최대 급상승 브랜드는 ${biggestSurge.name}(▲${biggestSurge.previousRank - biggestSurge.rank}계단, 현재 ${biggestSurge.rank}위)입니다.`
    );
  }

  // Wordle 스타일 SNS 공유 텍스트
  const emojiRow = laneResults
    .map((lr) => (lr.winner === 'player' ? '🟩' : lr.winner === 'rival' ? '🟥' : '🟨'))
    .join('');
  const outcomeTitle = outcome === 'win' ? '승리 🏆' : outcome === 'lose' ? '패배 💀' : '무승부 🤝';
  const shareText = [
    `⚔️ AI 아레나 ${outcomeTitle} [${state.deckBundle.category.name}]`,
    `${emojiRow} (${playerLanesWon}승 ${rivalLanesWon}패 · 총 파워 ${playerTotalPower} vs ${rivalTotalPower})`,
    mvpCard ? `🌟 MVP: ${mvpCard.name} (${mvpCard.arenaName} ${mvpCard.total}점)` : '',
    `📅 ${state.deckBundle.editionWeek} 주차 | 출처: GenRank.com API`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    outcome,
    playerLanesWon,
    rivalLanesWon,
    playerTotalPower,
    rivalTotalPower,
    laneResults,
    mvpCard,
    insights,
    shareText,
  };
}
