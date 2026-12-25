import { all, get, run } from './db.js';
import { nowIso, safeJsonParse, todayKey, truncate } from './util.js';
import { fallbackSentence, pickFallbackWords } from './daily-fallback.js';
import { generateDailyWithLlm } from './providers/llm.js';

const pending = new Map();

function clean(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function normalizeWord(raw) {
  return {
    word: clean(raw?.word),
    phonetic: clean(raw?.phonetic),
    pos: clean(raw?.pos),
    meaning: clean(raw?.meaning),
    domainNote: clean(raw?.domainNote),
    example: clean(raw?.example),
    exampleZh: clean(raw?.exampleZh)
  };
}

/**
 * Validate and normalize one LLM daily payload. Returns null when the payload is
 * unusable as a whole (no English sentence or no valid word); short word lists are
 * padded from the built-in pool so the page always shows five.
 */
export function normalizeDaily(raw, { day }) {
  const sentenceRaw = raw?.sentence && typeof raw.sentence === 'object' ? raw.sentence : {};
  const en = clean(sentenceRaw.en);
  if (!en) return null;

  const keyPhrases = (Array.isArray(sentenceRaw.keyPhrases) ? sentenceRaw.keyPhrases : [])
    .map((phrase) => ({ en: clean(phrase?.en), zh: clean(phrase?.zh) }))
    .filter((phrase) => phrase.en);

  let words = [];
  const seen = new Set();
  for (const rawWord of Array.isArray(raw?.words) ? raw.words : []) {
    const word = normalizeWord(rawWord);
    const key = word.word.toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    words.push(word);
    if (words.length === 5) break;
  }
  if (!words.length) return null;
  if (words.length < 5) {
    words = [...words, ...pickFallbackWords(day, 5 - words.length, words.map((w) => w.word))];
  }

  return {
    sentence: { en, zh: clean(sentenceRaw.zh), note: clean(sentenceRaw.note), keyPhrases },
    words
  };
}

function fallbackPayload(day) {
  return { sentence: fallbackSentence(day), words: pickFallbackWords(day, 5) };
}

function toContent(day, row) {
  const payload = safeJsonParse(row.payload);
  if (!payload?.sentence || !Array.isArray(payload.words)) return null;
  return {
    date: day,
    source: row.source,
    reason: row.reason || '',
    model: row.model || '',
    sentence: payload.sentence,
    words: payload.words
  };
}

function saveDaily(day, payload, { source, model, reason }) {
  const now = nowIso();
  run(
    `INSERT INTO daily_content(day, payload, source, model, reason, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(day) DO UPDATE SET payload = excluded.payload, source = excluded.source,
       model = excluded.model, reason = excluded.reason, updated_at = excluded.updated_at`,
    [day, JSON.stringify(payload), source, model || '', reason || '', now, now]
  );
}

function recentWords(day) {
  const rows = all('SELECT payload FROM daily_content WHERE day < ? ORDER BY day DESC LIMIT 7', [day]);
  const seen = new Set();
  const words = [];
  for (const row of rows) {
    const payload = safeJsonParse(row.payload);
    for (const word of Array.isArray(payload?.words) ? payload.words : []) {
      const key = clean(word?.word).toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      words.push(word.word);
      if (words.length >= 35) return words;
    }
  }
  return words;
}

async function generateForDay(day, config) {
  const llm = config.providers.llm;
  if (!llm.enabled) {
    const payload = fallbackPayload(day);
    const reason = '大模型未启用';
    saveDaily(day, payload, { source: 'builtin', model: '', reason });
    return { date: day, source: 'builtin', reason, model: '', ...payload };
  }
  if (!llm.apiKey) {
    const payload = fallbackPayload(day);
    const reason = '未配置大模型 API Key';
    saveDaily(day, payload, { source: 'builtin', model: '', reason });
    return { date: day, source: 'builtin', reason, model: '', ...payload };
  }

  let result;
  try {
    result = await generateDailyWithLlm(llm, { date: day, avoidWords: recentWords(day) });
  } catch (err) {
    // Any unexpected rejection must still end in the cached built-in fallback, never a 500.
    result = { ok: false, provider: 'llm', error: `请求大模型失败：${err?.message || err}` };
  }
  let payload;
  let source = 'llm';
  let model = '';
  let reason = '';
  if (result.ok) {
    const normalized = normalizeDaily(result.raw, { day });
    if (normalized) {
      payload = normalized;
      model = result.model || llm.model || '';
    } else {
      payload = fallbackPayload(day);
      source = 'builtin';
      reason = '大模型返回的每日内容无法解析';
    }
  } else {
    payload = fallbackPayload(day);
    source = 'builtin';
    reason = `大模型生成失败：${truncate(result.error, 200)}`;
  }
  saveDaily(day, payload, { source, model, reason });
  return { date: day, source, reason, model, ...payload };
}

/** Shape a daily word like a lookup card so the wordbook can render it as-is. */
export function dailyWordCard(word, { source, model } = {}) {
  const pos = word.pos || '';
  return {
    provider: 'daily',
    model: source === 'llm' ? model || '' : 'builtin',
    translation: word.meaning || '',
    pos: pos ? [pos] : [],
    phonetics: { us: word.phonetic || '', uk: '' },
    senses: word.meaning ? [{ pos, meaning: word.meaning, note: word.domainNote || '' }] : [],
    domainNote: word.domainNote || '',
    abbreviations: [],
    collocations: [],
    examples: word.example ? [{ en: word.example, zh: word.exampleZh || '' }] : [],
    synonymNotes: [],
    writingExamples: [],
    memoryHook: ''
  };
}

/**
 * Today's daily content. Cached per day; retry only re-attempts the LLM when the
 * cached row came from the built-in fallback (an LLM row is never regenerated).
 */
export async function getDailyContent(config, { retry = false } = {}) {
  const day = todayKey();
  const row = get('SELECT * FROM daily_content WHERE day = ?', [day]);
  if (row) {
    const cached = toContent(day, row);
    if (cached && (!retry || cached.source === 'llm')) return cached;
  }

  let promise = pending.get(day);
  if (!promise) {
    promise = generateForDay(day, config).finally(() => {
      pending.delete(day);
    });
    pending.set(day, promise);
  }
  return promise;
}
