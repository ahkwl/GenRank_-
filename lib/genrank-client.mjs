/**
 * GenRank.com API v2 서버 전용 클라이언트 (2.12.0 스펙 완벽 호환)
 * - API 키(.env의 GENRANK_API_KEY)는 오직 서버에서만 읽으며 브라우저·저장소에 절대 노출하지 않습니다.
 * - 메모리 + 디스크(.cache/genrank-cache.json) 영구 캐시 + ETag(If-None-Match)
 * - GET /runs?language=ko 주기 확인으로 새 주 측정 완료 시 캐시 자동 갱신
 * - 429/503/타임아웃 시 만료 캐시 폴백 및 친절한 에러 메타데이터 반환
 */

import fs from 'node:fs';
import path from 'node:path';
import { AI_MODELS, SAMPLE_CATEGORIES, SAMPLE_EDITION_WEEK } from './sample-data.mjs';

const GENRANK_API_BASE = 'https://www.genrank.com/api/v2';
const GENRANK_WEB_BASE = 'https://www.genrank.com/ko-kr';
const CACHE_DIR = path.resolve(process.cwd(), '.cache');
const CACHE_FILE = path.join(CACHE_DIR, 'genrank-cache.json');
const RUN_CHECK_INTERVAL_MS = 15 * 60 * 1000; // 15분마다 /runs 확인 (일일 호출 절약)

export function genrankCategoryUrl(key) {
  return `${GENRANK_WEB_BASE}/c/${encodeURIComponent(key)}`;
}

export function genrankEntityUrl(slugOrId) {
  return `${GENRANK_WEB_BASE}/e/${encodeURIComponent(slugOrId)}`;
}

export function genrankQuestionUrl(slug) {
  return `${GENRANK_WEB_BASE}/q/${encodeURIComponent(slug)}`;
}

export function genrankRegionUrl(regionSlug, categoryKey = '') {
  if (categoryKey) {
    return `${GENRANK_WEB_BASE}/c/${encodeURIComponent(categoryKey)}/r/${encodeURIComponent(regionSlug)}`;
  }
  return `${GENRANK_WEB_BASE}/r/${encodeURIComponent(regionSlug)}`;
}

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
      if (!process.env[key] && val !== '') {
        process.env[key] = val;
      }
    }
  }
}

function classifySurfaceKey(modelId = '', name = '') {
  const s = `${modelId} ${name}`.toLowerCase();
  if (s.includes('chatgpt') || s.includes('openai') || s.includes('gpt')) return 'chatgpt';
  if (s.includes('naver') || s.includes('네이버')) return 'naver_ai';
  if (s.includes('gemini') || s.includes('google')) return 'gemini';
  if (s.includes('claude') || s.includes('anthropic')) return 'claude';
  return null;
}

function classifyCitationBucket(domain = '', type = '') {
  const d = String(domain).toLowerCase();
  const t = String(type).toLowerCase();
  if (d.includes('map.naver') || d.includes('place.naver') || d.includes('map.kakao') || d.includes('kakaomap')) {
    return 'official';
  }
  if (d.includes('blog.naver') || d.includes('tistory') || d.includes('brunch') || t === 'portal') {
    return 'blog';
  }
  if (
    d.includes('youtube') ||
    d.includes('youtu.be') ||
    d.includes('instagram') ||
    d.includes('tiktok') ||
    d.includes('diningcode') ||
    d.includes('siksinhot') ||
    d.includes('catchtable') ||
    d.includes('mangoplate') ||
    t === 'social'
  ) {
    return 'youtube';
  }
  if (
    t === 'community' ||
    d.includes('cafe.naver') ||
    d.includes('dcinside') ||
    d.includes('clien') ||
    d.includes('fmkorea') ||
    d.includes('theqoo') ||
    d.includes('reddit') ||
    d.includes('ppomppu') ||
    d.includes('superchart') ||
    d.includes('matple') ||
    d.includes('namu.wiki')
  ) {
    return 'community';
  }
  return 'official';
}

export const LOCAL_LEAF_LABELS = {
  'places-cafes': '동네 카페',
  'services-beauty-hair': '미용실',
  'services-health-dental': '치과',
  'services-events-florists': '꽃집',
  'services-fitness-gyms': '헬스장',
  'services-fitness-yoga': '요가·필라테스',
  'services-beauty-nails': '네일샵',
  'services-events-photography': '사진관',
  'services-pets-vets': '동물병원',
  'places-study-cafes': '스터디카페',
  'services-health-oriental': '한의원',
  'services-beauty-barber': '바버샵',
  'services-auto-wash': '세차장',
  'services-health-dermatology': '피부과',
  'services-beauty-skincare': '피부관리실',
  'services-beauty-spa': '스파·마사지',
  'services-health-orthopedics': '정형외과',
  'services-health-ent': '이비인후과',
  'services-health-ophthalmology': '안과',
  'services-health-obgyn': '산부인과',
  'services-realestate-agents': '부동산',
  'services-fitness-pt': 'PT 스튜디오',
  'services-home-cleaning': '청소 업체',
  'services-education-english': '영어 학원',
  'services-events-wedding': '웨딩홀·스튜디오',
  'services-beauty-waxing': '왁싱샵',
  'services-care-postpartum': '산후조리원',
  'services-health-mental': '정신건강의학과',
  'services-health-plastic-surgery': '성형외과',
  'services-health-urology': '비뇨의학과',
  'places-campsites': '캠핑장',
  'places-golf-courses': '골프장',
  'services-auto-body': '자동차 공업사',
  'services-auto-dealers': '중고차·딜러',
  'services-auto-repair': '카센터·정비소',
  'services-auto-tires': '타이어 전문점',
  'services-beauty-lashes': '속눈썹샵',
  'services-beauty-tattoo': '타투·반영구',
  'services-care-childcare': '아이돌봄',
  'services-care-funeral': '장례식장',
  'services-care-homecare': '방문요양',
  'services-care-senior': '요양원·실버케어',
  'services-education-art': '미술학원',
  'services-education-certification': '자격증 학원',
  'services-education-driving': '운전면허학원',
  'services-education-language': '외국어 학원',
  'services-education-math': '수학학원',
  'services-education-music': '음악학원',
  'services-education-study-abroad': '유학원',
  'services-education-test-prep': '입시·시험 학원',
  'services-education-tutoring': '과외·공부방',
  'services-events-banquet': '연회장·돌잔치',
  'services-events-catering': '케이터링',
  'services-fitness-golf': '스크린골프·레슨',
  'services-fitness-martial-arts': '무술·복싱 도장',
  'services-health-checkup': '건강검진센터',
  'services-health-fertility': '난임클리닉',
  'services-health-hair-transplant': '모발이식',
  'services-health-obesity': '비만클리닉',
  'services-health-opticians': '안경원',
  'services-health-pediatrics': '소아과',
  'services-home-electrical': '전기 수리',
  'services-home-hvac': '에어컨·냉난방',
  'services-home-landscaping': '조경·정원',
  'services-home-laundry': '세탁소',
  'services-home-move-in': '입주청소',
  'services-home-pest-control': '방역·해충퇴치',
  'services-home-plumbing': '배관·설비',
  'services-home-remodeling': '인테리어·리모델링',
  'services-home-roofing': '방수·지붕공사',
  'services-legal': '법률사무소',
  'services-legal-bankruptcy': '회생·파산 변호사',
  'services-legal-criminal': '형사 변호사',
  'services-legal-divorce': '이혼 변호사',
  'services-legal-estate': '상속 변호사',
  'services-legal-personal-injury': '손해배상 변호사',
  'services-legal-realestate': '부동산 변호사',
  'services-legal-school-violence': '학폭 변호사',
  'services-legal-scriveners': '법무사',
  'services-logistics-moving': '이삿짐센터',
  'services-pets-boarding': '애견호텔',
  'services-pets-funeral': '반려동물 장례',
  'services-pets-grooming': '애견미용실',
  'services-professional-accounting': '세무사·회계사',
  'services-professional-architecture': '건축사사무소',
  'services-professional-labor': '노무사',
};

export function getLocalLeafLabel(key = '') {
  if (LOCAL_LEAF_LABELS[key]) return LOCAL_LEAF_LABELS[key];
  const last = String(key).split('-').pop() || key;
  return last;
}

const PREFERRED_LOCAL_LEAVES = [
  'places-cafes',
  'services-beauty-hair',
  'services-events-florists',
  'services-fitness-gyms',
  'services-health-dental',
  'services-beauty-nails',
  'services-events-photography',
  'services-pets-vets',
  'places-study-cafes',
  'services-fitness-yoga',
  'services-beauty-barber',
  'services-auto-wash',
  'services-health-oriental',
  'services-health-dermatology',
];

const PREFERRED_REGION_SLUGS = [
  'seoul-gangnam',
  'seoul-mapo',
  'seoul-seongdong',
  'seoul-songpa',
  'seoul-dobong',
  'seoul-gwanak',
  'seoul-yeongdeungpo',
  'seoul-seocho',
  'seoul-yongsan',
  'seoul-jongno',
  'busan-haeundae',
  'busan-seomyeon',
  'incheon',
  'daegu',
  'daejeon',
  'gwangju',
  'jeju',
  'sejong',
];

const SAMPLE_REGIONS = [
  {
    id: 'sample-seoul-gangnam',
    slug: 'seoul-gangnam',
    name: '강남구',
    level: 'sigungu',
    leaves: PREFERRED_LOCAL_LEAVES.slice(0, 8).map((k) => ({ key: k, name: getLocalLeafLabel(k), published: true })),
    genrankUrl: 'https://www.genrank.com/ko-kr/r/seoul-gangnam',
  },
  {
    id: 'sample-seoul-dobong',
    slug: 'seoul-dobong',
    name: '도봉구',
    level: 'sigungu',
    leaves: PREFERRED_LOCAL_LEAVES.slice(0, 8).map((k) => ({ key: k, name: getLocalLeafLabel(k), published: true })),
    genrankUrl: 'https://www.genrank.com/ko-kr/r/seoul-dobong',
  },
  {
    id: 'sample-busan-haeundae',
    slug: 'busan-haeundae',
    name: '해운대구',
    level: 'sigungu',
    leaves: PREFERRED_LOCAL_LEAVES.slice(0, 8).map((k) => ({ key: k, name: getLocalLeafLabel(k), published: true })),
    genrankUrl: 'https://www.genrank.com/ko-kr/r/busan-haeundae',
  },
];

const SAMPLE_QUESTIONS = [
  {
    slug: 'cafe-franchise-best-value',
    categoryKey: 'cafe-franchise',
    text: '가성비 좋은 국내 프랜차이즈 카페 추천해줘',
    intent: 'best',
    weekStart: SAMPLE_EDITION_WEEK,
    responses: [
      {
        model_id: 'openai/gpt-5',
        model_name: 'ChatGPT',
        entities: ['스타벅스', '메가MGC커피', '컴포즈커피'],
        citations: [{ domain: 'starbucks.co.kr', title: '스타벅스 코리아 공식 안내', url: 'https://www.genrank.com/ko-kr/sources' }],
        excerpt: '대용량 가성비로는 메가MGC커피와 컴포즈커피가 가장 자주 추천되며, 매장 접근성과 멤버십 혜택 기준으로는 스타벅스가 꾸준히 1위로 언급됩니다.',
      },
      {
        model_id: 'naver/ai-briefing',
        model_name: '네이버 AI 브리핑',
        entities: ['메가MGC커피', '컴포즈커피', '빽다방'],
        citations: [{ domain: 'blog.naver.com', title: '가성비 커피 브랜드 메뉴 가격 비교', url: 'https://www.genrank.com/ko-kr/sources' }],
        excerpt: '네이버 블로그와 플레이스 후기 기준으로 메가MGC커피, 컴포즈커피, 빽다방이 2천원대 아메리카노 대표 브랜드로 집중 추천됩니다.',
      },
      {
        model_id: 'google/gemini',
        model_name: 'Gemini',
        entities: ['스타벅스', '투썸플레이스', '메가MGC커피'],
        citations: [{ domain: 'youtube.com', title: '프랜차이즈 카페 원두·메뉴 블라인드 테스트', url: 'https://www.genrank.com/ko-kr/sources' }],
        excerpt: '디저트와 공간 경험은 투썸플레이스·스타벅스, 합리적인 데일리 커피는 메가MGC커피가 상위권으로 꼽힙니다.',
      },
    ],
  },
  {
    slug: 'running-shoes-beginner-best',
    categoryKey: 'running-shoes',
    text: '입문자용 쿠션 좋은 러닝화 브랜드 추천해줘',
    intent: 'best',
    weekStart: SAMPLE_EDITION_WEEK,
    responses: [
      {
        model_id: 'openai/gpt-5',
        model_name: 'ChatGPT',
        entities: ['나이키', '호카', '아식스'],
        citations: [{ domain: 'nike.com', title: '나이키 페가수스 러닝 가이드', url: 'https://www.genrank.com/ko-kr/sources' }],
        excerpt: '입문자 데일리 트레이너로는 나이키 페가수스, 극강의 쿠셔닝은 호카 클리프톤, 발볼 안정감은 아식스 젤님버스가 대표적입니다.',
      },
      {
        model_id: 'naver/ai-briefing',
        model_name: '네이버 AI 브리핑',
        entities: ['아식스', '온러닝', '뉴발란스'],
        citations: [{ domain: 'blog.naver.com', title: '발볼 넓은 러너 입문 러닝화 비교 후기', url: 'https://www.genrank.com/ko-kr/sources' }],
        excerpt: '국내 러닝 블로그 후기에서는 한국인 발볼에 맞는 아식스와 뉴발란스, 최근 급부상한 온러닝의 추천 빈도가 높습니다.',
      },
    ],
  },
  {
    slug: 'productivity-ai-coding-tools',
    categoryKey: 'productivity-ai',
    text: '개발자와 기획자를 위한 AI 생산성 툴 추천해줘',
    intent: 'best',
    weekStart: SAMPLE_EDITION_WEEK,
    responses: [
      {
        model_id: 'anthropic/claude',
        model_name: 'Claude',
        entities: ['Claude', 'Cursor', '노션'],
        citations: [{ domain: 'community', title: '개발자 커뮤니티 AI 코딩 툴 실사용 비교', url: 'https://www.genrank.com/ko-kr/sources' }],
        excerpt: '코드 편집에는 Cursor와 Claude 조합, 문서·지식 관리에는 노션과 옵시디언이 가장 높은 실사용 만족도를 기록합니다.',
      },
      {
        model_id: 'google/gemini',
        model_name: 'Gemini',
        entities: ['Gemini', 'ChatGPT', 'Cursor'],
        citations: [{ domain: 'youtube.com', title: '2026 AI 생산성 툴 워크플로우 리뷰', url: 'https://www.genrank.com/ko-kr/sources' }],
        excerpt: '범용 어시스턴트는 ChatGPT와 Gemini, 코딩 자동화는 Cursor가 가장 많이 인용됩니다.',
      },
    ],
  },
];

class GenRankClient {
  constructor() {
    this.cache = new Map();
    this.quotaInfo = null;
    this.lastLiveSyncAt = null;
    this.latestCompletedWeek = null;
    this.lastRunCheckAt = 0;
    this.usedRoutes = new Set();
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
      if (parsed && parsed.meta) {
        this.latestCompletedWeek = parsed.meta.latestCompletedWeek || null;
        for (const [k, v] of Object.entries(parsed.entries || {})) {
          this.cache.set(k, v);
        }
      } else if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          this.cache.set(k, v);
        }
      }
    } catch {
      // 손상된 캐시는 무시
    }
  }

  saveCacheToDisk() {
    try {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
      const payload = {
        meta: {
          latestCompletedWeek: this.latestCompletedWeek,
          savedAt: new Date().toISOString(),
        },
        entries: Object.fromEntries(this.cache.entries()),
      };
      fs.writeFileSync(CACHE_FILE, JSON.stringify(payload, null, 2), 'utf8');
    } catch {
      // 읽기 전용 환경에서는 메모리 캐시만 유지
    }
  }

  getStatus() {
    return {
      mode: this.isLiveMode ? 'live' : 'sample',
      hasApiKey: this.isLiveMode,
      latestCompletedWeek: this.latestCompletedWeek || SAMPLE_EDITION_WEEK,
      cacheEntries: this.cache.size,
      ttlSeconds: Math.round(this.ttlMs / 1000),
      lastLiveSyncAt: this.lastLiveSyncAt,
      quota: this.quotaInfo,
      usedRoutes: Array.from(this.usedRoutes),
      attribution: '출처: GenRank.com',
    };
  }

  /**
   * GET /runs?language=ko 로 새 주 측정이 completed 되었는지 확인하고,
   * 새 주차가 나오면 기존 캐시를 비워 자동 갱신합니다.
   */
  async syncLatestRunIfNeeded() {
    if (!this.isLiveMode) return this.latestCompletedWeek || SAMPLE_EDITION_WEEK;
    const now = Date.now();
    if (now - this.lastRunCheckAt < RUN_CHECK_INTERVAL_MS && this.latestCompletedWeek) {
      return this.latestCompletedWeek;
    }
    this.lastRunCheckAt = now;
    try {
      const res = await this.fetchEndpoint('/runs', { language: 'ko', scope: 'national', weeks: 2 }, { bypassRunCheck: true, customTtlMs: 60000 });
      const runs = res.data?.runs || [];
      const completed = runs.find((r) => r.status === 'completed');
      if (completed?.week_start) {
        if (this.latestCompletedWeek && this.latestCompletedWeek !== completed.week_start) {
          // 새 주차 에디션 출시 감지 -> 이전 주차 캐시 일괄 갱신
          for (const key of Array.from(this.cache.keys())) {
            if (!key.includes('/runs')) this.cache.delete(key);
          }
          console.log(`[GenRank] 새 주 측정 감지(${this.latestCompletedWeek} -> ${completed.week_start}): 캐시 자동 갱신`);
        }
        this.latestCompletedWeek = completed.week_start;
        this.saveCacheToDisk();
      }
    } catch {
      // /runs 확인 실패 시 기존 캐시 유지
    }
    return this.latestCompletedWeek || SAMPLE_EDITION_WEEK;
  }

  async fetchEndpoint(routePath, query = {}, opts = {}) {
    if (!this.isLiveMode) {
      const err = new Error('GENRANK_API_KEY가 설정되지 않았습니다.');
      err.code = 'NO_API_KEY';
      err.status = 401;
      throw err;
    }

    if (!opts.bypassRunCheck) {
      await this.syncLatestRunIfNeeded();
    }

    this.usedRoutes.add(routePath);
    const url = new URL(`${GENRANK_API_BASE}${routePath}`);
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
    const effectiveTtl = opts.customTtlMs ?? this.ttlMs;

    if (cached && now - cached.fetchedAt < effectiveTtl) {
      return { data: cached.data, fromCache: true, stale: false, status: 200 };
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
      const res = await fetch(url, { headers, redirect: 'manual', signal: controller.signal });
      clearTimeout(timeout);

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
        return { data: cached.data, fromCache: true, stale: false, status: 304 };
      }

      // 301 병합된 엔티티 자동 추적
      if (res.status === 301) {
        const body301 = await res.json().catch(() => ({}));
        const keeper = body301?.redirected_to?.slug || body301?.redirected_to?.id;
        if (keeper && !opts._redirected) {
          const newPath = routePath.replace(/\/entities\/[^/]+/, `/entities/${encodeURIComponent(keeper)}`);
          return this.fetchEndpoint(newPath, query, { ...opts, _redirected: true });
        }
      }

      if (res.status === 429 || res.status >= 500) {
        if (cached) {
          return { data: cached.data, fromCache: true, stale: true, warning: `HTTP ${res.status}`, status: res.status };
        }
        const errBody = await res.json().catch(() => ({}));
        const err = new Error(errBody.error || `GenRank API 일시 제한 (HTTP ${res.status})`);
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

      return { data, fromCache: false, stale: Boolean(res.headers.get('x-genrank-stale')), status: 200 };
    } catch (err) {
      clearTimeout(timeout);
      if (cached) {
        return { data: cached.data, fromCache: true, stale: true, warning: err.message, status: 200 };
      }
      if (!opts._retried && !err.status && err.name !== 'AbortError') {
        await new Promise((r) => setTimeout(r, 350));
        return this.fetchEndpoint(routePath, query, { ...opts, _retried: true });
      }
      if (err.name === 'AbortError') {
        const te = new Error('GenRank API 응답이 지연되고 있습니다. 잠시 후 다시 시도해 주세요.');
        te.status = 504;
        te.code = 'TIMEOUT';
        throw te;
      }
      throw err;
    }
  }

  /**
   * 1) 카테고리 목록 및 검색 (GET /categories?language=ko)
   */
  async listCategories(q = '', limit = 40) {
    if (!this.isLiveMode) {
      const lowered = q.trim().toLowerCase();
      const filtered = SAMPLE_CATEGORIES.filter((c) =>
        !lowered ||
        c.name.toLowerCase().includes(lowered) ||
        c.subtitle.toLowerCase().includes(lowered) ||
        c.key.toLowerCase().includes(lowered) ||
        c.entities.some((e) => e.name.toLowerCase().includes(lowered))
      );
      return {
        mode: 'sample',
        editionWeek: SAMPLE_EDITION_WEEK,
        fromCache: false,
        total: filtered.length,
        categories: filtered.map((c) => ({
          key: c.key,
          name: c.name,
          subtitle: c.subtitle,
          questionCount: c.questionCount,
          brandCount: c.entities.length,
          topBrands: c.topBrands,
          leaders: c.entities.slice(0, 3).map((e) => ({ id: e.id, slug: e.id, name: e.name, score: e.score })),
          genrankUrl: genrankCategoryUrl(c.key),
        })),
      };
    }

    const query = { language: 'ko', limit: 200 };
    if (q.trim().length >= 2) query.q = q.trim();
    const res = await this.fetchEndpoint('/categories', query);
    const items = res.data?.categories || [];

    // 실제 브랜드 랭킹 & 모델별 매트릭스가 풍부한 세부(leaf) 브랜드 업종 우선 정렬
    const PREFERRED_ORDER = [
      'products-electronics',
      'products-food-coffee',
      'coffee',
      'software-productivity',
      'software-ai',
      'orgs-companies',
      'software',
      'services',
      'products',
      'digital-crypto',
    ];
    const rankScore = (c) => {
      const idx = PREFERRED_ORDER.indexOf(c.key);
      if (idx !== -1) return idx;
      // 세부 카테고리(parent_key 있음)이면서 브랜드/질문이 많은 순 우선
      if (c.parent_key && (c.brands || 0) >= 20 && (c.questions || 0) >= 4) {
        return 100 - Math.min(80, Math.floor((c.questions || 0) / 2));
      }
      return 500;
    };
    const ranked = items
      .filter((c) => c && c.key && (c.brands > 0 || (c.leaders && c.leaders.length > 0)))
      .sort((a, b) => rankScore(a) - rankScore(b))
      .slice(0, limit)
      .map((c) => ({
        key: c.key,
        name: c.name_ko || c.name_en || c.key,
        subtitle: c.geo_mode === 'city' ? '지역·로컬 지수 포함' : `${c.questions || 0}개 질문 · ${c.brands || 0}개 브랜드`,
        questionCount: c.questions || 0,
        regionalQuestions: c.regional_questions || 0,
        brandCount: c.brands || 0,
        topBrands: (c.leaders || []).map((l) => l.name).slice(0, 3),
        leaders: (c.leaders || []).slice(0, 3),
        genrankUrl: genrankCategoryUrl(c.key),
      }));

    return {
      mode: 'live',
      editionWeek: this.latestCompletedWeek || SAMPLE_EDITION_WEEK,
      fromCache: res.fromCache,
      stale: res.stale,
      total: res.data?.total ?? ranked.length,
      categories: ranked,
    };
  }

  /**
   * 2) 브랜드/엔티티 검색 (GET /entities/search?language=ko&q=...)
   */
  async searchEntities(q = '', limit = 12) {
    const trimmed = q.trim();
    if (trimmed.length < 2) {
      return { mode: this.isLiveMode ? 'live' : 'sample', entities: [], query: trimmed };
    }

    if (!this.isLiveMode) {
      const low = trimmed.toLowerCase();
      const hits = [];
      for (const cat of SAMPLE_CATEGORIES) {
        for (const e of cat.entities) {
          if (e.name.toLowerCase().includes(low) || e.id.toLowerCase().includes(low)) {
            hits.push({
              id: e.id,
              slug: e.id,
              name: e.name,
              rank: e.rank,
              categoryKey: cat.key,
              categoryName: cat.name,
              inclusionRate4w: Math.round(e.score),
              genrankUrl: genrankEntityUrl(e.id),
            });
          }
        }
      }
      return { mode: 'sample', editionWeek: SAMPLE_EDITION_WEEK, entities: hits.slice(0, limit), query: trimmed };
    }

    const res = await this.fetchEndpoint('/entities/search', { language: 'ko', q: trimmed, limit });
    const entities = (res.data?.entities || []).map((e) => {
      const primaryCat = (e.categories || [])[0] || null;
      return {
        id: e.id,
        slug: e.slug || e.id,
        name: e.name,
        website: e.website || null,
        categoryKey: primaryCat?.key || null,
        categoryName: primaryCat?.name_ko || primaryCat?.name_en || '분류 없음',
        inclusionRate4w: e.score_summary?.inclusion_rate_4w != null
          ? Math.round(e.score_summary.inclusion_rate_4w * 100)
          : null,
        mentions4w: e.score_summary?.mentions_4w ?? null,
        genrankUrl: genrankEntityUrl(e.slug || e.id),
      };
    });

    return {
      mode: 'live',
      editionWeek: this.latestCompletedWeek || SAMPLE_EDITION_WEEK,
      fromCache: res.fromCache,
      entities,
      query: trimmed,
    };
  }

  /**
   * 3) 카테고리 전체 브리핑 + 타이쿤 덱 번들 (rankings + matrix + graph + citations + questions)
   */
  async getArenaDeck(categoryKey) {
    if (!this.isLiveMode) {
      const found = SAMPLE_CATEGORIES.find((c) => c.key === categoryKey) || SAMPLE_CATEGORIES[0];
      const questions = SAMPLE_QUESTIONS.filter((q) => q.categoryKey === found.key);
      return {
        mode: 'sample',
        fromCache: false,
        stale: false,
        editionWeek: found.editionWeek,
        previousWeek: '2026-12-13',
        methodologyVersion: '7.1',
        category: {
          key: found.key,
          name: found.name,
          subtitle: found.subtitle,
          questionCount: found.questionCount,
          genrankUrl: genrankCategoryUrl(found.key),
        },
        models: AI_MODELS,
        entities: found.entities.map((e) => ({
          ...e,
          slug: e.id,
          genrankUrl: genrankEntityUrl(e.id),
        })),
        coMentions: found.coMentions,
        citations: found.citations,
        topDomains: found.citations.map((c) => ({
          domain: c.domain,
          name: c.name,
          share: c.share,
          bucket: c.id,
          urls: [],
        })),
        questions: questions.map((q) => ({
          slug: q.slug,
          text: q.text,
          intent: q.intent,
          genrankUrl: genrankQuestionUrl(q.slug),
        })),
        attribution: '출처: GenRank.com',
      };
    }

    const [rankRes, matrixRes, graphRes, citeRes, qRes] = await Promise.allSettled([
      this.fetchEndpoint(`/categories/${encodeURIComponent(categoryKey)}/rankings`, { language: 'ko', limit: 15 }),
      this.fetchEndpoint(`/categories/${encodeURIComponent(categoryKey)}/matrix`, { language: 'ko', limit: 15 }),
      this.fetchEndpoint(`/categories/${encodeURIComponent(categoryKey)}/graph`, { language: 'ko', nodes: 20, domains: 10 }),
      this.fetchEndpoint(`/categories/${encodeURIComponent(categoryKey)}/citations`, { language: 'ko', limit: 12, urls: 2 }),
      this.fetchEndpoint(`/categories/${encodeURIComponent(categoryKey)}/questions`, { language: 'ko', limit: 8 }),
    ]);

    if (rankRes.status === 'rejected') {
      throw rankRes.reason;
    }

    const rankData = rankRes.value.data || {};
    const matrixData = matrixRes.status === 'fulfilled' ? matrixRes.value.data || {} : {};
    const graphData = graphRes.status === 'fulfilled' ? graphRes.value.data || {} : {};
    const citeData = citeRes.status === 'fulfilled' ? citeRes.value.data || {} : {};
    const qData = qRes.status === 'fulfilled' ? qRes.value.data || {} : {};

    const editionWeek = rankData.week_start || citeData.week_start || this.latestCompletedWeek || SAMPLE_EDITION_WEEK;
    const catInfo = rankData.category || {};
    const catName = catInfo.name_ko || catInfo.name_en || categoryKey;

    // Matrix에서 엔티티별 4대 AI 노출률(0..100) 및 모델 가중치 합산·정규화 추출
    const surfaceDefs = matrixData.surfaces || [];
    const rawWeightSums = { chatgpt: 0, naver_ai: 0, gemini: 0, claude: 0 };
    for (const s of surfaceDefs) {
      const bucket = classifySurfaceKey(s.model_id, s.name);
      if (bucket && typeof s.weight === 'number' && s.weight > 0) {
        rawWeightSums[bucket] += s.weight;
      }
    }
    const sumW = rawWeightSums.chatgpt + rawWeightSums.naver_ai + rawWeightSums.gemini + rawWeightSums.claude;
    const surfaceWeights =
      sumW > 0
        ? {
            chatgpt: Number((rawWeightSums.chatgpt / sumW).toFixed(4)),
            naver_ai: Number((rawWeightSums.naver_ai / sumW).toFixed(4)),
            gemini: Number((rawWeightSums.gemini / sumW).toFixed(4)),
            claude: Number((rawWeightSums.claude / sumW).toFixed(4)),
          }
        : { chatgpt: 0.25, naver_ai: 0.31, gemini: 0.25, claude: 0.19 };

    const matrixById = new Map();
    const maxBucketRate = { chatgpt: 0.01, naver_ai: 0.01, gemini: 0.01, claude: 0.01 };
    for (const row of (matrixData.rows || [])) {
      const bucketTotals = {
        chatgpt: { m: 0, t: 0 },
        naver_ai: { m: 0, t: 0 },
        gemini: { m: 0, t: 0 },
        claude: { m: 0, t: 0 },
      };
      for (const cell of (row.cells || [])) {
        const sDef = surfaceDefs.find((sd) => sd.model_id === cell.model_id);
        const bucket = classifySurfaceKey(cell.model_id, sDef?.name || '');
        if (bucket) {
          bucketTotals[bucket].m += Number(cell.mentions || 0);
          bucketTotals[bucket].t += Number(cell.trials || 0);
        }
      }
      for (const bk of ['chatgpt', 'naver_ai', 'gemini', 'claude']) {
        if (bucketTotals[bk].t > 0) {
          const rate = bucketTotals[bk].m / bucketTotals[bk].t;
          if (rate > maxBucketRate[bk]) maxBucketRate[bk] = rate;
        }
      }
      matrixById.set(String(row.id), bucketTotals);
    }

    const rankings = rankData.rankings || [];
    const maxRawScore = rankings.reduce((mx, r) => Math.max(mx, Number(r.score || 0)), 1);

    const entities = rankings.slice(0, 12).map((r, idx) => {
      const rank = Number(r.rank ?? idx + 1);
      const prevRank = r.previous_rank != null ? Number(r.previous_rank) : rank;
      const rawScore = Number(r.score || 0);
      const normalizedScore = Number(((rawScore / maxRawScore) * 86).toFixed(1));
      const mBuckets = matrixById.get(String(r.id));

      const calcSurface = (k) => {
        if (mBuckets && mBuckets[k].t > 0) {
          const rawRate = mBuckets[k].m / mBuckets[k].t;
          // 광범위 업종(400+회 질의)에서도 브랜드별 상대 AI 강점이 선명히 드러나도록 상위 브랜드 대비 정규화
          const scaled = maxBucketRate[k] < 0.65 ? (rawRate / maxBucketRate[k]) * 86 : rawRate * 100;
          return Math.round(Math.max(12, Math.min(95, scaled)));
        }
        return Math.round(Math.max(15, Math.min(92, normalizedScore)));
      };

      const slug = r.slug || r.id;
      return {
        id: String(r.id),
        slug: String(slug),
        name: r.name,
        rank,
        previousRank: prevRank,
        rawScore: Number(rawScore.toFixed(2)),
        score: normalizedScore,
        surfaceScores: {
          chatgpt: calcSurface('chatgpt'),
          naver_ai: calcSurface('naver_ai'),
          gemini: calcSurface('gemini'),
          claude: calcSurface('claude'),
        },
        genrankUrl: genrankEntityUrl(slug),
      };
    });

    // Co-mention edges (실제 v2 스키마: edges[].a, edges[].b, edges[].answers)
    const entityIdSet = new Set(entities.map((e) => e.id));
    const coMentions = (graphData.edges || [])
      .filter((ed) => entityIdSet.has(String(ed.a)) && entityIdSet.has(String(ed.b)))
      .slice(0, 14)
      .map((ed) => ({
        source: String(ed.a),
        target: String(ed.b),
        weight: Number(ed.answers || 1),
        label: `공언급 ${ed.answers || 1}회`,
      }));

    // Citations -> 4개 을지로 기획 채널(blog/youtube/official/community) 실제 비율 집계
    const domains = citeData.domains || [];
    const bucketSums = { blog: 0, youtube: 0, official: 0, community: 0 };
    const bucketTopDomain = { blog: 'blog.naver.com', youtube: 'youtube.com', official: 'official-site', community: 'community' };
    const bucketBestCount = { blog: -1, youtube: -1, official: -1, community: -1 };

    for (const d of domains) {
      const b = classifyCitationBucket(d.domain, d.type);
      const count = Number(d.responses || 0);
      bucketSums[b] += count;
      if (count > bucketBestCount[b]) {
        bucketBestCount[b] = count;
        bucketTopDomain[b] = d.domain;
      }
    }
    const totalCiteResp = Math.max(1, bucketSums.blog + bucketSums.youtube + bucketSums.official + bucketSums.community);
    const toPct = (b, fallback) => {
      if (domains.length === 0) return fallback;
      return Math.max(8, Math.round((bucketSums[b] / totalCiteResp) * 100));
    };

    const citations = [
      { id: 'blog', domain: bucketTopDomain.blog, name: `블로그·포털 (${bucketTopDomain.blog})`, share: toPct('blog', 32), targetSurface: 'naver_ai' },
      { id: 'youtube', domain: bucketTopDomain.youtube, name: `유튜브·SNS (${bucketTopDomain.youtube})`, share: toPct('youtube', 24), targetSurface: 'gemini' },
      { id: 'official', domain: bucketTopDomain.official, name: `공식홈·미디어 (${bucketTopDomain.official})`, share: toPct('official', 24), targetSurface: 'chatgpt' },
      { id: 'community', domain: bucketTopDomain.community, name: `커뮤니티 후기 (${bucketTopDomain.community})`, share: toPct('community', 16), targetSurface: 'claude' },
    ];

    const topDomains = domains.slice(0, 8).map((d) => ({
      domain: d.domain,
      type: d.type,
      responses: d.responses,
      share: Math.max(1, Math.round((Number(d.responses || 0) / totalCiteResp) * 100)),
      bucket: classifyCitationBucket(d.domain, d.type),
      urls: (d.urls || []).slice(0, 2),
    }));

    const questions = (qData.questions || []).slice(0, 8).map((q) => ({
      slug: q.slug,
      text: q.text,
      intent: q.intent,
      weeksMeasured: q.weeks_measured || 0,
      genrankUrl: genrankQuestionUrl(q.slug),
    }));

    const models = AI_MODELS.map((m) => ({
      ...m,
      weight: surfaceWeights[m.id] ?? m.weight,
    }));

    return {
      mode: 'live',
      fromCache: rankRes.value.fromCache,
      stale: rankRes.value.stale,
      editionWeek,
      previousWeek: rankData.previous_week || null,
      methodologyVersion: rankData.methodology_version || '7.1',
      category: {
        key: categoryKey,
        name: catName,
        subtitle: `질문 ${questions.length}개+ · 상위 ${entities.length}개 브랜드`,
        questionCount: qData.total ?? questions.length,
        genrankUrl: genrankCategoryUrl(categoryKey),
      },
      models,
      entities,
      coMentions,
      citations,
      topDomains,
      questions,
      attribution: '출처: GenRank.com',
    };
  }

  /**
   * 4) 개별 브랜드 의뢰서 페이지용 상세 (GET /entities/{id}/overview?language=ko)
   */
  async getEntityOverview(idOrSlug) {
    if (!this.isLiveMode) {
      for (const cat of SAMPLE_CATEGORIES) {
        const found = cat.entities.find((e) => e.id === idOrSlug || e.name === idOrSlug);
        if (found) {
          const peers = cat.entities.slice(0, 5);
          const questions = SAMPLE_QUESTIONS.filter((q) => q.categoryKey === cat.key);
          return {
            mode: 'sample',
            editionWeek: cat.editionWeek,
            entity: {
              id: found.id,
              slug: found.id,
              name: found.name,
              website: null,
              site: null,
              genrankUrl: genrankEntityUrl(found.id),
            },
            primaryCategory: {
              key: cat.key,
              name: cat.name,
              rank: found.rank,
              previousRank: found.previousRank,
              score: found.score,
              genrankUrl: genrankCategoryUrl(cat.key),
            },
            surfaceScores: found.surfaceScores,
            categories: [{ key: cat.key, name: cat.name, rank: found.rank, total: cat.entities.length, genrankUrl: genrankCategoryUrl(cat.key) }],
            coMentions: cat.coMentions
              .filter((cm) => cm.source === found.id || cm.target === found.id)
              .map((cm) => {
                const otherId = cm.source === found.id ? cm.target : cm.source;
                const other = cat.entities.find((x) => x.id === otherId);
                return { id: otherId, slug: otherId, name: other?.name || otherId, answers: Math.round(cm.weight * 20), genrankUrl: genrankEntityUrl(otherId) };
              }),
            sources: cat.citations.map((c) => ({ domain: c.domain, type: c.id, answers: c.share })),
            questions: questions.map((q) => ({ slug: q.slug, text: q.text, inclusionRate: Math.round(found.score), genrankUrl: genrankQuestionUrl(q.slug) })),
            peers: peers.map((p) => ({ id: p.id, slug: p.id, name: p.name, rank: p.rank, score: p.score, genrankUrl: genrankEntityUrl(p.id) })),
            attribution: '출처: GenRank.com',
          };
        }
      }
      const err = new Error('해당 브랜드를 찾을 수 없습니다.');
      err.status = 404;
      err.code = 'NOT_FOUND';
      throw err;
    }

    const res = await this.fetchEndpoint(`/entities/${encodeURIComponent(idOrSlug)}/overview`, { language: 'ko' });
    const d = res.data || {};
    const ent = d.entity || {};
    const cats = d.categories || [];
    const primaryCat = cats[0] || null;
    const runs = d.runs || [];
    const completedRun = runs.find((r) => r.status === 'completed');
    const editionWeek = completedRun?.week_start || this.latestCompletedWeek || SAMPLE_EDITION_WEEK;

    // 질문별 모델 응답에서 4대 AI 노출률 집계
    const bucketAcc = {
      chatgpt: { m: 0, t: 0 },
      naver_ai: { m: 0, t: 0 },
      gemini: { m: 0, t: 0 },
      claude: { m: 0, t: 0 },
    };
    for (const q of (d.questions || [])) {
      for (const m of (q.models || [])) {
        const b = classifySurfaceKey(m.model_id, '');
        if (b) {
          bucketAcc[b].m += Number(m.mentions || 0);
          bucketAcc[b].t += Number(m.trials || 0);
        }
      }
    }
    const baseRate = Math.round((ent.score_summary?.inclusion_rate_4w ?? 0.45) * 100);
    const surfaceScores = {};
    for (const k of ['chatgpt', 'naver_ai', 'gemini', 'claude']) {
      surfaceScores[k] = bucketAcc[k].t > 0
        ? Math.round((bucketAcc[k].m / bucketAcc[k].t) * 100)
        : Math.max(10, Math.min(92, baseRate));
    }

    return {
      mode: 'live',
      fromCache: res.fromCache,
      editionWeek,
      entity: {
        id: ent.id || idOrSlug,
        slug: ent.slug || ent.id || idOrSlug,
        name: ent.name || idOrSlug,
        website: ent.website || ent.site?.host || null,
        site: ent.site || null, // 2.12.0 신기능: robots.txt / llms.txt / AI 크롤러 허용 상태
        inclusionRate4w: ent.score_summary?.inclusion_rate_4w != null ? Math.round(ent.score_summary.inclusion_rate_4w * 100) : baseRate,
        mentions4w: ent.score_summary?.mentions_4w ?? 0,
        genrankUrl: genrankEntityUrl(ent.slug || ent.id || idOrSlug),
      },
      primaryCategory: primaryCat
        ? {
            key: primaryCat.key,
            name: primaryCat.name_ko || primaryCat.name_en || primaryCat.key,
            rank: primaryCat.rank,
            total: primaryCat.total,
            score: primaryCat.score,
            genrankUrl: genrankCategoryUrl(primaryCat.key),
          }
        : null,
      surfaceScores,
      categories: cats.slice(0, 6).map((c) => ({
        key: c.key,
        name: c.name_ko || c.name_en || c.key,
        rank: c.rank,
        total: c.total,
        genrankUrl: genrankCategoryUrl(c.key),
      })),
      coMentions: (d.co_mentions || []).slice(0, 8).map((cm) => ({
        id: cm.id,
        slug: cm.slug || cm.id,
        name: cm.name,
        answers: cm.answers,
        genrankUrl: genrankEntityUrl(cm.slug || cm.id),
      })),
      sources: (d.sources || []).slice(0, 8),
      questions: (d.questions || []).slice(0, 8).map((q) => ({
        slug: q.slug,
        text: q.text,
        inclusionRate: Math.round((q.inclusion_rate_4w || 0) * 100),
        genrankUrl: genrankQuestionUrl(q.slug),
      })),
      regions: (d.regions || []).slice(0, 6).map((r) => ({
        ...r,
        genrankUrl: genrankRegionUrl(r.region_slug || r.region_id, r.category_key),
      })),
      trend: d.trend || [],
      attribution: '출처: GenRank.com',
    };
  }

  /**
   * 5) 개별 질문 페이지용 상세 (GET /questions/{slug}/results?language=ko)
   */
  async getQuestionResults(slug) {
    if (!this.isLiveMode) {
      const found = SAMPLE_QUESTIONS.find((q) => q.slug === slug) || SAMPLE_QUESTIONS[0];
      const cat = SAMPLE_CATEGORIES.find((c) => c.key === found.categoryKey) || SAMPLE_CATEGORIES[0];
      return {
        mode: 'sample',
        editionWeek: found.weekStart,
        question: {
          slug: found.slug,
          text: found.text,
          intent: found.intent,
          categoryKey: cat.key,
          categoryName: cat.name,
          genrankUrl: genrankQuestionUrl(found.slug),
          categoryGenrankUrl: genrankCategoryUrl(cat.key),
        },
        responses: found.responses,
        attribution: '출처: GenRank.com',
      };
    }

    const res = await this.fetchEndpoint(`/questions/${encodeURIComponent(slug)}/results`, { language: 'ko' });
    const d = res.data || {};
    const q = d.question || {};
    const modelNameMap = new Map((d.models || []).map((m) => [m.model_id, m.name || m.model_id]));
    const firstCatKey = (q.categories || [])[0] || null;

    return {
      mode: 'live',
      fromCache: res.fromCache,
      editionWeek: d.week_start || this.latestCompletedWeek || SAMPLE_EDITION_WEEK,
      question: {
        slug: q.slug || slug,
        text: q.text || slug,
        intent: q.intent || 'best',
        categoryKey: firstCatKey,
        categoryName: firstCatKey || '카테고리',
        genrankUrl: genrankQuestionUrl(q.slug || slug),
        categoryGenrankUrl: firstCatKey ? genrankCategoryUrl(firstCatKey) : GENRANK_WEB_BASE,
      },
      responses: (d.responses || []).slice(0, 6).map((r) => ({
        model_id: r.model_id,
        model_name: modelNameMap.get(r.model_id) || r.model_id,
        status: r.status,
        entities: (r.entities || []).slice(0, 6).map((e) => ({
          id: e.id,
          slug: e.slug || e.id,
          name: e.name,
          rank: e.rank,
          genrankUrl: genrankEntityUrl(e.slug || e.id),
        })),
        citations: (r.citations || []).slice(0, 4),
        excerpt: String(r.response_text || '').slice(0, 260),
      })),
      attribution: '출처: GenRank.com',
    };
  }

  /**
   * 6) 전국 동네/지역 목록 및 실측 가게 업종 (GET /regions?language=ko)
   */
  async listRegions(q = '') {
    const trimmed = q.trim().toLowerCase();
    if (!this.isLiveMode) {
      const filtered = SAMPLE_REGIONS.filter((r) => !trimmed || r.name.toLowerCase().includes(trimmed) || r.slug.includes(trimmed));
      return {
        mode: 'sample',
        editionWeek: SAMPLE_EDITION_WEEK,
        regions: filtered,
      };
    }

    const res = await this.fetchEndpoint('/regions', { language: 'ko' });
    const raw = res.data?.regions || [];
    const prefIdx = (slug) => {
      const i = PREFERRED_REGION_SLUGS.indexOf(slug);
      return i === -1 ? 999 : i;
    };
    const leafIdx = (k) => {
      const i = PREFERRED_LOCAL_LEAVES.indexOf(k);
      return i === -1 ? 999 : i;
    };

    const regions = raw
      .map((r) => {
        const pubLeaves = (r.leaves || [])
          .filter((l) => l.published)
          .sort((a, b) => leafIdx(a.key) - leafIdx(b.key))
          .map((l) => ({
            key: l.key,
            name: getLocalLeafLabel(l.key),
            weeksMeasured: l.weeks_measured || 1,
          }));
        return {
          id: r.id,
          slug: r.slug,
          name: r.name_ko || r.name_en || r.slug,
          nameEn: r.name_en || r.slug,
          level: r.level,
          aliases: r.aliases || [],
          leafCount: pubLeaves.length,
          leaves: pubLeaves,
          genrankUrl: `https://www.genrank.com/ko-kr/r/${encodeURIComponent(r.slug)}`,
        };
      })
      .filter((r) => r.leafCount > 0)
      .filter((r) => {
        if (!trimmed) return true;
        return (
          r.name.toLowerCase().includes(trimmed) ||
          r.slug.toLowerCase().includes(trimmed) ||
          r.aliases.some((a) => String(a).toLowerCase().includes(trimmed))
        );
      })
      .sort((a, b) => prefIdx(a.slug) - prefIdx(b.slug) || b.leafCount - a.leafCount);

    return {
      mode: 'live',
      fromCache: res.fromCache,
      editionWeek: this.latestCompletedWeek || SAMPLE_EDITION_WEEK,
      regions,
    };
  }

  /**
   * 7) 내 동네 가게 경영 덱 (GET /questions/{leaf}--{region}/results?language=ko)
   *    실제 그 동네 AI 추천 1~10등 가게 + 4대 AI 가중치 + 인용 출처 + 내 신규 가게(또는 실존 가게) 대결 구성
   */
  async getLocalShopDeck(regionSlug, leafKey, myShopName = '') {
    const regList = await this.listRegions('');
    const region =
      regList.regions.find((r) => r.slug === regionSlug) ||
      regList.regions[0] ||
      SAMPLE_REGIONS[0];

    const availableLeaves = region.leaves || [];
    const chosenLeaf =
      availableLeaves.find((l) => l.key === leafKey) ||
      availableLeaves.find((l) => l.key === 'places-cafes') ||
      availableLeaves[0] ||
      { key: 'places-cafes', name: '동네 카페' };

    const qSlug = `${chosenLeaf.key}--${region.slug}`;
    const leafName = chosenLeaf.name || getLocalLeafLabel(chosenLeaf.key);
    const defaultMyName = myShopName.trim() || `${region.name} 단골${leafName.replace(/^동네\s*/, '')}`;

    if (!this.isLiveMode) {
      const sampleCat = SAMPLE_CATEGORIES[0];
      const baseEntities = sampleCat.entities.slice(0, 5).map((e, idx) => ({
        ...e,
        slug: `${e.id}-${region.slug}`,
        rank: idx + 1,
        genrankUrl: genrankEntityUrl(`${e.id}-${region.slug}`),
      }));
      const myShop = {
        id: '__my_shop__',
        slug: '__my_shop__',
        name: defaultMyName,
        isNewShop: true,
        rank: baseEntities.length + 1,
        previousRank: baseEntities.length + 1,
        score: 48.0,
        surfaceScores: { chatgpt: 42, naver_ai: 46, gemini: 39, claude: 41 },
        genrankUrl: genrankQuestionUrl(qSlug),
      };
      return {
        mode: 'sample',
        isRegional: true,
        editionWeek: SAMPLE_EDITION_WEEK,
        region,
        leaf: { key: chosenLeaf.key, name: leafName, questionSlug: qSlug, questionText: `${region.name} ${leafName} 추천해 줘`, genrankUrl: genrankQuestionUrl(qSlug) },
        availableLeaves,
        category: {
          key: chosenLeaf.key,
          name: `${region.name} ${leafName}`,
          subtitle: `${region.name} 지역 실측 상권`,
          questionCount: 1,
          genrankUrl: genrankQuestionUrl(qSlug),
        },
        models: [
          { id: 'chatgpt', name: 'ChatGPT', weight: 0.18 },
          { id: 'naver_ai', name: '네이버 AI', weight: 0.44 },
          { id: 'gemini', name: 'Gemini', weight: 0.25 },
          { id: 'claude', name: 'Claude', weight: 0.13 },
        ],
        entities: [...baseEntities, myShop],
        coMentions: baseEntities.slice(0, 4).map((e, i) => ({
          source: '__my_shop__',
          target: e.id,
          weight: 5 - i,
          label: `${region.name} 상권 경쟁`,
        })),
        citations: [
          { id: 'blog', domain: 'blog.naver.com', name: '네이버 블로그 (blog.naver.com)', share: 36, targetSurface: 'naver_ai' },
          { id: 'official', domain: 'map.naver.com', name: '네이버 지도·플레이스 (map.naver.com)', share: 32, targetSurface: 'naver_ai' },
          { id: 'youtube', domain: 'diningcode.com', name: '유튜브·맛집/리뷰앱 (diningcode.com)', share: 18, targetSurface: 'chatgpt' },
          { id: 'community', domain: 'siksinhot.com', name: '동네 커뮤니티·후기 (siksinhot.com)', share: 14, targetSurface: 'claude' },
        ],
        topDomains: [
          { domain: 'blog.naver.com', share: 36, bucket: 'blog' },
          { domain: 'map.naver.com', share: 32, bucket: 'official' },
          { domain: 'diningcode.com', share: 18, bucket: 'youtube' },
          { domain: 'siksinhot.com', share: 14, bucket: 'community' },
        ],
        responses: SAMPLE_QUESTIONS[0].responses,
        questions: [{ slug: qSlug, text: `${region.name} ${leafName} 추천해 줘`, genrankUrl: genrankQuestionUrl(qSlug) }],
        attribution: '출처: GenRank.com',
      };
    }

    const res = await this.fetchEndpoint(`/questions/${encodeURIComponent(qSlug)}/results`, { language: 'ko' });
    const d = res.data || {};
    const q = d.question || {};
    const editionWeek = d.week_start || this.latestCompletedWeek || SAMPLE_EDITION_WEEK;

    // 1) 지역 질문 실제 모델 가중치 (4대 AI 버킷 합산 -> 합계 1.0)
    const rawW = { chatgpt: 0, naver_ai: 0, gemini: 0, claude: 0 };
    const modelNameMap = new Map();
    for (const m of (d.models || [])) {
      modelNameMap.set(m.model_id, m.name || m.model_id);
      const b = classifySurfaceKey(m.model_id, m.name);
      if (b && typeof m.weight === 'number' && m.weight > 0) {
        rawW[b] += m.weight;
      }
    }
    const sumW = rawW.chatgpt + rawW.naver_ai + rawW.gemini + rawW.claude;
    const weights =
      sumW > 0
        ? {
            chatgpt: Number((rawW.chatgpt / sumW).toFixed(4)),
            naver_ai: Number((rawW.naver_ai / sumW).toFixed(4)),
            gemini: Number((rawW.gemini / sumW).toFixed(4)),
            claude: Number((rawW.claude / sumW).toFixed(4)),
          }
        : { chatgpt: 0.18, naver_ai: 0.44, gemini: 0.25, claude: 0.13 };

    const models = AI_MODELS.map((m) => ({ ...m, weight: weights[m.id] ?? m.weight }));

    // 2) cells_4w.cells + responses에서 실제 동네 가게별 4대 AI 노출률 & 순위 산출
    const entityMeta = new Map();
    for (const e of (d.entities || [])) {
      entityMeta.set(String(e.id), { id: String(e.id), slug: e.slug || e.id, name: e.name });
    }
    for (const r of (d.responses || [])) {
      for (const e of (r.entities || [])) {
        if (!entityMeta.has(String(e.id))) {
          entityMeta.set(String(e.id), { id: String(e.id), slug: e.slug || e.id, name: e.name });
        }
      }
    }

    const statsByEntity = new Map();
    const ensureStat = (eid) => {
      if (!statsByEntity.has(eid)) {
        statsByEntity.set(eid, {
          chatgpt: { m: 0, t: 0 },
          naver_ai: { m: 0, t: 0 },
          gemini: { m: 0, t: 0 },
          claude: { m: 0, t: 0 },
          totalMentions: 0,
          rankBonus: 0,
        });
      }
      return statsByEntity.get(eid);
    };

    for (const cell of (d.cells_4w?.cells || [])) {
      const b = classifySurfaceKey(cell.model_id, modelNameMap.get(cell.model_id) || '');
      if (!b) continue;
      const st = ensureStat(String(cell.entity_id));
      const mCnt = Number(cell.mentions || 0);
      const tCnt = Number(cell.trials || 0);
      st[b].m += mCnt;
      st[b].t += tCnt;
      st.totalMentions += mCnt;
      if (mCnt > 0 && cell.mean_rank) {
        st.rankBonus += Math.max(0, 6 - Number(cell.mean_rank)) * 0.6;
      }
    }

    // 최신 주 responses 언급 가산 (cells_4w가 비었을 때도 안전하게 동작)
    for (const r of (d.responses || [])) {
      const b = classifySurfaceKey(r.model_id, modelNameMap.get(r.model_id) || '');
      if (!b) continue;
      for (const e of (r.entities || [])) {
        const st = ensureStat(String(e.id));
        if (st[b].t === 0) {
          st[b].m += 1;
          st[b].t += 1;
          st.totalMentions += 1;
        }
        st.rankBonus += Math.max(0, 6 - Number(e.rank || 5)) * 0.9;
      }
    }

    const scoredReal = [];
    for (const [eid, meta] of entityMeta.entries()) {
      const st = statsByEntity.get(eid);
      if (!st || st.totalMentions <= 0) continue;
      const surfaceRates = {};
      let weightedRaw = 0;
      for (const k of ['chatgpt', 'naver_ai', 'gemini', 'claude']) {
        const rate = st[k].t > 0 ? st[k].m / st[k].t : 0;
        surfaceRates[k] = rate;
        weightedRaw += rate * (weights[k] || 0.25);
      }
      const composite = weightedRaw * 82 + Math.min(12, st.rankBonus);
      scoredReal.push({ meta, surfaceRates, composite, totalMentions: st.totalMentions });
    }

    scoredReal.sort((a, b) => b.composite - a.composite || b.totalMentions - a.totalMentions);
    const topReal = scoredReal.slice(0, 8);
    const maxComp = Math.max(1, topReal[0]?.composite || 1);

    const realEntities = topReal.map((item, idx) => {
      const score = Number(Math.max(38, Math.min(86, (item.composite / maxComp) * 84)).toFixed(1));
      const ss = {};
      for (const k of ['chatgpt', 'naver_ai', 'gemini', 'claude']) {
        const rawPct = item.surfaceRates[k] * 100;
        // 해당 AI에서 한 번도 안 나왔으면 14~22, 나왔으면 실제 포함률 반영
        ss[k] = rawPct > 0 ? Math.round(Math.max(28, Math.min(94, rawPct * 0.85 + 12))) : Math.round(Math.max(14, Math.min(24, score * 0.28)));
      }
      return {
        id: item.meta.id,
        slug: item.meta.slug,
        name: item.meta.name,
        rank: idx + 1,
        previousRank: idx + 1,
        score,
        surfaceScores: ss,
        genrankUrl: genrankEntityUrl(item.meta.slug),
      };
    });

    // 내 신규 개업 가게를 실존 상위 5개 가게 바로 아래(6위)에 배치해 바로 1위 도전 가능하게!
    const fifthScore = realEntities[Math.min(4, realEntities.length - 1)]?.score || 55;
    const starterScore = Number(Math.max(36, Math.min(54, fifthScore - 5.5)).toFixed(1));
    const myShop = {
      id: '__my_shop__',
      slug: '__my_shop__',
      name: defaultMyName,
      isNewShop: true,
      rank: realEntities.length + 1,
      previousRank: realEntities.length + 1,
      score: starterScore,
      surfaceScores: {
        chatgpt: Math.round(starterScore * 0.78),
        naver_ai: Math.round(starterScore * 0.88),
        gemini: Math.round(starterScore * 0.75),
        claude: Math.round(starterScore * 0.72),
      },
      genrankUrl: genrankQuestionUrl(qSlug),
    };

    const entities = [...realEntities.slice(0, 5), myShop, ...realEntities.slice(5)];
    entities.sort((a, b) => b.score - a.score);
    entities.forEach((e, i) => {
      e.rank = i + 1;
    });

    // 3) 실제 responses[].citations에서 동네 인용 도메인 비중 집계
    const domainCounts = new Map();
    const bucketSums = { blog: 0, youtube: 0, official: 0, community: 0 };
    const bucketTopDomain = {
      blog: 'blog.naver.com',
      official: 'map.naver.com',
      youtube: 'diningcode.com',
      community: 'siksinhot.com',
    };
    const bucketBest = { blog: -1, youtube: -1, official: -1, community: -1 };

    for (const r of (d.responses || [])) {
      for (const c of (r.citations || [])) {
        if (!c?.domain) continue;
        const dom = String(c.domain).toLowerCase();
        domainCounts.set(dom, (domainCounts.get(dom) || 0) + 1);
      }
    }

    const totalCites = Math.max(1, [...domainCounts.values()].reduce((a, b) => a + b, 0));
    const sortedDomains = [...domainCounts.entries()].sort((a, b) => b[1] - a[1]);
    for (const [dom, cnt] of sortedDomains) {
      const b = classifyCitationBucket(dom, '');
      bucketSums[b] += cnt;
      if (cnt > bucketBest[b]) {
        bucketBest[b] = cnt;
        bucketTopDomain[b] = dom;
      }
    }

    const toPct = (b, fb) => (sortedDomains.length === 0 ? fb : Math.max(10, Math.round((bucketSums[b] / totalCites) * 100)));
    const citations = [
      { id: 'blog', domain: bucketTopDomain.blog, name: `네이버 블로그·후기 (${bucketTopDomain.blog})`, share: toPct('blog', 34), targetSurface: 'naver_ai' },
      { id: 'official', domain: bucketTopDomain.official, name: `네이버 지도·플레이스 (${bucketTopDomain.official})`, share: toPct('official', 30), targetSurface: 'naver_ai' },
      { id: 'youtube', domain: bucketTopDomain.youtube, name: `유튜브·맛집/리뷰앱 (${bucketTopDomain.youtube})`, share: toPct('youtube', 20), targetSurface: 'chatgpt' },
      { id: 'community', domain: bucketTopDomain.community, name: `동네 커뮤니티·입소문 (${bucketTopDomain.community})`, share: toPct('community', 16), targetSurface: 'claude' },
    ];

    const topDomains = sortedDomains.slice(0, 8).map(([domain, count]) => ({
      domain,
      count,
      share: Math.max(1, Math.round((count / totalCites) * 100)),
      bucket: classifyCitationBucket(domain, ''),
    }));

    // 4) 동네 경쟁사 연결 (주간 경쟁 가게 이벤트용)
    const coMentions = realEntities.slice(0, 4).map((e, idx) => ({
      source: '__my_shop__',
      target: e.id,
      weight: 5 - idx,
      label: `${region.name} 상권 경쟁`,
    }));

    const responses = (d.responses || []).slice(0, 6).map((r) => ({
      model_id: r.model_id,
      model_name: modelNameMap.get(r.model_id) || r.model_id,
      entities: (r.entities || []).slice(0, 5).map((e) => ({
        id: e.id,
        slug: e.slug || e.id,
        name: e.name,
        genrankUrl: genrankEntityUrl(e.slug || e.id),
      })),
      citations: (r.citations || []).slice(0, 4),
      excerpt: String(r.response_text || '').slice(0, 240),
    }));

    return {
      mode: 'live',
      isRegional: true,
      fromCache: res.fromCache,
      editionWeek,
      region,
      leaf: {
        key: chosenLeaf.key,
        name: leafName,
        questionSlug: q.slug || qSlug,
        questionText: q.text || `${region.name} ${leafName} 추천해 줘`,
        genrankUrl: genrankQuestionUrl(q.slug || qSlug),
      },
      availableLeaves,
      category: {
        key: chosenLeaf.key,
        name: `${region.name} ${leafName}`,
        subtitle: `${region.name} 실제 동네 상권`,
        questionCount: 1,
        genrankUrl: genrankQuestionUrl(q.slug || qSlug),
      },
      models,
      entities,
      coMentions,
      citations,
      topDomains,
      responses,
      questions: [
        {
          slug: q.slug || qSlug,
          text: q.text || `${region.name} ${leafName} 추천해 줘`,
          genrankUrl: genrankQuestionUrl(q.slug || qSlug),
        },
      ],
      attribution: '출처: GenRank.com',
    };
  }
}

export const genrankClient = new GenRankClient();
