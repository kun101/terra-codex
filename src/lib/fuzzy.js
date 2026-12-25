import { formatPrice } from './api.js';

export function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array(n + 1);
  let curr = new Array(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;

  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j += 1) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      const deletion = prev[j] + 1;
      const insertion = curr[j - 1] + 1;
      const substitution = prev[j - 1] + cost;
      curr[j] = deletion < insertion ? (deletion < substitution ? deletion : substitution) : insertion < substitution ? insertion : substitution;
    }
    const swap = prev;
    prev = curr;
    curr = swap;
  }
  return prev[n];
}

export function ngrams(text, size = 3) {
  const normalized = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ');
  const set = new Set();
  for (let i = 0; i + size <= normalized.length; i += 1) {
    set.add(normalized.slice(i, i + size));
  }
  return set;
}

export function diceCoefficient(a, b) {
  if (a.size === 0 || b.size === 0) return 0;
  const [small, large] = a.size < b.size ? [a, b] : [b, a];
  let intersection = 0;
  for (const gram of small) {
    if (large.has(gram)) intersection += 1;
  }
  return (2 * intersection) / (a.size + b.size);
}

const VOCABULARY = new Set();

function rememberVocabulary(words) {
  for (const word of words) {
    const cleaned = word.toLowerCase().replace(/[^a-z]/g, '');
    if (cleaned.length >= 3) VOCABULARY.add(cleaned);
  }
}

export function correctionFor(rawQuery) {
  const query = String(rawQuery || '').toLowerCase().trim();
  if (query.length < 3) return { suggestion: '', corrected: '' };
  let best = null;
  let bestDistance = 3;
  for (const word of VOCABULARY) {
    if (Math.abs(word.length - query.length) > 2) continue;
    if (word === query) return { suggestion: '', corrected: '' };
    const distance = levenshtein(query, word);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = word;
    }
  }
  if (best && bestDistance <= 2) {
    return { suggestion: `Did you mean “${best}”?`, corrected: best };
  }
  return { suggestion: '', corrected: '' };
}

export function suggestCorrection(rawQuery) {
  return correctionFor(rawQuery).suggestion;
}

// Index the immutable catalog once per scoring rule. Keep repeated text
// and its trigrams only once, but preserve each product's review order
// so the floating-point additions (and ties) remain identical.
function createReviewScorer(bodyLength, bodyStride) {
  const indexes = new WeakMap();

  function buildIndex(products) {
    const titles = new Map();
    const bodies = new Map();
    function idFor(table, text) {
      if (!table.has(text)) table.set(text, table.size);
      return table.get(text);
    }

    const reviews = products.map((product) => (product.reviews || []).map((review, i) => ({
      title: idFor(titles, review.title.toLowerCase()),
      body: i % bodyStride === 0 ? idFor(bodies, review.body.slice(0, bodyLength)) : -1,
    })));
    for (const product of products) {
      rememberVocabulary(product.name.split(' '));
      rememberVocabulary(product.tags);
    }

    const titleTexts = [...titles.keys()];
    return {
      reviews,
      titleTexts,
      titleGrams: titleTexts.map((title) => ngrams(title)),
      bodyGrams: [...bodies.keys()].map((body) => ngrams(body)),
    };
  }

  return (products, term) => {
    if (!indexes.has(products)) indexes.set(products, buildIndex(products));
    const { reviews, titleTexts, titleGrams, bodyGrams } = indexes.get(products);
    // Search terms and email drafts stay local to this call.
    const grams = ngrams(term);
    const overlap = (set) => diceCoefficient(grams, set);
    return {
      reviews,
      distance: titleTexts.map((title) => levenshtein(term, title)),
      titleOverlap: titleGrams.map(overlap),
      bodyOverlap: bodyGrams.map(overlap),
    };
  };
}

const priceLabels = new WeakMap();
const scorePairings = createReviewScorer(90, 1);
const scoreSearch = createReviewScorer(80, 2);

export function buildRecommendationBoard(products, draft) {
  const term = String(draft || 'clay').toLowerCase().trim() || 'clay';
  const scores = scorePairings(products, term);

  // Tags recur across the collection. Cache distances for this draft only.
  const tagDistances = new Map();
  const scored = products.map((product, index) => {
    let score = 0;

    score += 12 / (1 + levenshtein(term, product.name.toLowerCase()));

    for (const { title, body } of scores.reviews[index]) {
      score += 4 / (1 + scores.distance[title]);
      score += scores.titleOverlap[title] * 10;
      score += scores.bodyOverlap[body] * 4;
    }

    for (const tag of product.tags) {
      if (!tagDistances.has(tag)) tagDistances.set(tag, levenshtein(term, tag));
      score += 3 / (1 + tagDistances.get(tag));
    }

    score += product.rating * 0.4;

    if (!priceLabels.has(product)) priceLabels.set(product, formatPrice(product.price));
    return { ...product, _score: score, priceLabel: priceLabels.get(product) };
  });

  scored.sort((a, b) => b._score - a._score || a.slug.localeCompare(b.slug));
  return { pairs: scored.slice(0, 4), all: scored };
}

export function searchCatalog(products, rawQuery) {
  const term = String(rawQuery || '').toLowerCase().trim();
  const scoringTerm = term || 'clay';
  const scores = scoreSearch(products, scoringTerm);

  const { suggestion, corrected } = correctionFor(term);
  const searchTerms = [term, corrected].filter(Boolean);

  const rows = products.map((product, index) => {
    const haystack = `${product.name} ${product.shortDescription} ${product.description} ${product.tags.join(' ')} ${product.colorway}`.toLowerCase();
    let score = 0;

    for (const candidate of searchTerms) {
      if (haystack.includes(candidate)) score += 60;
      if (product.name.toLowerCase().includes(candidate)) score += 80;
      const tokens = candidate.split(/\s+/).filter(Boolean);
      for (const token of tokens) {
        if (haystack.includes(token)) score += 12;
      }
    }

    score += 10 / (1 + levenshtein(scoringTerm, product.name.toLowerCase()));

    for (const { title, body } of scores.reviews[index]) {
      score += scores.titleOverlap[title] * 6;
      score += 2 / (1 + scores.distance[title]);
      if (body !== -1) score += scores.bodyOverlap[body] * 3;
    }

    return { product, score };
  });

  const filtered = term ? rows.filter((row) => row.score >= 14) : rows;
  filtered.sort((a, b) => b.score - a.score || a.product.slug.localeCompare(b.product.slug));

  return { rows: filtered.map((row) => row.product), suggestion };
}
