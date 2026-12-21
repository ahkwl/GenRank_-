/**
 * GenRank.com API v2 서버 전용 클라이언트 + 디스크/메모리 캐시 + ETag 지원
 * - API 키는 오직 서버 환경변수(.env)에서만 읽으며 클라이언트로 절대 전달하지 않습니다.
 * - 일요일(주간 측정일) 호출 한도(10/min, 100/day)를 보호하기 위해 캐시 우선 + stale fallback을 제공합니다.
 */

import fs from 'node:fs';
import path from 'node:path';
import { AI_MODELS, SAMPLE_CATEGORIES, SAMPLE_EDITION_WEEK } from './sample-data.mjs';

const GENRANK_BASE_URL = 'https://www.genrank.com/api/v2';
const CACHE_DIR = path.resolve(process.cwd(), '.cache');
const CACHE_FILE = path.join(CACHE_DIR, 'genrank-cache.json');
const CARD_COLORS = [
  '#2563EB', '#059669', '#D97706', '#E11D48', '#7C3AED', '#0284C7',
  '#EA580C', '#0D9488', '#4F46E5', '#B91C1C', '#15803D', '#334155',
];
const CARD_EMOJIS = ['🏆', '⚡', '🔥', '💎', '🚀', '🌟', '🎯', '🛡️', '👑', '✨', '🌊', '🔮'];

export function loadEnvFile() {
  for (const filename of ['.env.local', '.env']) {
    const filePath = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

class GenRankClient {
  constructor() {
    this.cache = new Map();
    this.quotaInfo = null;
    this.lastLiveSyncAt = null;
    this.loadCacheFromDisk();
  }

  get apiKey() {
    return (process.env.GENRANK_API_KEY || '').trim();
  }

  get isLiveMode() {
    return this.apiKey.length > 0;
  }

  get ttlMs() {
    const sec = Number(process.env.CACHE_TTL_SECONDS || 21600);
    return (Number.isFinite(sec) && sec > 0 ? sec : 21600) * 1000;
  }

  loadCacheFromDisk() {
    try {
      if (!fs.existsSync(CACHE_FILE)) return;
      const parsed = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      for (const [k, v] of Object.entries(parsed)) {
        this.cache.set(k, v);
      }
    } catch {
      // 손상된 캐시 파일은 무시하고 새로 생성
    }
  }

  saveCacheToDisk() {
    try {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
      const obj = Object.fromEntries(this.cache.entries());
      fs.writeFileSync(CACHE_FILE, JSON.stringify(obj, null, 2), 'utf8');
    } catch {
      // 디스크 쓰기 불가 환경(서버리스 등)에서는 메모리 캐시만 유지
    }
  }

  getStatus() {
    return {
      mode: this.isLiveMode ? 'live' : 'sample',
      hasApiKey: this.isLiveMode,
      cacheEntries: this.cache.size,
      ttlSeconds: Math.round(this.ttlMs / 1000),
      lastLiveSyncAt: this.lastLiveSyncAt,
      quota: this.quotaInfo,
      attribution: '출처: GenRank.com',
    };
  }

  async fetchEndpoint(routePath, query = {}) {
    if (!this.isLiveMode) {
      throw new Error('NO_API_KEY');
    }

    const url = new URL(`${GENRANK_BASE_URL}${routePath}`);
    if (!query.language && routePath !== '/methodology') {
      url.searchParams.set('language', 'ko');
    }
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') {
        url.searchParams.set(k, String(v));
      }
    }

    const cacheKey = url.toString();
    const cached = this.cache.get(cacheKey);
    const now = Date.now();

    if (cached && now - cached.fetchedAt < this.ttlMs) {
      return { data: cached.data, fromCache: true, stale: false };
    }

    const headers = {
      Authorization: `Bearer ${this.apiKey}`,
      Accept: 'application/json',
    };
    if (cached?.etag) {
      headers['If-None-Match'] = cached.etag;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);

    try {
      const res = await fetch(url, { headers, signal: controller.signal });
      clearTimeout(timeout);

      // Rate-limit 메타데이터 기록 (API 키는 포함하지 않음)
      const qRem = res.headers.get('x-quota-remaining');
      const qLim = res.headers.get('x-quota-limit');
      const mRem = res.headers.get('x-quota-month-remaining');
      if (qRem || qLim || mRem) {
        this.quotaInfo = {
          dailyRemaining: qRem ? Number(qRem) : null,
          dailyLimit: qLim ? Number(qLim) : null,
          monthlyRemaining: mRem ? Number(mRem) : null,
          updatedAt: new Date().toISOString(),
        };
      }

      if (res.status === 304 && cached) {
        cached.fetchedAt = now;
        this.saveCacheToDisk();
        return { data: cached.data, fromCache: true, stale: false };
      }

      if (res.status === 429 || res.status >= 500) {
        if (cached) {
          return { data: cached.data, fromCache: true, stale: true, warning: `HTTP ${res.status}` };
        }
        const errBody = await res.json().catch(() => ({}));
        const err = new Error(errBody.error || `GenRank API 오류 (HTTP ${res.status})`);
        err.status = res.status;
        err.code = errBody.code || 'UPSTREAM_ERROR';
        err.retryAfter = Number(res.headers.get('retry-after') || errBody.retry_after_seconds || 30);
        throw err;
      }

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        const err = new Error(errBody.error || `GenRank API 요청 실패 (HTTP ${res.status})`);
        err.status = res.status;
        err.code = errBody.code || 'API_ERROR';
        throw err;
      }

      const data = await res.json();
      const etag = res.headers.get('etag') || null;
      this.lastLiveSyncAt = new Date().toISOString();
      this.cache.set(cacheKey, { data, etag, fetchedAt: now });
      this.saveCacheToDisk();

      return { data, fromCache: false, stale: Boolean(res.headers.get('x-genrank-stale')) };
    } catch (err) {
      clearTimeout(timeout);
      if (cached) {
        return { data: cached.data, fromCache: true, stale: true, warning: err.message };
      }
      throw err;
    }
  }

  /**
   * 카테고리 목록 조회 (실시간 API 키가 있으면 /categories 조회, 없으면 샘플 반환)
   */
  async listCategories(q = '') {
    if (!this.isLiveMode) {
      const lowered = q.trim().toLowerCase();
      const filtered = SAMPLE_CATEGORIES.filter((c) =>
        !lowered || c.name.toLowerCase().includes(lowered) || c.subtitle.toLowerCase().includes(lowered)
      );
      return {
        mode: 'sample',
        editionWeek: SAMPLE_EDITION_WEEK,
        fromCache: false,
        categories: filtered.map((c) => ({
          key: c.key,
          name: c.name,
          subtitle: c.subtitle,
          emoji: c.emoji,
          questionCount: c.questionCount,
          topBrands: c.topBrands,
        })),
      };
    }

    const res = await this.fetchEndpoint('/categories', {
      language: 'ko',
      q: q.trim() || undefined,
      limit: 60,
    });

    const rawItems = Array.isArray(res.data)
      ? res.data
      : res.data?.categories || res.data?.items || res.data?.data || [];

    const playable = rawItems
      .filter((item) => item && (item.key || item.slug))
      .slice(0, 40)
      .map((item, idx) => ({
        key: item.key || item.slug,
        name: item.name || item.label || item.key,
        subtitle: item.parent_name || item.group || 'GenRank 실시간 카테고리',
        emoji: CARD_EMOJIS[idx % CARD_EMOJIS.length],
        questionCount: item.question_count ?? item.questions_count ?? 0,
        topBrands: Array.isArray(item.top_entities || item.leaders || item.top_3)
          ? (item.top_entities || item.leaders || item.top_3).map((e) => (typeof e === 'string' ? e : e.name)).slice(0, 3)
          : [],
      }));

    return {
      mode: 'live',
      editionWeek: res.data?.week || res.data?.edition_week || SAMPLE_EDITION_WEEK,
      fromCache: res.fromCache,
      stale: res.stale,
      categories: playable,
    };
  }

  /**
   * 특정 카테고리의 아레나 덱 번들 생성
   * - 실시간 모드: /rankings, /matrix, /graph, /citations 4개 엔드포인트를 병렬 호출·캐싱 후 게임 덱으로 변환
   * - 샘플 모드: 동일한 구조의 프로토타입 데이터 반환
   */
  async getArenaDeck(categoryKey) {
    if (!this.isLiveMode) {
      const found = SAMPLE_CATEGORIES.find((c) => c.key === categoryKey) || SAMPLE_CATEGORIES[0];
      return {
        mode: 'sample',
        fromCache: false,
        stale: false,
        editionWeek: found.editionWeek,
        category: {
          key: found.key,
          name: found.name,
          subtitle: found.subtitle,
          emoji: found.emoji,
          questionCount: found.questionCount,
        },
        models: AI_MODELS,
        entities: found.entities,
        coMentions: found.coMentions,
        citations: found.citations,
        attribution: '출처: GenRank.com',
      };
    }

    const [rankRes, matrixRes, graphRes, citeRes] = await Promise.allSettled([
      this.fetchEndpoint(`/categories/${encodeURIComponent(categoryKey)}/rankings`, { language: 'ko', limit: 16 }),
      this.fetchEndpoint(`/categories/${encodeURIComponent(categoryKey)}/matrix`, { language: 'ko', limit: 16 }),
      this.fetchEndpoint(`/categories/${encodeURIComponent(categoryKey)}/graph`, { language: 'ko', nodes: 20, domains: 8 }),
      this.fetchEndpoint(`/categories/${encodeURIComponent(categoryKey)}/citations`, { language: 'ko', limit: 10, urls: 2 }),
    ]);

    if (rankRes.status === 'rejected') {
      throw rankRes.reason;
    }

    const rankPayload = rankRes.value.data || {};
    const matrixPayload = matrixRes.status === 'fulfilled' ? matrixRes.value.data || {} : {};
    const graphPayload = graphRes.status === 'fulfilled' ? graphRes.value.data || {} : {};
    const citePayload = citeRes.status === 'fulfilled' ? citeRes.value.data || {} : {};

    const editionWeek =
      rankPayload.week ||
      rankPayload.edition_week ||
      rankPayload.edition?.week ||
      citePayload.week ||
      SAMPLE_EDITION_WEEK;

    const rawRankings =
      rankPayload.rankings || rankPayload.items || rankPayload.entities || rankPayload.data || [];

    // Matrix에서 엔티티별 AI 모델 스코어 맵 추출 (방어적 매핑)
    const matrixMap = new Map();
    const matrixRows = matrixPayload.rows || matrixPayload.entities || matrixPayload.items || [];
    for (const row of matrixRows) {
      const entityKey = String(row.entity_id || row.id || row.slug || row.name || '').toLowerCase();
      const cells = row.surfaces || row.models || row.cells || {};
      matrixMap.set(entityKey, cells);
    }

    const normalizeSurfaceScore = (cells, patterns, fallbackScore) => {
      if (Array.isArray(cells)) {
        const hit = cells.find((c) => {
          const id = String(c.surface || c.model || c.id || c.name || '').toLowerCase();
          return patterns.some((p) => id.includes(p));
        });
        if (hit) {
          const rate = hit.mention_rate ?? hit.rate ?? (hit.trials ? (hit.mentions / hit.trials) * 100 : null);
          if (Number.isFinite(rate)) return Math.round(Math.max(15, Math.min(95, rate <= 1 ? rate * 100 : rate)));
        }
      } else if (cells && typeof cells === 'object') {
        for (const [k, v] of Object.entries(cells)) {
          const lk = k.toLowerCase();
          if (patterns.some((p) => lk.includes(p))) {
            const rawVal = typeof v === 'number'
              ? v
              : v?.mention_rate ?? v?.rate ?? (v?.trials ? (v.mentions / v.trials) * 100 : null);
            if (Number.isFinite(rawVal)) {
              return Math.round(Math.max(15, Math.min(95, rawVal <= 1 ? rawVal * 100 : rawVal)));
            }
          }
        }
      }
      return Math.round(Math.max(20, Math.min(90, fallbackScore)));
    };

    const entities = rawRankings.slice(0, 12).map((item, idx) => {
      const rank = Number(item.rank ?? idx + 1);
      const prevRank = Number(item.previous_rank ?? item.prev_rank ?? rank);
      const rawScore = Number(item.score ?? item.mention_rate ?? Math.max(30, 88 - idx * 4.5));
      const normScore = rawScore <= 1 ? rawScore * 100 : rawScore;
      const id = String(item.entity_id || item.id || item.slug || `entity-${idx + 1}`);
      const name = item.name || item.entity_name || id;
      const cells =
        matrixMap.get(id.toLowerCase()) ||
        matrixMap.get(String(name).toLowerCase()) ||
        null;

      return {
        id,
        name,
        tagline: `GenRank ${rank}위 브랜드`,
        rank,
        previousRank: prevRank,
        score: Number(normScore.toFixed(1)),
        emoji: CARD_EMOJIS[idx % CARD_EMOJIS.length],
        color: CARD_COLORS[idx % CARD_COLORS.length],
        surfaceScores: {
          chatgpt: normalizeSurfaceScore(cells, ['chatgpt', 'openai', 'gpt'], normScore * 0.96),
          naver_ai: normalizeSurfaceScore(cells, ['naver', '네이버'], normScore * 0.92),
          gemini: normalizeSurfaceScore(cells, ['gemini', 'google'], normScore * 0.95),
          claude: normalizeSurfaceScore(cells, ['claude', 'anthropic'], normScore * 0.94),
        },
        topCitation: ['blog', 'youtube', 'official', 'community'][idx % 4],
      };
    });

    // Co-mention 엣지 추출
    const entityIds = new Set(entities.map((e) => e.id));
    const rawEdges = graphPayload.edges || graphPayload.links || graphPayload.co_mentions || [];
    const coMentions = rawEdges
      .map((edge) => ({
        source: String(edge.source || edge.from || edge.entity_a || ''),
        target: String(edge.target || edge.to || edge.entity_b || ''),
        weight: Number(edge.weight ?? edge.co_mentions ?? edge.answers ?? 1),
        label: '실시간 공언급 콤보',
      }))
      .filter((e) => e.source && e.target && e.source !== e.target && entityIds.has(e.source) && entityIds.has(e.target))
      .slice(0, 14);

    // Citation 도메인 -> 스펠 카드 4종 변환
    const rawDomains = citePayload.domains || citePayload.citations || citePayload.items || [];
    const spellTemplates = [
      { id: 'blog', targetSurface: 'naver_ai', fallbackName: '네이버 블로그 공략', desc: '지정 아레나의 아군 카드 전원 +9' },
      { id: 'youtube', targetSurface: 'gemini', fallbackName: '유튜브 리뷰 바이럴', desc: '지정 아레나의 내 최약체 카드 파워 +14 부스트' },
      { id: 'official', targetSurface: 'chatgpt', fallbackName: '공식 홈페이지 SEO', desc: '지정 아레나의 상위권(1~4위) 카드 전원 +11' },
      { id: 'community', targetSurface: 'claude', fallbackName: '커뮤니티 입소문', desc: '지정 아레나의 언더독(5위 이하) 카드 전원 +13' },
    ];

    const citations = spellTemplates.map((tpl, i) => {
      const src = rawDomains[i];
      const domain = src?.domain || src?.host || tpl.id;
      const rawShare = Number(src?.share ?? src?.percentage ?? (30 - i * 5));
      const share = Math.round(rawShare <= 1 ? rawShare * 100 : rawShare);
      return {
        id: tpl.id,
        domain,
        name: src?.domain ? `${src.domain} 인용 부스트` : tpl.fallbackName,
        share: Number.isFinite(share) && share > 0 ? share : 25 - i * 4,
        targetSurface: tpl.targetSurface,
        desc: tpl.desc,
      };
    });

    return {
      mode: 'live',
      fromCache: rankRes.value.fromCache,
      stale: rankRes.value.stale,
      editionWeek,
      category: {
        key: categoryKey,
        name: rankPayload.category?.name || rankPayload.category_name || categoryKey,
        subtitle: 'GenRank API v2 실시간 데이터',
        emoji: '🏆',
        questionCount: rankPayload.question_count ?? entities.length,
      },
      models: AI_MODELS,
      entities,
      coMentions,
      citations,
      attribution: '출처: GenRank.com',
    };
  }
}

export const genrankClient = new GenRankClient();
