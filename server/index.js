import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { prepareResponse } from './response.js';
import { api, sendStorefrontCatalog } from './api.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 3000);

const app = express();
app.disable('x-powered-by');

app.use(express.json({ limit: '256kb' }));
app.use(express.urlencoded({ extended: false }));

app.get('/healthz', (req, res) => {
  res.json({ ok: true, uptime: process.uptime() });
});

app.get('/storefront/catalog.json', (req, res) => {
  res.set('Cache-Control', 'no-cache');
  sendStorefrontCatalog(req, res);
});

app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
}, api);

// Serve the exact files emitted by the build. Only hashed asset URLs
// may be cached across deployments without revalidation.
const immutable = 'public, max-age=31536000, immutable';
const indexFile = path.join(DIST, 'index.html');
const compressed = new Map();
const types = new Map([
  ['.html', 'text/html'],
  ['.js', 'text/javascript'],
  ['.css', 'text/css'],
]);
if (fs.existsSync(indexFile)) {
  const html = fs.readFileSync(indexFile, 'utf8');
  const pages = JSON.parse(fs.readFileSync(path.join(DIST, '.pages.json'), 'utf8'));
  for (const [route, markup] of Object.entries(pages)) {
    const image = route === '/' ? 'hero' : 'collection-header';
    const link = `<link rel="preload" as="image" type="image/avif" href="/images/${image}.avif" fetchpriority="high">`;
    const page = html.replace('<link', link + '<link').replace('<div id="root"></div>', () => markup);
    compressed.set(route, prepareResponse('text/html', page));
  }

  for (const file of fs.readdirSync(DIST, { recursive: true })) {
    const type = types.get(path.extname(file));
    if (!type) continue;
    const url = '/' + file.split(path.sep).join('/');
    compressed.set(url, prepareResponse(type, fs.readFileSync(path.join(DIST, file))));
  }
} else {
  console.warn('[terra] dist/index.html not found. Run npm run build before starting the production server.');
}

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const send = compressed.get(req.path);
  res.set('Cache-Control', req.path.startsWith('/assets/') ? immutable : 'no-cache');
  // Only known product pages have a prepared HTML response here. Let
  // browsers start the same-origin detail fetch while the app downloads.
  if (send && req.path.startsWith('/product/')) {
    const slug = req.path.slice('/product/'.length);
    res.set('Link', `</api/products/${slug}>; rel=preload; as=fetch; crossorigin`);
  }
  if (send) return send(req, res);
  next();
});
app.use(express.static(DIST, { cacheControl: false }));

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  if (req.path.startsWith('/api/')) {
    next();
    return;
  }
  const sendIndex = compressed.get('/index.html');
  if (!sendIndex) {
    return res.status(503).type('text/plain').send('Build output not found. Run `npm run build` first.');
  }
  res.set('Cache-Control', 'no-cache');
  sendIndex(req, res);
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Invalid JSON body' });
    return;
  }
  console.error('[terra] unhandled error', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`[terra] Terra & Kiln listening on http://localhost:${PORT}`);
});
