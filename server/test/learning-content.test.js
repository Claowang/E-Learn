import assert from 'node:assert/strict';
import http from 'node:http';
import { rm } from 'node:fs/promises';
import test from 'node:test';
import { api, startMockLlm, startServer, tempDir } from './helpers.js';
import { normalizeDaily } from '../src/daily.js';
import {
  FALLBACK_SENTENCES,
  FALLBACK_WORDS,
  fallbackSentence,
  pickFallbackWords
} from '../src/daily-fallback.js';
import { GRAMMAR_CATEGORIES } from '../src/grammar-content.js';

function dayKey(offset) {
  return new Date(Date.UTC(2026, 11, 25 + offset)).toISOString().slice(0, 10);
}

test('fallback library has enough curated content and rotates by day', () => {
  assert.ok(FALLBACK_SENTENCES.length >= 20);
  for (const s of FALLBACK_SENTENCES) {
    assert.ok(s.en.trim() && s.zh.trim());
    assert.ok(Array.isArray(s.keyPhrases));
  }
  assert.ok(FALLBACK_WORDS.length >= 50);
  const seen = new Set();
  for (const w of FALLBACK_WORDS) {
    for (const key of ['word', 'phonetic', 'pos', 'meaning', 'domainNote', 'example', 'exampleZh']) {
      assert.ok(String(w[key] || '').trim(), `${w.word} missing ${key}`);
    }
    const key = w.word.toLowerCase();
    assert.ok(!seen.has(key), `duplicate word ${w.word}`);
    seen.add(key);
  }

  const day = dayKey(0);
  assert.deepEqual(fallbackSentence(day), fallbackSentence(day));
  assert.deepEqual(pickFallbackWords(day, 5), pickFallbackWords(day, 5));

  const days = Array.from({ length: 10 }, (_, i) => dayKey(i));
  const tenDayWords = days.flatMap((d) => pickFallbackWords(d, 5).map((w) => w.word.toLowerCase()));
  assert.equal(tenDayWords.length, 50);
  assert.equal(new Set(tenDayWords).size, 50);
  assert.notEqual(fallbackSentence(days[0]).en, fallbackSentence(days[1]).en);

  const dayWords = pickFallbackWords(day, 5);
  const padded = pickFallbackWords(day, 3, dayWords.map((w) => w.word));
  assert.equal(padded.length, 3);
  assert.ok(padded.every((w) => !dayWords.some((x) => x.word.toLowerCase() === w.word.toLowerCase())));
});

function today() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

test('daily endpoint falls back to builtin without a key and caches the day', async () => {
  const dataDir = tempDir();
  const server = await startServer({ dataDir, token: 'desk-token' });
  try {
    const first = await api(server.baseUrl, 'desk-token', 'GET', '/api/daily');
    assert.equal(first.status, 200);
    assert.equal(first.body.date, today());
    assert.equal(first.body.source, 'builtin');
    assert.match(first.body.reason, /大模型/);
    assert.ok(first.body.sentence.en);
    assert.equal(first.body.words.length, 5);
    const second = await api(server.baseUrl, 'desk-token', 'GET', '/api/daily');
    assert.deepEqual(second.body.sentence, first.body.sentence);
    assert.deepEqual(second.body.words, first.body.words);
  } finally {
    await server.stop();
    await rm(dataDir, { recursive: true, force: true });
  }
});

test('daily endpoint uses the LLM, caches it, and can retry a builtin day once', async () => {
  const dataDir = tempDir();
  const llm = await startMockLlm();
  const server = await startServer({ dataDir, token: 'desk-token' });
  try {
    const builtin = await api(server.baseUrl, 'desk-token', 'GET', '/api/daily');
    assert.equal(builtin.body.source, 'builtin');
    const configured = await api(server.baseUrl, 'desk-token', 'PUT', '/api/config', {
      providers: { llm: { enabled: true, baseUrl: `${llm.baseUrl}/v1`, model: 'mock', apiKey: 'x' } }
    });
    assert.equal(configured.status, 200);
    const generated = await api(server.baseUrl, 'desk-token', 'GET', '/api/daily?retry=1');
    assert.equal(generated.status, 200);
    assert.equal(generated.body.source, 'llm');
    assert.equal(generated.body.model, 'mock');
    assert.equal(generated.body.words.length, 5);
    await llm.stop();
    const cached = await api(server.baseUrl, 'desk-token', 'GET', '/api/daily');
    assert.equal(cached.body.source, 'llm');
    assert.deepEqual(cached.body.words, generated.body.words);
  } finally {
    await llm.stop();
    await server.stop();
    await rm(dataDir, { recursive: true, force: true });
  }
});

test('concurrent daily requests share one LLM call', async () => {
  const dataDir = tempDir();
  const llm = await startMockLlm();
  const server = await startServer({ dataDir, token: 'desk-token' });
  try {
    await api(server.baseUrl, 'desk-token', 'PUT', '/api/config', {
      providers: { llm: { enabled: true, baseUrl: `${llm.baseUrl}/v1`, model: 'mock', apiKey: 'x' } }
    });
    const [a, b] = await Promise.all([
      api(server.baseUrl, 'desk-token', 'GET', '/api/daily'),
      api(server.baseUrl, 'desk-token', 'GET', '/api/daily')
    ]);
    assert.equal(a.body.source, 'llm');
    assert.equal(b.body.source, 'llm');
    assert.deepEqual(a.body.words, b.body.words);
    const stats = await (await fetch(`${llm.baseUrl}/__stats`)).json();
    assert.equal(stats.daily, 1);
  } finally {
    await llm.stop();
    await server.stop();
    await rm(dataDir, { recursive: true, force: true });
  }
});

test('daily LLM failures fall back with a reason, never 500', async () => {
  const dataDir = tempDir();
  const server = await startServer({ dataDir, token: 'desk-token' });
  try {
    await api(server.baseUrl, 'desk-token', 'PUT', '/api/config', {
      providers: { llm: { enabled: true, baseUrl: 'http://127.0.0.1:1/v1', model: 'mock', apiKey: 'x', timeoutMs: 500 } }
    });
    const result = await api(server.baseUrl, 'desk-token', 'GET', '/api/daily');
    assert.equal(result.status, 200);
    assert.equal(result.body.source, 'builtin');
    assert.match(result.body.reason, /失败/);
    assert.equal(result.body.words.length, 5);
  } finally {
    await server.stop();
    await rm(dataDir, { recursive: true, force: true });
  }
});

test('normalizeDaily pads short word lists and rejects empty content', () => {
  const base = {
    sentence: { en: 'The register is cleared by writing a one.', zh: '写 1 清零。', note: '', keyPhrases: [] },
    words: [
      { word: 'register', phonetic: '/r/', pos: 'n.', meaning: '寄存器', domainNote: '', example: '', exampleZh: '' },
      { word: 'REGISTER', phonetic: '', pos: '', meaning: '', domainNote: '', example: '', exampleZh: '' },
      { word: '  ', phonetic: '', pos: '', meaning: '', domainNote: '', example: '', exampleZh: '' }
    ]
  };
  const padded = normalizeDaily(base, { day: '2026-12-25' });
  assert.equal(padded.words.length, 5);
  assert.equal(padded.words[0].word, 'register');
  assert.equal(new Set(padded.words.map((w) => w.word.toLowerCase())).size, 5);
  assert.equal(normalizeDaily({ ...base, sentence: { ...base.sentence, en: ' ' } }, { day: '2026-12-25' }), null);
  assert.equal(normalizeDaily({ ...base, words: [] }, { day: '2026-12-25' }), null);
});

test('daily words can be added to the wordbook once and definition-less words are backfilled', async () => {
  const dataDir = tempDir();
  const server = await startServer({ dataDir, token: 'desk-token' });
  try {
    const daily = await api(server.baseUrl, 'desk-token', 'GET', '/api/daily');
    const day = daily.body.date;
    const [w0, w1] = daily.body.words;
    assert.equal(w0.index, 0);
    assert.equal(w0.added, false);
    assert.equal(w0.inWordbook, false);
    assert.equal(w0.wordId, null);

    const added = await api(server.baseUrl, 'desk-token', 'POST', '/api/daily/add', {
      date: day,
      index: 0,
      word: w0.word
    });
    assert.equal(added.status, 200);
    assert.equal(added.body.already, false);
    assert.equal(added.body.item.text, w0.word);
    assert.equal(added.body.item.definition.provider, 'daily');
    assert.ok(added.body.item.tags.includes('每日5词'));
    assert.equal(added.body.item.review.state, 'new');
    assert.equal(added.body.item.lookupCount, 0);

    const refreshed = await api(server.baseUrl, 'desk-token', 'GET', '/api/daily');
    assert.equal(refreshed.body.words[0].added, true);
    assert.equal(refreshed.body.words[0].wordId, added.body.item.id);
    assert.equal(refreshed.body.words[1].added, false);

    const again = await api(server.baseUrl, 'desk-token', 'POST', '/api/daily/add', {
      date: day,
      index: 0,
      word: w0.word
    });
    assert.equal(again.body.already, true);
    assert.equal(again.body.filledDefinition, false);

    const existing = await api(server.baseUrl, 'desk-token', 'POST', '/api/words', {
      text: w1.word,
      lookup: false
    });
    assert.equal(existing.status, 200);
    const listed = await api(server.baseUrl, 'desk-token', 'GET', '/api/daily');
    assert.equal(listed.body.words[1].inWordbook, true);
    assert.equal(listed.body.words[1].added, false);
    const filled = await api(server.baseUrl, 'desk-token', 'POST', '/api/daily/add', {
      date: day,
      index: 1,
      word: w1.word
    });
    assert.equal(filled.body.already, true);
    assert.equal(filled.body.filledDefinition, true);
    assert.equal(filled.body.item.id, existing.body.item.id);
    assert.equal(filled.body.item.definition.provider, 'daily');

    const words = await api(server.baseUrl, 'desk-token', 'GET', `/api/words?search=${encodeURIComponent(w0.word)}`);
    assert.equal(words.body.total, 1);

    const wrongDay = await api(server.baseUrl, 'desk-token', 'POST', '/api/daily/add', {
      date: '1999-01-01',
      index: 0,
      word: w0.word
    });
    assert.equal(wrongDay.status, 409);
    const badIndex = await api(server.baseUrl, 'desk-token', 'POST', '/api/daily/add', {
      date: day,
      index: 5,
      word: w0.word
    });
    assert.equal(badIndex.status, 400);
  } finally {
    await server.stop();
    await rm(dataDir, { recursive: true, force: true });
  }
});

test('grammar content ships 6 categories and 18 complete lessons', async () => {
  const dataDir = tempDir();
  const server = await startServer({ dataDir, token: 'desk-token' });
  try {
    const list = await api(server.baseUrl, 'desk-token', 'GET', '/api/grammar');
    assert.equal(list.status, 200);
    assert.equal(list.body.categories.length, 6);
    assert.equal(list.body.stats.total, 18);
    assert.equal(list.body.stats.learned, 0);
    const ids = list.body.categories.flatMap((c) => c.lessons.map((l) => l.id));
    assert.equal(new Set(ids).size, 18);
    assert.ok(list.body.categories.every((c) => c.lessons.length === 3));
    for (const lesson of list.body.categories.flatMap((c) => c.lessons)) {
      assert.ok(lesson.title && lesson.summary);
      assert.equal(lesson.learned, false);
    }
    for (const id of ids) {
      const detail = await api(server.baseUrl, 'desk-token', 'GET', `/api/grammar/${id}`);
      assert.equal(detail.status, 200);
      const item = detail.body.item;
      assert.equal(detail.body.learned, false);
      assert.ok(item.intro && item.tip);
      assert.ok(item.points.length >= 3);
      assert.ok(item.examples.length >= 3);
      assert.ok(item.mistakes.length >= 1);
      assert.ok(item.examples.every((e) => e.en && e.zh));
    }
    assert.equal((await api(server.baseUrl, 'desk-token', 'GET', '/api/grammar/no-such-lesson')).status, 404);
  } finally {
    await server.stop();
    await rm(dataDir, { recursive: true, force: true });
  }
});

test('grammar learning progress toggles and persists', async () => {
  const dataDir = tempDir();
  const server = await startServer({ dataDir, token: 'desk-token' });
  try {
    const list = await api(server.baseUrl, 'desk-token', 'GET', '/api/grammar');
    const id = list.body.categories[0].lessons[0].id;
    const marked = await api(server.baseUrl, 'desk-token', 'PUT', `/api/grammar/${id}/progress`, { learned: true });
    assert.equal(marked.status, 200);
    assert.equal(marked.body.learned, true);
    assert.ok(marked.body.updatedAt);
    const detail = await api(server.baseUrl, 'desk-token', 'GET', `/api/grammar/${id}`);
    assert.equal(detail.body.learned, true);
    let refreshed = await api(server.baseUrl, 'desk-token', 'GET', '/api/grammar');
    assert.equal(refreshed.body.stats.learned, 1);
    assert.equal(refreshed.body.categories[0].lessons[0].learned, true);
    await api(server.baseUrl, 'desk-token', 'PUT', `/api/grammar/${id}/progress`, { learned: false });
    refreshed = await api(server.baseUrl, 'desk-token', 'GET', '/api/grammar');
    assert.equal(refreshed.body.stats.learned, 0);
    assert.equal(
      (await api(server.baseUrl, 'desk-token', 'PUT', '/api/grammar/no-such/progress', { learned: true })).status,
      404
    );
    assert.equal(
      (await api(server.baseUrl, 'desk-token', 'PUT', `/api/grammar/${id}/progress`, { learned: 'yes' })).status,
      400
    );
  } finally {
    await server.stop();
    await rm(dataDir, { recursive: true, force: true });
  }
});

test('malformed 200 LLM responses fall back to builtin, are cached, and never 500', async () => {
  const dataDir = tempDir();
  let calls = 0;
  const llm = http.createServer((req, res) => {
    calls += 1;
    if (calls === 1) {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end('<html>gateway error</html>');
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: { not: 'a string' } } }] }));
  });
  await new Promise((resolve) => llm.listen(0, '127.0.0.1', resolve));
  const port = llm.address().port;
  const server = await startServer({ dataDir, token: 'desk-token' });
  try {
    await api(server.baseUrl, 'desk-token', 'PUT', '/api/config', {
      providers: {
        llm: { enabled: true, baseUrl: `http://127.0.0.1:${port}/v1`, model: 'mock', apiKey: 'x', timeoutMs: 1000 }
      }
    });
    const first = await api(server.baseUrl, 'desk-token', 'GET', '/api/daily');
    assert.equal(first.status, 200);
    assert.equal(first.body.source, 'builtin');
    assert.match(first.body.reason, /无法解析|失败/);
    assert.equal(first.body.words.length, 5);
    assert.equal(calls, 1);
    const retry = await api(server.baseUrl, 'desk-token', 'GET', '/api/daily?retry=1');
    assert.equal(retry.status, 200);
    assert.equal(retry.body.source, 'builtin');
    assert.match(retry.body.reason, /无法解析/);
    assert.equal(calls, 2);
    const cached = await api(server.baseUrl, 'desk-token', 'GET', '/api/daily');
    assert.equal(cached.body.source, 'builtin');
    assert.equal(calls, 2);
  } finally {
    await server.stop();
    await new Promise((resolve) => llm.close(resolve));
    await rm(dataDir, { recursive: true, force: true });
  }
});

test('daily add binds to the displayed word and rejects stale or invalid requests', async () => {
  const dataDir = tempDir();
  const llm = await startMockLlm();
  const server = await startServer({ dataDir, token: 'desk-token' });
  try {
    const builtin = await api(server.baseUrl, 'desk-token', 'GET', '/api/daily');
    const day = builtin.body.date;
    await api(server.baseUrl, 'desk-token', 'PUT', '/api/config', {
      providers: { llm: { enabled: true, baseUrl: `${llm.baseUrl}/v1`, model: 'mock', apiKey: 'x' } }
    });
    const retried = await api(server.baseUrl, 'desk-token', 'GET', '/api/daily?retry=1');
    assert.equal(retried.body.source, 'llm');
    const staleIndex = builtin.body.words.findIndex(
      (word, index) => word.word.toLowerCase() !== retried.body.words[index].word.toLowerCase()
    );
    assert.ok(staleIndex >= 0, 'mock daily words should differ from the builtin set');
    const stale = await api(server.baseUrl, 'desk-token', 'POST', '/api/daily/add', {
      date: day,
      index: staleIndex,
      word: builtin.body.words[staleIndex].word
    });
    assert.equal(stale.status, 409);
    const missingWord = await api(server.baseUrl, 'desk-token', 'POST', '/api/daily/add', { date: day, index: 0 });
    assert.equal(missingWord.status, 400);
    for (const bad of [null, '0', true, 1.5, [0]]) {
      const response = await api(server.baseUrl, 'desk-token', 'POST', '/api/daily/add', {
        date: day,
        index: bad,
        word: retried.body.words[0].word
      });
      assert.equal(response.status, 400, `index ${JSON.stringify(bad)} should be rejected`);
    }
    const fresh = await api(server.baseUrl, 'desk-token', 'POST', '/api/daily/add', {
      date: day,
      index: staleIndex,
      word: retried.body.words[staleIndex].word
    });
    assert.equal(fresh.status, 200);
    assert.equal(fresh.body.item.text, retried.body.words[staleIndex].word);
  } finally {
    await llm.stop();
    await server.stop();
    await rm(dataDir, { recursive: true, force: true });
  }
});

test('grammar copy keeps reviewed teaching points consistent', () => {
  const lessons = new Map(GRAMMAR_CATEGORIES.flatMap((category) => category.lessons).map((lesson) => [lesson.id, lesson]));
  const subjunctive = lessons.get('subjunctive-requirements');
  assert.doesNotMatch(subjunctive.summary, /ensure/);
  const ensurePoint = subjunctive.points.find((point) => /ensure/i.test(point.title));
  assert.ok(ensurePoint);
  assert.doesNotMatch(ensurePoint.body, /It is ensured that the value be written/);
  const perfect = lessons.get('past-vs-present-perfect');
  assert.doesNotMatch(
    perfect.points.map((point) => point.body).join(' '),
    /不要把 since \/ for 和一般过去时连用/
  );
  const comparisons = lessons.get('comparisons-quantities');
  const untilMistake = comparisons.mistakes.find((mistake) => mistake.wrong.includes('leaves reset until'));
  assert.ok(untilMistake);
  assert.doesNotMatch(untilMistake.why, /一直处于复位/);
  const present = lessons.get('simple-present');
  const willMistake = present.mistakes.find((mistake) => mistake.wrong.includes('will'));
  assert.ok(willMistake);
  assert.match(willMistake.wrong, /If the buffer will fill/);
});
