import { readdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

// Vite has already copied the originals to dist. Keep those URLs intact
// for API consumers and build smaller alternatives alongside them.
const root = path.resolve('dist/images');
for (const file of await readdir(root, { recursive: true })) {
  if (!file.endsWith('.png') || file === 'logo.png') continue;
  const source = path.join(root, file);
  const base = source.slice(0, -4);
  const image = sharp(source);
  await image.clone().webp({ quality: 85 }).toFile(base + '.webp');
  if (path.dirname(file) === 'products') {
    await image.resize(640).webp({ quality: 85 }).toFile(base + '-card.webp');
  }
}
