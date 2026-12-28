// 도메인 분류는 게임 자체 규칙이다. 등록되지 않은 출처는 그대로 기타에 남긴다.
const groups = [
  ['blog', '블로그', ['blog.naver.com', 'tistory.com', 'brunch.co.kr']],
  ['official', '지도·플레이스', ['map.naver.com', 'place.naver.com', 'map.kakao.com', 'place.map.kakao.com', 'maps.google.com']],
  ['youtube', '영상·리뷰앱', ['youtube.com', 'youtu.be', 'instagram.com', 'tiktok.com', 'diningcode.com', 'siksinhot.com', 'catchtable.co.kr', 'mangoplate.com', 'fresha.com']],
  ['community', '동네·커뮤니티', ['daangn.com', 'cafe.naver.com', 'cafe.daum.net', 'kin.naver.com', 'reddit.com', 'clien.net', 'fmkorea.com', 'theqoo.net', 'dcinside.com']],
  ['other', '기타', []],
];

const CHANNEL_LABELS = {
  blog: '1.블로그',
  official: '2.플레이스',
  youtube: '3.영상·앱',
  community: '4.입소문',
  other: '기타',
};

function domainOf(citation) {
  const input = String(citation?.domain || citation?.url || '').trim();
  if (!input) return '';
  try {
    return new URL(/^https?:\/\//i.test(input) ? input : 'https://' + input).hostname.replace(/\.$/, '');
  } catch { return ''; }
}

export function classifyLocalDomain(domain) {
  const host = String(domain || '').toLowerCase();
  const match = groups.find(([, , hosts]) => hosts.some(h => host === h || host.endsWith('.' + h)));
  return match?.[0] || 'other';
}

// 최대 잔여법으로 표시 비율의 합을 100%에 맞춘다. 게임 계산에는 원래 건수를 쓴다.
function percentages(items, total) {
  if (!total) return items.map(item => ({ ...item, share: 0 }));
  const rows = items.map(item => ({ ...item, share: Math.floor(item.count * 100 / total) }));
  const left = 100 - rows.reduce((sum, row) => sum + row.share, 0);
  const order = [...rows].sort((a,b) => (b.count * 100 % total) - (a.count * 100 % total));
  for (const row of order.slice(0, left)) row.share++;
  return rows;
}

export function localMarket(data) {
  const models = new Map();
  for (const m of data.models || []) {
    models.set(m.model_id, { id: m.model_id, name: m.name || m.model_id, weight: m.weight ?? null });
  }
  const counts = new Map();
  let total = 0;
  const responses = (data.responses || []).map(r => {
    const id = r.model_id;
    if (!models.has(id)) models.set(id, { id, name: id, weight: null });
    const domains = (r.citations || []).map(domainOf).filter(Boolean);
    for (const domain of domains) {
      counts.set(domain, (counts.get(domain) || 0) + 1);
      total++;
    }
    return { ...r, model_name: models.get(id).name, domains };
  });
  const domains = [...counts].map(([domain, count]) => ({
    domain,
    count,
    bucket: classifyLocalDomain(domain),
  })).sort((a,b) => b.count - a.count);
  // 한 서비스가 링크를 많이 싣거나 답변을 여러 번 보내도 영향력이 커지지 않도록 한다.
  const byService = new Map();
  const buckets = new Map(domains.map(d => [d.domain, d.bucket]));
  for (const { model_id, domains: links } of responses) {
    if (!byService.has(model_id)) byService.set(model_id, []);
    byService.get(model_id).push(...links.map(link => buckets.get(link)));
  }
  const channels = groups.map(([id, name]) => {
    const matches = domains.filter(d => d.bucket === id);
    let influence = 0;
    for (const [modelId, links] of byService) {
      if (!links.length) continue;
      const weight = models.get(modelId).weight ?? 1 / models.size;
      influence += weight * links.filter(bucket => bucket === id).length / links.length;
    }
    return { id, name, influence, count: matches.reduce((n,d) => n + d.count, 0), domain: matches[0]?.domain || '' };
  });
  return { models: [...models.values()], responses, totalCites: total,
    citations: percentages(channels, total), topDomains: percentages(domains, total) };
}

// 실제 AI 답변에서 상권 특성, 전화 단서 이벤트, 결산 사실 및 실전 체크리스트를 자동 계산한다.
export function buildLocalInsights({ regionName = '우리 동네', leafName = '가게', responses = [], citations = [], topDomains = [], totalCites = 0 }) {
  const byId = Object.fromEntries(citations.map(c => [c.id, c]));
  const playable = ['blog', 'official', 'youtube', 'community']
    .map(id => byId[id] || { id, name: CHANNEL_LABELS[id], influence: 0, count: 0, share: 0, domain: '' })
    .sort((a, b) => b.influence - a.influence || b.count - a.count);

  const yt = byId.youtube || { influence: 0, count: 0, domain: '' };
  const cm = byId.community || { influence: 0, count: 0, domain: '' };
  const bl = byId.blog || { influence: 0, count: 0, domain: '' };
  const of = byId.official || { influence: 0, count: 0, domain: '' };

  let archetype;
  if (!totalCites) {
    archetype = {
      id: 'balanced',
      title: '인용 미집계 균형 상권',
      badge: '균형 탐색형',
      summary: '집계된 외부 인용 링크가 없어 네 채널을 고르게 시험하며 지도 방어를 병행하는 전략이 안정적입니다.',
      focusChannel: 'blog',
      secondaryChannel: 'official',
    };
  } else if (yt.influence >= 0.16 && yt.count >= 3) {
    archetype = {
      id: 'review_app',
      title: '리뷰앱·블로그 복합 상권',
      badge: '리뷰앱 돌파형',
      summary: `${yt.domain || '리뷰앱'} 등 영상·리뷰앱(${yt.count}건)과 ${bl.domain || '블로그'} 등 블로그(${bl.count}건)가 함께 인용됩니다.`,
      focusChannel: 'youtube',
      secondaryChannel: bl.influence >= of.influence ? 'blog' : 'official',
    };
  } else if (cm.influence >= 0.12 && cm.count >= 2) {
    archetype = {
      id: 'community',
      title: '동네 입소문·커뮤니티 상권',
      badge: '동네 입소문형',
      summary: `${cm.domain || '커뮤니티'} 등 동네 커뮤니티(${cm.count}건) 인용이 돋보입니다.${yt.count === 0 ? ' 영상·리뷰앱 인용은 0건입니다.' : ''}`,
      focusChannel: 'community',
      secondaryChannel: bl.influence >= of.influence ? 'blog' : 'official',
    };
  } else if (of.influence >= bl.influence && of.count > 0) {
    archetype = {
      id: 'map_focus',
      title: '지도·플레이스 집중 상권',
      badge: '지도 집중형',
      summary: `${of.domain || '지도·플레이스'} 등 지도 계열(${of.count}건) 인용이 핵심입니다. 정보 정비로 점수와 방어를 함께 챙기세요.`,
      focusChannel: 'official',
      secondaryChannel: playable.find(c => c.id !== 'official')?.id || 'blog',
    };
  } else if (bl.influence >= 0.25) {
    archetype = {
      id: 'blog_focus',
      title: '블로그 후기 주도 상권',
      badge: '블로그 주도형',
      summary: `${bl.domain || '블로그'} 등 블로그(${bl.count}건) 영향력이 가장 크고, 지도·플레이스(${of.count}건) 방어 조합이 탄탄합니다.`,
      focusChannel: 'blog',
      secondaryChannel: of.count > 0 ? 'official' : (playable[1]?.id || 'youtube'),
    };
  } else {
    const first = playable[0]?.id || 'blog';
    const second = playable[1]?.id || 'official';
    archetype = {
      id: 'mixed',
      title: '다채널 분산 상권',
      badge: '다채널 조합형',
      summary: 'AI 서비스마다 참고하는 출처가 흩어져 있어 두 채널 이상 조합과 지도 방어가 유리합니다.',
      focusChannel: first,
      secondaryChannel: second,
    };
  }

  // 단일 채널만 관측된 경우에도 콤보는 반드시 서로 다른 두 행동이다.
  if (archetype.focusChannel === archetype.secondaryChannel) {
    archetype.secondaryChannel = archetype.focusChannel === 'official' ? 'blog' : 'official';
  }
  archetype.comboLabel = [archetype.focusChannel, archetype.secondaryChannel]
    .map(id => CHANNEL_LABELS[id]).join(' + ');

  // 원시 건수 및 가중 인용 비중을 덮어쓰지 않고, 게임용 보너스를 따로 산출한다.
  const peak = playable[0].influence;
  const channelBonus = Object.fromEntries(playable.map(c => {
    const value = !peak ? 4.6 : c.id === archetype.focusChannel ? 5.1 : 3 * c.influence / peak;
    return [c.id, +value.toFixed(1)];
  }));

  // 실제 AI 서비스별 답변에서 구체적 단서(전화 제보)를 추출한다.
  const clueCandidates = [];
  for (const r of responses) {
    const rawDomains = Array.isArray(r.domains)
      ? r.domains
      : (r.citations || []).flatMap(c => Array(Number(c.count || 1)).fill(c.domain || domainOf(c))).filter(Boolean);
    if (!rawDomains.length) continue;

    const perDomain = new Map();
    for (const d of rawDomains) perDomain.set(d, (perDomain.get(d) || 0) + 1);
    const [topDom, topCnt] = [...perDomain.entries()].sort((a, b) => b[1] - a[1])[0];
    const bucket = classifyLocalDomain(topDom);
    const total = rawDomains.length;
    const allSame = topCnt === total;
    const entNames = (r.entities || []).map(e => (typeof e === 'string' ? e : e.name)).filter(Boolean).slice(0, 3);
    const targetChannel = bucket === 'other' ? archetype.focusChannel : bucket;

    // 비네이버지도 특이 단서(diningcode, daangn, blog 등)를 우선 노출
    const priority =
      (bucket === 'youtube' || bucket === 'community') ? 4 :
      (bucket === 'blog') ? 3 :
      (bucket === 'official') ? 2 : 1;

    const samePhrase = allSame
      ? `인용 링크 ${total}건이 모두 ${topDom}이었어요!`
      : `인용 ${total}건 중 ${topCnt}건이 ${topDom}이었어요!`;

    const rivalPhrase = entNames.length
      ? `${entNames.slice(0, 2).join(', ')} 등을 추천하면서 `
      : '';

    const otherNote = bucket === 'other'
      ? ` (${topDom}은 외부 사이트/자체 홈페이지라 게임에서는 ${CHANNEL_LABELS[targetChannel]}로 대응합니다.)`
      : '';

    clueCandidates.push({
      priority,
      topCnt,
      modelId: r.model_id,
      modelName: r.model_name || r.model_id,
      domain: topDom,
      count: topCnt,
      total,
      bucket,
      channel: targetChannel,
      channelLabel: CHANNEL_LABELS[targetChannel],
      rivals: entNames,
      headline: `${r.model_name || r.model_id} 답변 단서 포착`,
      dialogue: `사장님! 이번 주 ${r.model_name || r.model_id}의 ${regionName} ${leafName} 답변에서 ${rivalPhrase}${samePhrase}${otherNote}`,
      tip: `${CHANNEL_LABELS[targetChannel]} 홍보를 선택하면 단서 적중 보너스(+2.5점)가 붙습니다.`,
    });
  }

  // 서로 다른 채널/모델 위주로 최대 2개(2주차, 3주차) 선택
  clueCandidates.sort((a, b) => b.priority - a.priority || b.topCnt - a.topCnt);
  const clues = [];
  const usedChannels = new Set();
  for (const cand of clueCandidates) {
    if (clues.length >= 2) break;
    if (usedChannels.has(cand.channel) && clueCandidates.some(x => !usedChannels.has(x.channel))) continue;
    usedChannels.add(cand.channel);
    clues.push({ ...cand, week: clues.length === 0 ? 2 : 3 });
  }
  if (clues.length < 2) {
    for (const cand of clueCandidates) {
      if (clues.length >= 2) break;
      if (clues.some(c => c.modelId === cand.modelId && c.domain === cand.domain)) continue;
      clues.push({ ...cand, week: clues.length === 0 ? 2 : 3 });
    }
  }

  // 결산 화면용 실제 데이터 발견 사실 (최대 3줄)
  const findings = [];
  for (const c of clueCandidates.slice(0, 2)) {
    findings.push(
      c.count === c.total
        ? `${c.modelName} 답변의 인용 링크 ${c.total}건이 모두 ${c.domain}입니다.`
        : `${c.modelName} 답변의 인용 ${c.total}건 중 ${c.count}건이 ${c.domain}입니다.`
    );
  }
  if (of.count > 0 && !findings.some(f => f.includes('map.naver.com') || f.includes('place.naver.com'))) {
    findings.push(`지도·플레이스 계열(${of.domain}) 인용이 총 ${of.count}건(${of.share}%) 집계되었습니다.`);
  }
  const zeroChannels = ['blog', 'official', 'youtube', 'community'].filter(id => (byId[id]?.count || 0) === 0);
  if (zeroChannels.length && totalCites > 0) {
    findings.push(`이 상권에서 ${zeroChannels.map(id => CHANNEL_LABELS[id]).join(', ')} 인용은 이번 주 0건이었습니다.`);
  }
  if (!findings.length) {
    findings.push('이번 주 측정 응답에서 외부 인용 도메인이 집계되지 않았습니다.');
  }

  // 현실 창업/운영 점검 체크리스트 (광고 효과 보장 문구 금지, 확인 행동만 제시)
  const checklist = [];
  if (of.count > 0) {
    checklist.push('네이버 플레이스·지도 영업시간, 대표 메뉴, 최근 매장 사진 최신화 여부 확인');
  }
  if (yt.count > 0 && yt.domain) {
    checklist.push(`${yt.domain} 등 리뷰·예약 앱에 등록된 가게 정보와 메뉴·가격 확인`);
  }
  if (cm.count > 0 && cm.domain) {
    checklist.push(`${cm.domain} 등 동네 커뮤니티에서 우리 업종 관련 후기·질문 흐름 살펴보기`);
  }
  if (bl.count > 0) {
    checklist.push(`${bl.domain || '블로그'} 검색 시 대표 키워드와 방문 후기 노출 현황 점검`);
  }
  const otherTop = topDomains.find(d => d.bucket === 'other');
  if (otherTop && checklist.length < 4) {
    checklist.push(`기타 상위 인용 출처(${otherTop.domain}, ${otherTop.count}건)에 경쟁 가게가 어떻게 소개되는지 확인`);
  }
  checklist.push(`AI 답변에서 경쟁 가게가 어떤 특징으로 언급되는지 확인`);

  return {
    archetype,
    channelBonus,
    clues,
    findings: findings.slice(0, 3),
    checklist: checklist.slice(0, 4),
  };
}

// 최근 4주 관측치는 서비스 ID로 보관한다. 미측정과 0회 언급은 구분한다.
export function localRivals(data, models) {
  const entities = new Map();
  for (const e of [...(data.entities || []), ...(data.responses || []).flatMap(r => r.entities || [])]) {
    if (e.id && !entities.has(String(e.id))) entities.set(String(e.id), e);
  }
  const observations = new Map();
  for (const c of data.cells_4w?.cells || []) {
    if (!(c.trials > 0)) continue;
    const key = String(c.entity_id);
    if (!observations.has(key)) observations.set(key, {});
    const stats = observations.get(key);
    const row = stats[c.model_id] ??= { mentions: 0, trials: 0 };
    row.mentions += Number(c.mentions || 0);
    row.trials += Number(c.trials);
  }
  const rivals = [];
  for (const [id, e] of entities) {
    const stats = observations.get(id) || {};
    const mentions4w = Object.values(stats).reduce((n,s) => n + s.mentions, 0);
    const recent = (data.responses || []).filter(r => r.entities?.some(x => String(x.id) === id)).length;
    if (!mentions4w && !recent) continue;
    const strength = models.reduce((sum, m) => {
      const s = stats[m.id];
      return sum + (s ? s.mentions / s.trials * (m.weight ?? 1 / models.length) : 0);
    }, 0);
    rivals.push({ id, slug: e.slug || id, name: e.name, stats, mentions4w, strength, recent });
  }
  rivals.sort((a,b) => b.strength - a.strength || b.recent - a.recent || b.mentions4w - a.mentions4w);
  return rivals.slice(0, 8).map((r,i) => {
    const relative = rivals[0].strength ? r.strength / rivals[0].strength : r.recent / rivals[0].recent;
    return { ...r, score: +(48 + 36 * relative).toFixed(1), rank: i + 1, previousRank: i + 1 };
  });
}

export function sampleMarket(responses) {
  const data = { models: responses.map(r => ({model_id: r.model_id, name: r.model_name})), responses };
  return localMarket(data);
}
