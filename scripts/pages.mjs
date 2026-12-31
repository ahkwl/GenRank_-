import { cpSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { genrankClient as api, loadEnvFile } from '../lib/genrank-client.mjs';
import { renderQuestionPage, renderRegionShopPage } from '../lib/ssr-templates.mjs';
import { renderEuljiroOgPng } from '../lib/og-image.mjs';

loadEnvFile();
if (!api.isLiveMode) throw Error('GENRANK_API_KEY required');
const root = fileURLToPath(new URL('../', import.meta.url));
const out = resolve('_site');
if (existsSync(out)) throw Error('Build in a clean directory without _site');
const origin = 'https://ahkwl.github.io/GenRank_-';
const base = new URL(origin).pathname;
const routes = new Set(['/demo/']);
const links = new Set();
function write(file, data) {
  if (data.includes(api.apiKey)) throw Error('Secret found in output');
  const path = resolve(out, file);
  if (!path.startsWith(out + '/')) throw Error('Invalid path');
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
}
// Space actual network calls, including the two parallel /runs checks.
api.requestIntervalMs = 2100;
const catalog = await api.listRegions('');
const regions = catalog.regions.filter(r => !process.env.PREVIEW || ['seoul-dobong','seoul-gangnam','busan-haeundae'].includes(r.slug))
  .map(r => ({...r, leaves: r.leaves.filter(l => l.key === 'places-cafes' || l.key === 'services-beauty-hair')}))
  .filter(r => r.leaves.length);
const leaves = Object.fromEntries(regions.map(r => [r.slug, r.leaves.map(l => l.key)]));
if (!leaves['seoul-dobong'] || !leaves['seoul-gangnam'] || !leaves['busan-haeundae']) throw Error('Missing featured regions');
const config = JSON.stringify({ base, leaves }).replaceAll('<', '\\u003c');
function page(route, html, canonical = route) {
  routes.add(route);
  const result = html
    .replace(/<link rel="canonical" [^>]+>/, '<link rel="canonical" href="' + origin + canonical + '" />')
    .replace(/<meta property="og:url" [^>]+>/, '<meta property="og:url" content="' + origin + canonical + '" />')
    .replace(/<a href="\/c\/products-electronics">전국 브랜드<\/a>/g, '<a href="/demo/">시연 영상</a>')
    .replace(/(href|src)="(\/[^"]*)"/g, (_, attr, path) => {
      if (path.startsWith('/b/')) return 'href="https://www.genrank.com/ko-kr/e/' + path.slice(3) + '"';
      if (path.startsWith('/c/')) return 'href="https://www.genrank.com/ko-kr' + path + '"';
      if (path.startsWith('/r/')) {
        const [,,reg,leaf] = path.split('/');
        path = '/r/' + reg + '/' + (leaves[reg].includes(leaf) ? leaf : leaves[reg][0]) + '/';
      }
      if (path.startsWith('/q/')) path += '/';
      links.add(path);
      return attr + '="' + base + path + '"';
    })
    .replace('<head>', '<head><script>window.__PAGES__ = ' + config + ';</script>');
  if (!result.includes('출처:') || !result.includes('GenRank.com')) throw Error('Missing attribution');
  write(route.slice(1) + 'index.html', result);
}
for (const region of regions) {
  for (const leaf of region.leaves) {
    const deck = await api.getLocalShopDeck(region.slug, leaf.key);
    const qData = await api.getQuestionResults(deck.leaf.questionSlug);
    if (deck.stale || deck.mode !== 'live' || !qData.responses.length || deck.entities.length < 2 ||
        deck.leaf.key !== leaf.key || deck.region.slug !== region.slug) throw Error('Incomplete ' + deck.leaf.questionSlug);
    deck.availableLeaves = deck.region.leaves = region.leaves;
    const route = '/r/' + region.slug + '/' + leaf.key + '/';
    const html = renderRegionShopPage({ origin, regionsRes: { regions }, deck, initialClientId: '__my_shop__' });
    page(route, html);
    if (route === '/r/seoul-dobong/places-cafes/') page('/', html, route);
    page('/q/' + deck.leaf.questionSlug + '/', renderQuestionPage({ origin, qData }));
    if (routes.size % 20 === 0) console.log(routes.size, "pages generated");
  }
}
for (const [src, dest] of [['public/euljiro','euljiro'],['demo','demo']]) {
  cpSync(root + src, out + '/' + dest, { recursive: true });
}
for (const name of ['sprites','fonts']) {
  cpSync(root + 'geo-tycoon/assets/' + name, out + '/' + name, { recursive: true, filter: p => !p.endsWith('.import') });
}
write('euljiro/styles.css', readFileSync(root + 'public/euljiro/styles.css','utf8').replace("url('/fonts/", "url('../fonts/"));
write('og.png', renderEuljiroOgPng());
write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  [...routes].filter(r => r !== '/').map(r => '<url><loc>' + origin + r + '</loc></url>').join('\n') + '\n</urlset>');
write('robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n');
if (!routes.has('/')) throw Error('No home page');
for (const link of links) if (!existsSync(out + link + (link.endsWith('/') ? 'index.html' : ''))) throw Error('Missing ' + link);
console.log(catalog.editionWeek, regions.length, 'regions,', routes.size, 'pages');
