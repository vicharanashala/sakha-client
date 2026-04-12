const mongoose = require('mongoose');
const { logger } = require('@librechat/data-schemas');

const FAQ_COLLECTION = 'faq_entries';
const DEFAULT_FAQ_MATCHES = 3;
const DEFAULT_FAQ_MIN_SCORE = 0.32;
const DEFAULT_WEB_MATCHES = 3;

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'do',
  'for',
  'from',
  'how',
  'i',
  'in',
  'is',
  'it',
  'my',
  'of',
  'on',
  'or',
  'that',
  'the',
  'their',
  'there',
  'this',
  'to',
  'what',
  'when',
  'where',
  'which',
  'who',
  'why',
  'with',
  'you',
  'your',
]);

const normalize = (value = '') =>
  value
    .toLowerCase()
    .replace(/\btime\s*[-\s]?bound\b/g, ' timeline ')
    .replace(/\bduration\s*[-\s]?based\b/g, ' timeline ')
    .replace(/\bduration\b/g, ' timeline ')
    .replace(/\bmode\b/g, ' virtual format ')
    .replace(/\bhow\s+is\s+the\s+internship\s+conducted\b/g, ' virtual format ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const tokenize = (value = '') =>
  new Set(
    normalize(value)
      .split(' ')
      .filter((token) => token.length > 2 && !STOP_WORDS.has(token)),
  );

const toNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const computeFaqScore = (query, entry) => {
  const normalizedQuery = normalize(query);
  const normalizedQuestion = normalize(entry.question);

  if (!normalizedQuery || !normalizedQuestion) {
    return 0;
  }

  if (normalizedQuestion === normalizedQuery) {
    return 1;
  }

  if (normalizedQuestion.includes(normalizedQuery) || normalizedQuery.includes(normalizedQuestion)) {
    return 0.9;
  }

  const queryTokens = tokenize(normalizedQuery);
  const questionTokens = tokenize(normalizedQuestion);
  if (queryTokens.size === 0 || questionTokens.size === 0) {
    return 0;
  }

  let overlap = 0;
  for (const token of queryTokens) {
    if (questionTokens.has(token)) {
      overlap += 1;
    }
  }

  const queryCoverage = overlap / queryTokens.size;
  const questionCoverage = overlap / questionTokens.size;

  return queryCoverage * 0.75 + questionCoverage * 0.25;
};

const findFaqMatches = async (query) => {
  const db = mongoose.connection?.db;
  if (!db) {
    return [];
  }

  const minScore = toNumber(process.env.FAQ_RETRIEVAL_MIN_SCORE, DEFAULT_FAQ_MIN_SCORE);
  const maxMatches = Math.max(
    1,
    Math.floor(toNumber(process.env.FAQ_RETRIEVAL_MAX_MATCHES, DEFAULT_FAQ_MATCHES)),
  );

  const entries = await db
    .collection(FAQ_COLLECTION)
    .find({}, { projection: { question: 1, answer: 1, remarks: 1, source: 1 } })
    .toArray();

  if (!entries.length) {
    return [];
  }

  return entries
    .map((entry) => ({ ...entry, score: computeFaqScore(query, entry) }))
    .filter((entry) => entry.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxMatches);
};

const flattenRelatedTopics = (topics = []) => {
  const flattened = [];
  for (const topic of topics) {
    if (Array.isArray(topic?.Topics)) {
      flattened.push(...flattenRelatedTopics(topic.Topics));
      continue;
    }

    if (topic?.Text) {
      flattened.push(topic);
    }
  }
  return flattened;
};

const fetchWebFallback = async (query) => {
  const maxMatches = Math.max(1, Math.floor(toNumber(process.env.WEB_FALLBACK_MAX_MATCHES, DEFAULT_WEB_MATCHES)));

  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      return [];
    }

    const payload = await response.json();
    const results = [];

    if (payload?.AbstractText) {
      results.push({
        title: payload.Heading || 'DuckDuckGo Summary',
        snippet: payload.AbstractText,
        url: payload.AbstractURL || '',
      });
    }

    const related = flattenRelatedTopics(payload?.RelatedTopics ?? []);
    for (const topic of related) {
      if (results.length >= maxMatches) {
        break;
      }

      results.push({
        title: topic.Text?.split(' - ')[0] ?? 'Related Result',
        snippet: topic.Text ?? '',
        url: topic.FirstURL ?? '',
      });
    }

    return results.slice(0, maxMatches);
  } catch (error) {
    logger.warn('[faqRetrievalService] Web fallback request failed:', error.message);
    return [];
  }
};

const buildFaqPrompt = (matches) => {
  if (!matches.length) {
    return '<faq_context>\nNo FAQ matches found for this query.\n</faq_context>';
  }

  const formatted = matches
    .map((entry, index) => {
      const score = Number(entry.score || 0).toFixed(2);
      const remarks = entry.remarks ? `\nRemarks: ${entry.remarks}` : '';
      return `${index + 1}. Q: ${entry.question}\nA: ${entry.answer}${remarks}\nSource: ${entry.source || 'faq_entries'}\nRelevance: ${score}`;
    })
    .join('\n\n');

  return `<faq_context>\n${formatted}\n</faq_context>`;
};

const buildWebPrompt = (matches) => {
  if (!matches.length) {
    return '<web_context>\nNo trusted web results were available.\n</web_context>';
  }

  const formatted = matches
    .map((entry, index) => {
      const sourceLine = entry.url ? `\nURL: ${entry.url}` : '';
      return `${index + 1}. ${entry.title}\n${entry.snippet}${sourceLine}`;
    })
    .join('\n\n');

  return `<web_context>\n${formatted}\n</web_context>`;
};

const buildRetrievalPrompt = async (query) => {
  const trimmedQuery = typeof query === 'string' ? query.trim() : '';
  if (!trimmedQuery || process.env.FAQ_RETRIEVAL_DISABLED === 'true') {
    return '';
  }

  try {
    const faqMatches = await findFaqMatches(trimmedQuery);
    const useWebFallback = process.env.FAQ_WEB_FALLBACK_DISABLED !== 'true' && faqMatches.length === 0;
    const webMatches = useWebFallback ? await fetchWebFallback(trimmedQuery) : [];

    return [
      'Retrieval policy for this response:',
      '- Use FAQ context first when it is available and relevant.',
      '- If FAQ context is empty, use web context to answer the query.',
      '- If both are empty, answer carefully and state uncertainty where needed.',
      '- Do not claim sources you did not use.',
      '- Do not say "based on my knowledge" or mention external research unless web_context has results.',
      '- If FAQ context partially answers the question, provide that answer first and clearly state what is not specified.',
      '',
      buildFaqPrompt(faqMatches),
      '',
      buildWebPrompt(webMatches),
    ].join('\n');
  } catch (error) {
    logger.error('[faqRetrievalService] Failed to build retrieval prompt', error);
    return '';
  }
};

module.exports = {
  buildRetrievalPrompt,
};
