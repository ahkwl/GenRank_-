import test from 'node:test';
import assert from 'node:assert/strict';
import { localMarket, localRivals, classifyLocalDomain } from '../lib/local-market.mjs';
import { genrankClient } from '../lib/genrank-client.mjs';
import { renderRegionShopPage } from '../lib/ssr-templates.mjs';
import { EuljiroTycoon, buildChannelDefs } from '../public/euljiro/app.js';
import { computeShopStage } from '../public/euljiro/shop-canvas.js';

const hosts = ['blog.naver.com', 'm.place.naver.com', 'diningcode.com', 'daangn.com'];
function fixture(domains) {
  const models = ['gpt','gemini','claude','google-ai-overview','naver-ai-mode','naver-ai-overview']
    .map(model_id => ({ model_id, name: model_id, weight: 1 / 6 }));
  return {
    models, week_start: '2026-12-20',
    responses: models.map(({model_id}, i) => ({
      model_id, entities: [{ id: 'store', name: '가게' }],
      citations: i ? [] : domains.map(domain => ({ domain })),
    })),
    cells_4w: { cells: models.slice(0, 5).map(({model_id}, i) => ({
      entity_id: 'store', model_id, trials: 4, mentions: i,
    })) },
  };
}

// 실제 API 요청 없이 저장된 응답 또는 테스트 입력으로 지역 덱을 만든다.
async function build(data, slug = 'region', key = 'leaf') {
  const client = Object.create(genrankClient, { isLiveMode: { value: true } });
  client.listRegions = async () => ({ regions: [{ slug, name: slug, leaves: [{ key, name: key }] }] });
  client.fetchEndpoint = async () => ({ data });
  return client.getLocalShopDeck(slug, key);
}

function match(deck) {
  const game = Object.assign(Object.create(EuljiroTycoon.prototype), {
    deck, isRegional: true, channels: buildChannelDefs(true), el: {},
    renderAll(){}, openEndingModal(){}, playStampAndMemoFx(){},
    setTicker(){}, closeModal(){}, updateBrandPillsSelection(){},
  });
  game.startMatch('__my_shop__');
  return game;
}

function verifyWin(deck) {
  const game = match(deck);
  const {focusChannel: best, secondaryChannel: second} = deck.insights.archetype;
  assert.notEqual(best, second);
  function stamp(channel) {
    game.selectedChannel = channel;
    const before = game.getClient().score;
    const gain = game.localGain(channel);
    game.executeProposal();
    assert.equal(game.getClient().score, +(before + gain).toFixed(1));
    assert.ok(game.state.budget >= 0);
  }
  for (let week = 1; week <= 4; week++) {
    if (week < 4) {
      stamp(week === 1 ? second : best);
      game.executePhonePitch();
    } else {
      stamp(best);
      stamp('official');
    }
    assert.equal(game.state.ap, 0);
    game.endWeek();
  }
  assert.ok(game.state.finished && game.state.trust > 0);
  assert.equal(game.getClient().rank, 1);
  return [best, game.getClient().score, game.state.entities[1].score];
}

test('도메인 경계, 기타, 반올림, 인용 0건', () => {
  const m = localMarket(fixture(['notblog.naver.com','map.naver.com.evil.test',hosts[0],hosts[1],hosts[1],'x.tistory.com']));
  assert.deepEqual(m.citations.map(c => c.count), [2,2,0,0,2]);
  assert.equal(m.citations.reduce((n,c) => n + c.share, 0), 100);
  assert.equal(m.topDomains.reduce((n,c) => n + c.share, 0), 100);
  assert.ok(localMarket(fixture([])).citations.every(c => c.share === 0));
});

test('6개 서비스 구분, 0회 언급과 미측정 구분, SSR', async () => {
  const data = fixture(hosts);
  const [rival] = localRivals(data, localMarket(data).models);
  assert.equal(rival.stats.gpt.mentions, 0);
  assert.equal(rival.stats['naver-ai-mode'].mentions, 4);
  assert.equal(rival.stats['naver-ai-overview'], undefined);
  const deck = await build(data);
  const html = renderRegionShopPage({ origin:'https://example.test', regionsRes:{regions:[deck.region]}, deck });
  assert.equal(html.match(/class="response-sheet"/g).length, 6);
  assert.match(html, /순위·점수·홍보 효과는 가상/);
  await assert.rejects(build({}), /비교할 가게/);
});

test('각 채널 집중, 동률, 기타만 존재, 인용 없음 모두 승리 가능', async () => {
  for (const domains of [...hosts.map(host => [host]), hosts, ['unknown.org'], []]) {
    verifyWin(await build(fixture(domains)));
  }
});

test('방어로 주간 추격 차단, 무행동 시 폐업', async () => {
  const game = match(await build(fixture(hosts)));
  game.selectedChannel = 'official';
  game.executeProposal();
  game.endWeek();
  assert.equal(game.state.entities[0].score, 84);
  assert.equal(game.state.trust, 3);
  for (let i = 0; i < 3; i++) game.endWeek();
  assert.ok(game.state.finished);
  assert.equal(game.state.trust, 0);
});

test('키 없이 연습 모드에서도 승리 가능', async () => {
  const client = Object.create(genrankClient, { isLiveMode: { value: false } });
  verifyWin(await client.getLocalShopDeck('seoul-gangnam','places-cafes'));
});

// 가상 응답만으로 재현한다. 개인 캐시와 실제 가게 정보는 배포하지 않는다.
const scenarios = [
  ['review_app', 'youtube', ['diningcode.com', 'fresha.com', 'diningcode.com']],
  ['blog_focus', 'blog', ['blog.naver.com', 'blog.naver.com']],
  ['community', 'community', ['kin.naver.com', 'daangn.com', 'daangn.com']],
  ['map_focus', 'official', ['map.naver.com', 'm.place.naver.com']],
];
function scenario(domains) {
  const data = fixture(domains);
  data.models[0].weight = 0.4;
  for (const m of data.models.slice(1)) m.weight = 0.12;
  data.responses[1].citations = [{ domain:'blog.naver.com' }];
  data.responses[2].citations = [{ domain:'map.naver.com' }];
  return data;
}

function blogOnly(deck) {
  const game = match(deck);
  for (let week = 1; week <= 4; week++) {
    game.selectedChannel = 'blog';
    game.executeProposal();
    if (week < 4) game.executePhonePitch();
    else {
      game.selectedChannel = 'official';
      game.executeProposal();
    }
    game.endWeek();
  }
  return game.getClient().rank;
}

for (const [type, focus, domains] of scenarios) {
  test(`${type} 주력 채널과 승리 경로`, async () => {
    const deck = await build(scenario(domains));
    assert.equal(deck.insights.archetype.id, type);
    assert.equal(verifyWin(deck)[0], focus);
    if (focus !== 'blog') assert.ok(blogOnly(deck) > 1);
    else assert.equal(blogOnly(deck), 1);
  });
}

test('업종별 출처 분류와 2주차 제보·콤보 보너스', async () => {
  assert.equal(classifyLocalDomain('fresha.com'), 'youtube');
  assert.equal(classifyLocalDomain('kin.naver.com'), 'community');
  for (const [slug, , domains] of scenarios) {
    const deck = await build(scenario(domains));
    assert.ok(deck.insights.clues.length >= 1, `${slug} 전화 단서 존재`);
    assert.ok(deck.insights.findings.length >= 1, `${slug} 결산 사실 존재`);
    assert.ok(deck.insights.checklist.length >= 2, `${slug} 실전 체크리스트 존재`);

    // 콤보 + 2주차 단서 보너스 일치 검증
    const game = match(deck);
    const arch = deck.insights.archetype;
    game.selectedChannel = arch.focusChannel;
    game.executeProposal();
    assert.equal(game.state.comboDone, false);
    assert.equal(game.willTriggerCombo(arch.secondaryChannel), true);
    const beforeCombo = game.getClient().score;
    const expectedComboGain = game.localGain(arch.secondaryChannel);
    game.selectedChannel = arch.secondaryChannel;
    game.executeProposal();
    assert.equal(game.state.comboDone, true);
    assert.equal(game.getClient().score, +(beforeCombo + expectedComboGain).toFixed(1));
    game.endWeek();

    // 2주차 단서 청취 후 보너스 정확도 검증
    const clue = game.getActiveWeekClue();
    assert.ok(clue, `${slug} 2주차 전화 단서 존재`);
    const gainBefore = game.localGain(clue.channel);
    game.state.heardClueWeeks[2] = true;
    const gainAfter = game.localGain(clue.channel);
    assert.equal(+(gainAfter - gainBefore).toFixed(1), 2.5);
    const scoreBefore = game.getClient().score;
    game.selectedChannel = clue.channel;
    game.executeProposal();
    assert.equal(game.getClient().score, +(scoreBefore + gainAfter).toFixed(1));
    assert.equal(game.state.clueClaimedWeeks[2], true);
  }
});

test('픽셀 가게 성장 0~4단계 및 친구 도전장 SSR 렌더링', async () => {
  assert.equal(computeShopStage({ score: 44, rank: 6, trust: 0 }), 0);
  assert.equal(computeShopStage({ score: 44, rank: 6, trust: 3 }), 1);
  assert.equal(computeShopStage({ score: 62, rank: 5, trust: 3 }), 2);
  assert.equal(computeShopStage({ score: 76, rank: 3, trust: 3 }), 3);
  assert.equal(computeShopStage({ score: 91, rank: 1, trust: 3 }), 4);

  const deck = await build(fixture(hosts));
  const html = renderRegionShopPage({
    origin: 'https://example.test',
    regionsRes: { regions: [deck.region] },
    deck,
    challenge: { shop: '달빛커피', score: 93.4, rank: 1, grade: 'S' },
  });
  assert.match(html, /도전장 도착/);
  assert.match(html, /달빛커피/);
  assert.match(html, /93\.4점/);
  assert.match(html, /id="shop-stage-canvas"/);
  assert.match(html, /id="share-card-canvas"/);
  assert.match(html, /id="intel-modal"/);
});

test('같은 주차·모드의 도전장만 승패 비교', async () => {
  const deck = await build(fixture(hosts));
  for (const [week, mode, valid] of [[deck.editionWeek,'live',true],['2026-12-13','live',false],[deck.editionWeek,'sample',false],['','',false]]) {
    const challenge = { week, mode, shop:'도전', score:88, rank:2, grade:'A' };
    const html = renderRegionShopPage({origin:'https://example.test', regionsRes:{regions:[deck.region]}, deck, challenge});
    assert.equal(html.includes('기록만 표시합니다'), !valid);
    assert.equal(html.includes('"challenge":null'), !valid);
  }
});

if (process.env.CHECK_MARKETS === '1') {
  let count = 0;
  for (const [url, entry] of genrankClient.cache) {
    const result = new URL(url).pathname.match(/questions\/([^/]+)--([^/]+)\/results$/);
    if (!result) continue;
    count++;
    const [, key, slug] = result;
    test(`저장된 지역 응답 · ${slug} ${key}`, async t => {
      const deck = await build(entry.data, slug, key);
      const [channel, score, rival] = verifyWin(deck);
      t.diagnostic(`${deck.editionWeek} · ${channel} · ${score} 대 ${rival} · 블로그 반복 ${blogOnly(deck)}위`);
    });
  }
  assert.ok(count, '검증할 지역 응답 캐시가 없습니다.');
}

test('지역 게임 UI의 버튼, 상태, 결산 영역은 한 번씩 렌더링된다', async () => {
  const deck = await build(fixture(hosts));
  const html = renderRegionShopPage({origin:'https://example.test', regionsRes:{regions:[deck.region]}, deck});
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length, new Set(ids).size);
  for (const id of ['change-shop','quick-settings','hud-week','hud-trust','action-preview',
    'shop-rank','gap-label','btn-intel-call','match-dialog','action-history','btn-end-card-dl']) {
    assert.ok(ids.includes(id), id);
  }
  assert.equal(html.match(/data-channel="/g).length, 4);
});

test('공개 도전 링크의 점수를 검증하고 가게명은 텍스트로 표시한다', async () => {
  const { parseChallenge, renderChallengeBanner, sameEdition } = await import('../public/euljiro/challenge.js');
  const params = new URLSearchParams({ challenge_shop: '<img src=x>', challenge_score: '91.56',
    challenge_week: '2026-12-27', challenge_mode: 'live' });
  const value = parseChallenge(params);
  const deck = { editionWeek: '2026-12-27', mode: 'live', category: { name: '카페' } };
  assert.equal(value.score, 91.6);
  assert.equal(sameEdition(value, deck), true);
  assert.doesNotMatch(renderChallengeBanner(value, deck), /<img/);
  for (const score of ['NaN', '0', '101']) {
    params.set('challenge_score', score);
    assert.equal(parseChallenge(params), null);
  }
});
