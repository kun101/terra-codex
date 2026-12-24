export function cosineSimilarity(a, b) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const value of a.values()) na += value * value;
  for (const value of b.values()) nb += value * value;
  for (const [key, value] of a) {
    const other = b.get(key);
    if (other) dot += value * other;
  }
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

// Keep vectors only while their immutable catalog objects are in use.
const vectors = new WeakMap();

export function attributeVector(product, tokens = new Map()) {
  if (vectors.has(product)) return vectors.get(product);
  const vector = new Map();
  const add = (token, weight) => {
    if (!token) return;
    vector.set(token, (vector.get(token) || 0) + weight);
  };
  add(`category:${product.category}`, 1.5);
  add(`color:${product.colorway}`, 0.9);
  for (const tag of product.tags || []) add(`tag:${tag}`, 1);
  add(`clay:${product.materials?.clay}`, 0.7);
  add(`glaze:${product.materials?.glaze}`, 0.7);
  add(`finish:${product.materials?.finish}`, 0.4);

  // Title and body are separated by whitespace. Tokenizing them
  // independently lets repeated text share work without changing order.
  const addWords = (text) => {
    let words = tokens.get(text);
    if (!words) {
      words = text.toLowerCase()
        .split(/[^a-z]+/)
        .filter((word) => word.length > 4)
        .map((word) => `word:${word}`);
      tokens.set(text, words);
    }
    for (const word of words) add(word, 0.04);
  };
  for (const review of product.reviews || []) {
    addWords(review.title);
    addWords(review.body.slice(0, 70));
  }

  vectors.set(product, vector);
  return vector;
}

export function computeRelated(catalog, product) {
  if (!product || !catalog.length) return [];
  const tokens = new Map();
  const base = attributeVector(product, tokens);
  return catalog
    .filter((item) => item.slug !== product.slug)
    .map((item) => ({ item, score: cosineSimilarity(base, attributeVector(item, tokens)) }))
    .sort((a, b) => b.score - a.score || a.item.slug.localeCompare(b.item.slug))
    .slice(0, 4)
    .map((entry) => entry.item);
}
