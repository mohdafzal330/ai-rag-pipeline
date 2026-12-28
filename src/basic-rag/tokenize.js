// Common English stop words that add noise to BM25 scoring
const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'but', 'by', 'for', 'if', 'in', 
  'into', 'is', 'it', 'no', 'not', 'of', 'on', 'or', 'such', 'that', 'the', 
  'their', 'then', 'there', 'these', 'they', 'this', 'to', 'was', 'will', 'with',
  'who', 'what', 'where', 'which', 'he', 'did'
]);

/**
 * Basic suffix-stripping stemmer (lightweight alternative to Porter Stemmer)
 * Helps match plurals and basic verb tenses (e.g., "running" -> "run", "cars" -> "car")
 */
function simpleStem(word) {
  if (word.length <= 3) return word;
  
  return word
    .replace(/(?:ies)$/, 'y')
    .replace(/(?:es|s)$/, '')
    .replace(/(?:ing|ed)$/, '');
}

/**
 * Tokenizes text into an array of normalized terms for BM25
 * @param {string} text - Raw document or query string
 * @param {object} options - Configuration flags
 * @returns {string[]} Array of processed tokens
 */
export function tokenize(text, options = {}) {
  const {
    removeStopWords = true,
    useStemming = true,
    minWordLength = 2
  } = options;

  if (!text || typeof text !== 'string') return [];

  // 1. Lowercase and normalize Unicode (e.g., splits accented characters)
  // 2. Replace non-alphanumeric characters (keeping internal hyphens/apostrophes if needed, or stripping all)
  const rawTokens = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove diacritics/accents
    .replace(/[^a-z0-9\s]/g, ' ')    // Replace punctuation with spaces
    .trim()
    .split(/\s+/);                   // Split on one or more whitespace characters

  const tokens = [];

  for (let token of rawTokens) {
    // Filter out empty strings or overly short tokens
    if (token.length < minWordLength) continue;

    // Filter stop words before stemming
    if (removeStopWords && STOP_WORDS.has(token)) continue;

    // Apply stemming
    if (useStemming) {
      token = simpleStem(token);
    }

    if (token.length >= minWordLength) {
      tokens.push(token);
    }
  }

  return tokens;
}