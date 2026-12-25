import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

// Vite has already copied the originals to dist. Keep those URLs intact
// for API consumers and build smaller alternatives alongside them.
const catalog = JSON.parse(await readFile('server/data/products.json', 'utf8'));
const featured = new Set(catalog.filter((item) => item.featured).map((item) => path.basename(item.image)));

const root = path.resolve('dist/images');
for (const file of await readdir(root, { recursive: true })) {
  if (!file.endsWith('.png')) continue;
  const source = path.join(root, file);
  const base = source.slice(0, -4);
  const image = sharp(source);
  await image.clone().webp({ quality: 85 }).toFile(base + '.webp');
  if (path.dirname(file) === 'products') {
    if (featured.has(path.basename(file))) {
      await image.clone().resize(960).avif({ quality: 55, effort: 4 }).toFile(base + '.avif');
    }
    // Keep full resolution for the detail gallery, including its thumbnails.
    await image.clone().avif({ quality: 55, effort: 3 }).toFile(base + '-gallery.avif');
    await image.clone().resize(640).avif({ quality: 55, effort: 4 }).toFile(base + '-card.avif');
    await image.resize(640).webp({ quality: 85 }).toFile(base + '-card.webp');
  } else if (file === 'logo.png') {
    await image.avif({ quality: 80, effort: 6 }).toFile(base + '.avif');
  } else {
    await image.avif({ quality: 55, effort: 4 }).toFile(base + '.avif');
  }
}
