export function parseChallenge(searchParams) {
  const shop = (searchParams.get('challenge_shop') || '').trim().slice(0, 24);
  const scoreRaw = Number(searchParams.get('challenge_score'));
  const rankRaw = Number(searchParams.get('challenge_rank'));
  const grade = (searchParams.get('challenge_grade') || '').trim().slice(0, 6);
  if (!shop || !Number.isFinite(scoreRaw) || scoreRaw <= 0 || scoreRaw > 100) return null;
  return {
    shop,
    week: (searchParams.get('challenge_week') || '').slice(0, 10),
    mode: searchParams.get('challenge_mode'),
    score: +scoreRaw.toFixed(1),
    rank: Number.isFinite(rankRaw) && rankRaw >= 1 && rankRaw <= 20 ? Math.round(rankRaw) : 1,
    grade: grade || 'S',
  };
}

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function sameEdition(challenge, deck) {
  return Boolean(challenge?.week && challenge.week === deck.editionWeek && challenge.mode === deck.mode);
}

export function renderChallengeBanner(challenge, deck) {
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
