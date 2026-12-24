// The dev server serves the original PNGs directly.
export function webp(src, suffix = '') {
  if (!import.meta.env.PROD || !src?.startsWith('/images/') || !src.endsWith('.png')) return undefined;
  return src.slice(0, -4) + suffix + '.webp';
}
