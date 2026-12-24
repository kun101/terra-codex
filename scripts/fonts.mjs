import { readFile, writeFile } from 'node:fs/promises';
import subsetFont from 'subset-font';

async function subset(source, name, text, keepFeatures) {
  const bytes = await subsetFont(await readFile(source), text, { targetFormat: 'woff2', keepFeatures });
  await writeFile(`public/fonts/${name}.woff2`, bytes);
}

// Preserve default Latin shaping, including kerning and ligatures. Omit
// opt-in OpenType features such as stylistic sets and alternate numerals.
const features = ['kern', 'liga', 'calt', 'clig', 'ccmp', 'rlig', 'mark', 'mkmk', 'locl', 'rclt'];
const common = String.fromCharCode(...Array.from({ length: 95 }, (_, i) => 32 + i)) + '\u00a0©·×á–—‘’“”•…−';
const extended = String.fromCharCode(...Array.from({ length: 95 }, (_, i) => 161 + i));
for (const [source, name] of [['Inter-Regular', 'inter'], ['Lora-Bold', 'lora']]) {
  await subset(`public/fonts/${source}.ttf`, name + '-latin', common, features);
  await subset(`public/fonts/${source}.ttf`, name + '-extended', extended, features);
}

const icons = 'node_modules/@fortawesome/fontawesome-free/webfonts';
await subset(`${icons}/fa-solid-900.woff2`, 'solid', '\uf002\uf005\uf00d\uf060\uf061\uf290\uf5c0');
await subset(`${icons}/fa-regular-400.woff2`, 'regular', '\uf005');
