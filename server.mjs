import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { genrankClient, loadEnvFile } from './lib/genrank-client.mjs';

loadEnvFile();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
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
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.pck': 'application/octet-stream',
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function serveStatic(reqPath, res, baseDir = PUBLIC_DIR) {
  const safePath = path.normalize(reqPath === '/' || reqPath === '' ? '/index.html' : reqPath).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(baseDir, safePath);

  if (!filePath.startsWith(baseDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(baseDir, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found (Godot Web 빌드가 아직 생성되지 않았습니다: bash geo-tycoon/tools/export_web.sh)');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(500);
      res.end('Internal Server Error');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const { pathname } = url;

  try {
    if (pathname === '/api/status' && req.method === 'GET') {
      return sendJson(res, 200, genrankClient.getStatus());
    }

    if (pathname === '/api/categories' && req.method === 'GET') {
      const q = url.searchParams.get('q') || '';
      const data = await genrankClient.listCategories(q);
      return sendJson(res, 200, data);
    }

    const deckMatch = pathname.match(/^\/api\/arena\/([^/]+)$/);
    if (deckMatch && req.method === 'GET') {
      const categoryKey = decodeURIComponent(deckMatch[1]);
      const deck = await genrankClient.getArenaDeck(categoryKey);
      return sendJson(res, 200, deck);
    }

    if (pathname.startsWith('/api/')) {
      return sendJson(res, 404, { error: 'API 경로를 찾을 수 없습니다.' });
    }

    if (pathname === '/tycoon') {
      res.writeHead(302, { Location: '/tycoon/' });
      res.end();
      return;
    }

    if (pathname.startsWith('/tycoon/')) {
      const subPath = pathname.replace(/^\/tycoon/, '') || '/index.html';
      return serveStatic(subPath, res, TYCOON_WEB_DIR);
    }

    serveStatic(pathname, res, PUBLIC_DIR);
  } catch (err) {
    const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 500;
    sendJson(res, status, {
      error: err.message || '서버 오류가 발생했습니다.',
      code: err.code || 'SERVER_ERROR',
      retryAfter: err.retryAfter || null,
    });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  const mode = genrankClient.isLiveMode ? 'LIVE (GenRank API v2 연동)' : 'SAMPLE (프로토타입 샘플 데이터)';
  console.log(`[AI 아레나] http://127.0.0.1:${PORT} 실행 중 | 모드: ${mode}`);
});
