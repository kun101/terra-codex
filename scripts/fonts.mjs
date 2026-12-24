import { readFile, writeFile } from 'node:fs/promises';
import subsetFont from 'subset-font';

async function subset(source, name, text) {
  const bytes = await subsetFont(await readFile(source), text, { targetFormat: 'woff2' });
  await writeFile(`public/fonts/${name}.woff2`, bytes);
}

// The full text fonts remain available for characters outside this range.
const latin = String.fromCharCode(...Array.from({ length: 224 }, (_, i) => 32 + i)) + '–—‘’“”•…−';
await subset('public/fonts/Inter-Regular.ttf', 'inter-latin', latin);
await subset('public/fonts/Lora-Bold.ttf', 'lora-latin', latin);

const icons = 'node_modules/@fortawesome/fontawesome-free/webfonts';
await subset(`${icons}/fa-solid-900.woff2`, 'solid', '\uf002\uf005\uf00d\uf060\uf061\uf290\uf5c0');
await subset(`${icons}/fa-regular-400.woff2`, 'regular', '\uf005');
