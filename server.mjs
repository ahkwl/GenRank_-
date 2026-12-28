import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { genrankClient, loadEnvFile } from './lib/genrank-client.mjs';
import { renderEuljiroOgPng } from './lib/og-image.mjs';
import {
  renderBrandPage,
  renderCategoryPage,
  renderErrorPage,
  renderHomePage,
  renderQuestionPage,
  renderRegionShopPage,
} from './lib/ssr-templates.mjs';

loadEnvFile();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const SPRITES_DIR = path.join(__dirname, 'geo-tycoon', 'assets', 'sprites');
const FONTS_DIR = path.join(__dirname, 'geo-tycoon', 'assets', 'fonts');
const TYCOON_WEB_DIR = path.join(__dirname, 'geo-tycoon', 'build', 'web');
const PORT = Number(process.env.PORT || 3000);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.pck': 'application/octet-stream',
};

function parseChallenge(searchParams) {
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

function getOrigin(req) {
  const proto = req.headers['x-forwarded-proto'] || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host || `127.0.0.1:${PORT}`;
  return `${proto}://${host}`;
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

function sendHtml(res, statusCode, html) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'public, max-age=60',
  });
  res.end(html);
}

function serveStaticFile(reqPath, res, baseDir) {
  const safePath = path.normalize(reqPath === '/' || reqPath === '' ? '/index.html' : reqPath).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(baseDir, safePath);

  if (!filePath.startsWith(baseDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheHeader = (ext === '.png' || ext === '.ttf') ? 'public, max-age=86400' : 'no-cache';
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(500);
      res.end('Internal Server Error');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': cacheHeader });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const origin = getOrigin(req);
  const url = new URL(req.url || '/', origin);
  const { pathname } = url;

  try {
    // ===== 1. SEO: robots.txt & sitemap.xml & 동적 PNG OG 이미지 =====
    if (pathname === '/robots.txt' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
      return;
    }

    if (pathname === '/sitemap.xml' && req.method === 'GET') {
      const [regList, catList] = await Promise.all([
        genrankClient.listRegions('').catch(() => ({ regions: [] })),
        genrankClient.listCategories('', 15).catch(() => ({ categories: [] })),
      ]);
      const urls = [`${origin}/`];
      for (const r of (regList.regions || []).slice(0, 18)) {
        urls.push(`${origin}/r/${encodeURIComponent(r.slug)}`);
        for (const l of (r.leaves || []).slice(0, 3)) {
          urls.push(`${origin}/r/${encodeURIComponent(r.slug)}/${encodeURIComponent(l.key)}`);
        }
      }
      for (const c of (catList.categories || []).slice(0, 12)) {
        urls.push(`${origin}/c/${encodeURIComponent(c.key)}`);
        for (const l of (c.leaders || []).slice(0, 2)) {
          urls.push(`${origin}/b/${encodeURIComponent(l.slug || l.id)}`);
        }
      }
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
        .map((u) => `  <url><loc>${u.replaceAll('&', '&amp;')}</loc></url>`)
        .join('\n')}\n</urlset>`;
      res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' });
      res.end(xml);
      return;
    }

    if (pathname === '/og.png' && req.method === 'GET') {
      const accent = url.searchParams.get('accent') === 'green' ? 'green' : 'red';
      const barsParam = (url.searchParams.get('bars') || '68,81,63,56')
        .split(',')
        .map((n) => Number(n) || 55);
      const png = renderEuljiroOgPng({ bars: barsParam, accent });
      res.writeHead(200, {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=3600',
      });
      res.end(png);
      return;
    }

    // ===== 2. 정적 자산 (pxl 픽셀 스프라이트 · 둥근모꼴 폰트 · 웹 네이티브 CSS/JS · Godot 빌드) =====
    if (pathname.startsWith('/sprites/')) {
      return serveStaticFile(pathname.replace(/^\/sprites/, ''), res, SPRITES_DIR);
    }
    if (pathname.startsWith('/fonts/')) {
      return serveStaticFile(pathname.replace(/^\/fonts/, ''), res, FONTS_DIR);
    }
    if (pathname.startsWith('/euljiro/') || pathname.startsWith('/css/') || pathname.startsWith('/js/')) {
      return serveStaticFile(pathname, res, PUBLIC_DIR);
    }
    if (pathname === '/tycoon') {
      res.writeHead(302, { Location: '/tycoon/' });
      res.end();
      return;
    }
    if (pathname.startsWith('/tycoon/')) {
      return serveStaticFile(pathname.replace(/^\/tycoon/, '') || '/index.html', res, TYCOON_WEB_DIR);
    }

    // ===== 3. JSON API 프록시 (서버 전용 GenRank API v2 키 사용) =====
    if (pathname === '/api/status' && req.method === 'GET') {
      return sendJson(res, 200, genrankClient.getStatus());
    }

    if (pathname === '/api/categories' && req.method === 'GET') {
      const q = url.searchParams.get('q') || '';
      const data = await genrankClient.listCategories(q);
      return sendJson(res, 200, data);
    }

    if (pathname === '/api/regions' && req.method === 'GET') {
      const q = url.searchParams.get('q') || '';
      const data = await genrankClient.listRegions(q);
      return sendJson(res, 200, data);
    }

    if (pathname === '/api/search' && req.method === 'GET') {
      const q = url.searchParams.get('q') || '';
      const [regs, cats, ents] = await Promise.allSettled([
        genrankClient.listRegions(q),
        genrankClient.listCategories(q, 6),
        genrankClient.searchEntities(q, 8),
      ]);
      return sendJson(res, 200, {
        query: q,
        mode: genrankClient.isLiveMode ? 'live' : 'sample',
        editionWeek: genrankClient.latestCompletedWeek || '2026-12-20',
        regions: regs.status === 'fulfilled' ? regs.value.regions.slice(0, 8) : [],
        categories: cats.status === 'fulfilled' ? cats.value.categories : [],
        entities: ents.status === 'fulfilled' ? ents.value.entities : [],
      });
    }

    const deckMatch = pathname.match(/^\/api\/arena\/([^/]+)$/);
    if (deckMatch && req.method === 'GET') {
      const categoryKey = decodeURIComponent(deckMatch[1]);
      const deck = await genrankClient.getArenaDeck(categoryKey);
      return sendJson(res, 200, deck);
    }

    const entityApiMatch = pathname.match(/^\/api\/entities\/([^/]+)$/);
    if (entityApiMatch && req.method === 'GET') {
      const id = decodeURIComponent(entityApiMatch[1]);
      const overview = await genrankClient.getEntityOverview(id);
      return sendJson(res, 200, overview);
    }

    if (pathname.startsWith('/api/')) {
      return sendJson(res, 404, { error: 'API 경로를 찾을 수 없습니다.' });
    }

    // ===== 4. SSR 개별 페이지 (/, /r/:region, /r/:region/:leaf, /c/:key, /b/:id, /q/:slug) =====
    if (pathname === '/' && req.method === 'GET') {
      const [regionsRes, categoriesRes] = await Promise.all([
        genrankClient.listRegions(''),
        genrankClient.listCategories('', 12).catch(() => ({ categories: [], editionWeek: '2026-12-20' })),
      ]);
      const reqRegion = url.searchParams.get('region') || regionsRes.regions?.[0]?.slug || 'seoul-gangnam';
      const reqLeaf = url.searchParams.get('leaf') || 'places-cafes';
      const myShopName = url.searchParams.get('shop') || '';
      const challenge = parseChallenge(url.searchParams);
      const defaultDeck = await genrankClient.getLocalShopDeck(reqRegion, reqLeaf, myShopName);
      return sendHtml(
        res,
        200,
        renderHomePage({
          origin,
          regionsRes,
          categoriesRes,
          defaultDeck,
          initialClientId: '__my_shop__',
          myShopName,
          challenge,
        })
      );
    }

    const regionLeafMatch = pathname.match(/^\/r\/([^/]+)\/([^/]+)$/);
    if (regionLeafMatch && req.method === 'GET') {
      const regionSlug = decodeURIComponent(regionLeafMatch[1]);
      const leafKey = decodeURIComponent(regionLeafMatch[2]);
      const myShopName = url.searchParams.get('shop') || '';
      const challenge = parseChallenge(url.searchParams);
      const [regionsRes, deck] = await Promise.all([
        genrankClient.listRegions(''),
        genrankClient.getLocalShopDeck(regionSlug, leafKey, myShopName),
      ]);
      return sendHtml(
        res,
        200,
        renderRegionShopPage({
          origin,
          regionsRes,
          deck,
          initialClientId: '__my_shop__',
          myShopName,
          challenge,
        })
      );
    }

    const regionOnlyMatch = pathname.match(/^\/r\/([^/]+)$/);
    if (regionOnlyMatch && req.method === 'GET') {
      const regionSlug = decodeURIComponent(regionOnlyMatch[1]);
      const myShopName = url.searchParams.get('shop') || '';
      const challenge = parseChallenge(url.searchParams);
      const [regionsRes, deck] = await Promise.all([
        genrankClient.listRegions(''),
        genrankClient.getLocalShopDeck(regionSlug, 'places-cafes', myShopName),
      ]);
      return sendHtml(
        res,
        200,
        renderRegionShopPage({
          origin,
          regionsRes,
          deck,
          initialClientId: '__my_shop__',
          myShopName,
          challenge,
        })
      );
    }

    const catPageMatch = pathname.match(/^\/c\/([^/]+)$/);
    if (catPageMatch && req.method === 'GET') {
      const key = decodeURIComponent(catPageMatch[1]);
      if (key === 'cafe-franchise' && genrankClient.isLiveMode) {
        res.writeHead(302, { Location: '/c/software' });
        res.end();
        return;
      }
      const deck = await genrankClient.getArenaDeck(key);
      const requestedBrand = url.searchParams.get('client');
      const found = requestedBrand && deck.entities.find((e) => e.id === requestedBrand || e.slug === requestedBrand);
      const pickIdx = Math.min(3, Math.max(0, deck.entities.length - 1));
      const initialClientId = found ? found.id : (deck.entities[pickIdx]?.id || deck.entities[0]?.id || '');
      return sendHtml(res, 200, renderCategoryPage({ origin, deck, initialClientId }));
    }

    const brandPageMatch = pathname.match(/^\/b\/([^/]+)$/);
    if (brandPageMatch && req.method === 'GET') {
      const id = decodeURIComponent(brandPageMatch[1]);
      const overview = await genrankClient.getEntityOverview(id);
      let deck = null;
      if (overview.primaryCategory?.key) {
        deck = await genrankClient.getArenaDeck(overview.primaryCategory.key).catch(() => null);
        // 선택된 브랜드가 상위 12개 밖이라도 덱에 포함시키고, 상단 의뢰서와 책상 포스트잇 점수를 100% 일치시킴
        if (deck) {
          const existing = deck.entities.find((e) => e.id === overview.entity.id || e.slug === overview.entity.slug);
          if (existing) {
            overview.surfaceScores = { ...existing.surfaceScores };
          } else {
            deck.entities.push({
              id: overview.entity.id,
              slug: overview.entity.slug,
              name: overview.entity.name,
              rank: overview.primaryCategory.rank || deck.entities.length + 1,
              previousRank: overview.primaryCategory.rank || deck.entities.length + 1,
              score: Number(((overview.entity.inclusionRate4w ?? 45) * 0.85).toFixed(1)),
              surfaceScores: overview.surfaceScores,
              genrankUrl: overview.entity.genrankUrl,
            });
          }
        }
      }
      return sendHtml(res, 200, renderBrandPage({ origin, overview, deck }));
    }

    const qPageMatch = pathname.match(/^\/q\/([^/]+)$/);
    if (qPageMatch && req.method === 'GET') {
      const slug = decodeURIComponent(qPageMatch[1]);
      const qData = await genrankClient.getQuestionResults(slug);
      return sendHtml(res, 200, renderQuestionPage({ origin, qData }));
    }

    // 그 외 404 안내 페이지
    return sendHtml(res, 404, renderErrorPage({ origin, statusCode: 404, message: '요청하신 장부 페이지를 찾을 수 없습니다.' }));
  } catch (err) {
    const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 500;
    if (pathname.startsWith('/api/')) {
      return sendJson(res, status, {
        error: err.message || '서버 오류가 발생했습니다.',
        code: err.code || 'SERVER_ERROR',
        retryAfter: err.retryAfter || null,
      });
    }
    return sendHtml(
      res,
      status,
      renderErrorPage({
        origin,
        statusCode: status,
        message: err.message || 'GenRank.com 데이터를 불러오는 중 오류가 발생했습니다.',
        retryAfter: err.retryAfter || null,
      })
    );
  }
});

server.listen(PORT, '127.0.0.1', () => {
  const mode = genrankClient.isLiveMode ? 'LIVE (GenRank API v2 연동)' : 'SAMPLE (프로토타입 장부)';
  console.log(`[을지로 GEO 기획사] http://127.0.0.1:${PORT} 실행 중 | 모드: ${mode}`);
});
