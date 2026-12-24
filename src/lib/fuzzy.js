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

// Repeated review text is common. Share computations within a query only,
// so a visitor's searches and newsletter draft are never retained here.
function memoizeText(compute) {
  const values = new Map();
  return (text) => {
    if (!values.has(text)) values.set(text, compute(text));
    return values.get(text);
  };
}

function reviewScorer(term) {
  const grams = ngrams(term);
  return {
    distance: memoizeText((title) => levenshtein(term, title)),
    overlap: memoizeText((text) => diceCoefficient(grams, ngrams(text))),
  };
}

export function buildRecommendationBoard(products, draft) {
  const term = String(draft || 'clay').toLowerCase().trim() || 'clay';
  const { distance, overlap } = reviewScorer(term);

  for (const product of products) {
    rememberVocabulary(product.name.split(' '));
    rememberVocabulary(product.tags);
  }

  const scored = products.map((product) => {
    const reviews = product.reviews || [];
    let score = 0;

    const title = product.name.toLowerCase();
    score += 12 / (1 + levenshtein(term, title));

    for (let i = 0; i < reviews.length; i += 1) {
      const review = reviews[i];
      const reviewTitle = review.title.toLowerCase();
      score += 4 / (1 + distance(reviewTitle));
      score += overlap(reviewTitle) * 10;
      score += overlap(review.body.slice(0, 90)) * 4;
    }

    for (let i = 0; i < product.tags.length; i += 1) {
      score += 3 / (1 + levenshtein(term, product.tags[i]));
    }

    score += product.rating * 0.4;

    const priceLabel = formatPrice(product.price);

    return { ...product, _score: score, priceLabel };
  });

  scored.sort((a, b) => b._score - a._score || a.slug.localeCompare(b.slug));
  return { pairs: scored.slice(0, 4), all: scored };
}

export function searchCatalog(products, rawQuery) {
  const term = String(rawQuery || '').toLowerCase().trim();
  const scoringTerm = term || 'clay';
  const { distance, overlap } = reviewScorer(scoringTerm);

  for (const product of products) {
    rememberVocabulary(product.name.split(' '));
    rememberVocabulary(product.tags);
  }

  const { suggestion, corrected } = correctionFor(term);
  const searchTerms = [term, corrected].filter(Boolean);

  const rows = products.map((product) => {
    const reviews = product.reviews || [];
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

    for (let i = 0; i < reviews.length; i += 1) {
      const review = reviews[i];
      const reviewTitle = review.title.toLowerCase();
      score += overlap(reviewTitle) * 6;
      score += 2 / (1 + distance(reviewTitle));
      if (i % 2 === 0) {
        score += overlap(review.body.slice(0, 80)) * 3;
      }
    }

    return { product, score };
  });

  const filtered = term ? rows.filter((row) => row.score >= 14) : rows;
  filtered.sort((a, b) => b.score - a.score || a.product.slug.localeCompare(b.product.slug));

  return { rows: filtered.map((row) => row.product), suggestion };
}
