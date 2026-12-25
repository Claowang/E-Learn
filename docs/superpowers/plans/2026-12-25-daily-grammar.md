# 每日一句 / 每日5词 / 语法栏目 · 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在工作台新增「每日」页（每日一句 + 每日5词，大模型生成并按天缓存、内置兜底、5 词可加入现有词库/SRS）和「语法」页（18 课内置课程 + 已学进度）。

**Architecture:** 服务端继续零依赖（Node + `node:sqlite`），新增 `daily` / `grammar` 接口与两张表，每日内容复用现有大模型通道与词条/SRS 逻辑；前端在 `web/src/views/` 新增两个页面、在插件 tabs 里注册两个入口，全部复用现有组件与样式变量。

**Tech Stack:** Node.js ≥ 22.5（`node:sqlite`，无第三方依赖）、React 18 + Vite + TypeScript、Electron 宿主（无需改动业务代码，仅 E2E 覆盖）。

**Spec:** `docs/superpowers/specs/2026-12-25-daily-grammar-design.md`

> 实现备注（最终审查后修订）：`POST /api/daily/add` 额外要求 `word`（当天该位置用户看到的词），不一致返回 409；`index` 必须是 number 类型的整数。以设计文档 4.4 为准。

## Global Constraints

- **git 归人**：实现过程中不执行任何 git 命令（含只读）；每个任务不写 commit 步骤，提交由使用者在交付后执行。
- 服务端零第三方依赖；所有存储走现有 `server/src/db.js` 的 SQLite 连接。
- 日期口径统一用服务端本地日期 `todayKey()`（`YYYY-MM-DD`），与复习日志一致。
- 每日内容形状固定：1 句 + 恰好 5 词；`source` 只能是 `'llm'` 或 `'builtin'`；每日生成的大模型超时上限 30 秒；失败不得返回 500。
- 每日加词只复用现有 `createWord` + `ensureReviewState` + 复习队列，不新建第二套 SRS；不增加 `lookup_count`。
- 语法内容固定 18 课 / 6 类，每课必须有 `intro`、≥3 条 `points`、≥3 条 `examples`、≥1 条 `mistakes`、`tip`。
- 不改变现有五个一级入口的标签、默认落地页（`收录`）与桌面插件默认路由 `#/capture`；新 tab 追加为：收录、每日、复习、词库、语法、统计、设置。
- UI 文案全部中文，颜色只用 `web/src/styles.css` 现有变量；英文发音复用 `PronounceButton`（英音 / 美音），不做中文 TTS。
- 测试不使用真实 `server/data`，一律用 `server/test/helpers.js` 的临时数据目录与 mock LLM。

## Review Focus

- 大模型返回缺字段、少于 5 词、重复词或空句子：必须补齐或整天回退，不能 500、不能出现少于 5 词。
- 同日并发打开每日页：只调用一次大模型，两个响应一致（不重复扣费）。
- 词库已有同名词条但缺释义：`inWordbook=true` 而 `added=false`，加词时只补释义、不重复建词。
- 跨天后再点「加入词库」：旧日期提交返回 409，不能把昨天的词写进今天。
- 内置兜底按天轮换：同一天稳定，连续 10 天每天 5 个词互不重复、句子有变化。

---

### Task 1: 内置兜底内容库

**Files:**
- Create: `server/src/daily-fallback.js`
- Create: `server/test/learning-content.test.js`
- Modify: `package.json`（`test:server` 增加新测试文件）

**Interfaces:**
- Produces:
  - `FALLBACK_SENTENCES: { en, zh, note, keyPhrases: { en, zh }[] }[]`（≥20 条）
  - `FALLBACK_WORDS: { word, phonetic, pos, meaning, domainNote, example, exampleZh }[]`（≥50 条，`word` 不区分大小写唯一）
  - `dayIndex(day: string): number`（`day='YYYY-MM-DD'`；返回自 1970-01-01 起的整数天，与服务器时区无关）
  - `fallbackSentence(day: string): Sentence`（按 `dayIndex % FALLBACK_SENTENCES.length` 取）
  - `pickFallbackWords(day: string, count = 5, exclude: string[] = []): WordSeed[]`（从 `(dayIndex * 5) % FALLBACK_WORDS.length` 起循环取，跳过 `exclude` 中的词与重复词）

- [x] **Step 1: 把新测试文件加入 `test:server`，写失败测试**

`package.json` 的脚本改为：

```json
"test:server": "node --test --test-isolation=none server/test/desktop-contract.test.js server/test/learning-content.test.js"
```

`server/test/learning-content.test.js` 先写：

```js
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FALLBACK_SENTENCES,
  FALLBACK_WORDS,
  fallbackSentence,
  pickFallbackWords
} from '../src/daily-fallback.js';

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
```

- [x] **Step 2: 运行测试，确认因模块不存在而失败**

Run: `node --test --test-isolation=none server/test/learning-content.test.js`
Expected: FAIL，`ERR_MODULE_NOT_FOUND`（`../src/daily-fallback.js`）。

- [x] **Step 3: 实现 `server/src/daily-fallback.js`**

- 写入 ≥20 条技术英语句子与 ≥50 个嵌入式技术高频词；词条字段写全，释义与例句必须准确、贴合嵌入式语境。
- 实现 `dayIndex`：解析 `YYYY-MM-DD` 后返回 `Math.floor(Date.UTC(y, m - 1, d) / 86400000)`。
- `fallbackSentence`、`pickFallbackWords` 按 Interfaces 的正取模与跳过规则实现（`exclude` 转小写集合）。

- [x] **Step 4: 运行测试，确认通过**

Run: `node --test --test-isolation=none server/test/learning-content.test.js`
Expected: PASS，1 test passed。

---

### Task 2: 每日内容接口（大模型生成、按天缓存、内置兜底）

**Files:**
- Modify: `server/src/db.js`（SCHEMA 增加 `daily_content` 表）
- Modify: `server/src/providers/llm.js`（抽取共享 JSON 请求 helper；新增 `generateDailyWithLlm`）
- Modify: `server/src/tools/mock-llm.js`（识别每日提示词、`GET /__stats`）
- Create: `server/src/daily.js`
- Modify: `server/src/api.js`（`GET /api/daily` 路由与 import）
- Modify: `server/test/learning-content.test.js`

**Interfaces:**
- Produces:
  - `server/src/daily.js`：
    - `normalizeDaily(raw, { day }): { sentence, words } | null`（`sentence.en` 为空或没有任何有效词返回 `null`；1–4 个有效词用内置词池补齐到 5 个）
    - `getDailyContent(config, { retry = false } = {}): Promise<{ date, source: 'llm'|'builtin', reason: string, model: string, sentence: Sentence, words: WordSeed[] }>`
  - `server/src/providers/llm.js`：`generateDailyWithLlm(settings, { date, avoidWords = [] }): Promise<{ ok: true, raw: object, model: string, usage: object|null } | { ok: false, provider: 'llm', error: string }>`
  - `GET /api/daily` 与 `GET /api/daily?retry=1` 返回 `getDailyContent` 的结果（`words` 暂不加 `index/added/inWordbook/wordId`，Task 3 再加）。
  - mock LLM 的每日提示词标记：系统提示词必须包含字面量 `每日英语学习`；mock 用它区分每日请求与查词请求。
- 每日系统提示词要求模型只输出一个 JSON：`sentence: { en, zh, note, keyPhrases: [{en, zh}] }`、`words: [{ word, phonetic, pos, meaning, domainNote, example, exampleZh }]`；`words` 恰好 5 个、至少 1 个动词、避开 `avoidWords`；句子 12–25 词、来自 Datasheet / 手册 / Errata / Issue / 工程邮件语境；只输出 JSON。
- `daily_content` 表结构严格按设计文档 4.1（`day` 主键、`payload`、`source`、`model`、`reason`、`created_at`、`updated_at`）。
- `getDailyContent` 行为：按 `todayKey()` 取当天；有缓存且不是「`retry` 且缓存为 `builtin`」时直接返回缓存；无缓存或需要重试时，`providers.llm.enabled && apiKey` 才调用 `generateDailyWithLlm`，否则/失败/归一化为 `null` 时用内置内容并写 `reason`（`大模型未启用` / `未配置大模型 API Key` / `大模型生成失败：<截断 200 字>` / `大模型返回的每日内容无法解析`）；无论成功或兜底都 upsert 当天这一行；同一天并发生成共享一个进行中的 Promise；最近 7 天缓存词条里的单词去重后最多取 35 个作为 `avoidWords`。`retry=1` 且当天已缓存 `llm` 时不再生成。

- [x] **Step 1: 写失败测试（内置路径、LLM 路径与缓存、并发单次调用、失败兜底、归一化）**

在 `server/test/learning-content.test.js` 追加（保留 Task 1 的测试）：

```js
import { rm } from 'node:fs/promises';
import { api, startMockLlm, startServer, tempDir } from './helpers.js';
import { normalizeDaily } from '../src/daily.js';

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
```

> `?retry=1` 测试在 mock 停掉后仍能从缓存取到 `llm` 内容；`llm.stop()` 在 finally 里再调用也应安全（`stopChild` 对已退出的子进程直接返回）。并发测试依赖 `GET /__stats`。

- [x] **Step 2: 运行测试，确认失败**

Run: `node --test --test-isolation=none server/test/learning-content.test.js`
Expected: FAIL（`daily.js` / 接口 / mock `__stats` 尚不存在）。

- [x] **Step 3: 实现**

- `server/src/db.js` 的 `SCHEMA` 增加 `daily_content` 表（字段见设计 4.1）。
- `server/src/providers/llm.js`：
  - 新增内部 `requestJsonCompletion(settings, { system, user, temperature, timeoutMs })`，集中处理 `chat/completions` 请求、`response_format` 被 400 拒绝时去掉重试一次、`extractJsonObject` 解析、错误文案；`lookupWithLlm` 改用它但保持输出结构与错误文案不变（现有契约测试必须继续通过）。
  - 新增 `generateDailyWithLlm`，使用 `DAILY_SYSTEM_PROMPT`（必须包含 `每日英语学习`）、用户提示词包含日期与 `avoidWords`，`temperature: 0.7`，`timeoutMs: Math.min(Number(settings.timeoutMs) || 60000, 30000)`；返回 `{ ok: true, raw, model, usage }` 或 `{ ok: false, provider: 'llm', error }`。
- `server/src/tools/mock-llm.js`：维护 `{ lookup, daily }` 计数；`GET /__stats` 返回 JSON；每日请求返回固定 JSON（1 句 + 5 个有效词，字段齐全）。
- `server/src/daily.js`：实现 `normalizeDaily`、`getDailyContent`（缓存、进行中 Promise 复用、upsert、`avoidWords`）与内部 fallback 选择；从 `daily-fallback.js` 和 `llm.js` 引入所需函数。
- `server/src/api.js`：在 `handleApi` 里加：

```js
if (head === 'daily' && !tail && method === 'GET') {
  return { body: await getDailyContent(config, { retry: query.get('retry') === '1' }) };
}
```

- [x] **Step 4: 运行测试，确认全绿（含原契约测试）**

Run: `npm run test:server`
Expected: 原 `desktop-contract.test.js` 全部 PASS + 新增测试 PASS（注意 `?retry=1` 测试里对已停 mock 的 `__stats` 请求要静默失败）。

---

### Task 3: 每日5词加入词库（含缺释义词条的补充）

**Files:**
- Modify: `server/src/daily.js`（新增 `dailyWordCard`）
- Modify: `server/src/api.js`（`added/inWordbook/wordId`、`POST /api/daily/add`、`PROVIDER_PREFERENCE` 末尾加 `'daily'`）
- Modify: `server/test/learning-content.test.js`

**Interfaces:**
- Produces:
  - `dailyWordCard(word: WordSeed, { source, model }): DefinitionCard`：`provider: 'daily'`、`model: source === 'llm' ? model : 'builtin'`、`translation: word.meaning`、`pos: [word.pos]`、`phonetics: { us: word.phonetic, uk: '' }`、`senses: [{ pos: word.pos, meaning: word.meaning, note: word.domainNote }]`、`domainNote: word.domainNote`、`examples: [{ en: word.example, zh: word.exampleZh }]`、其余数组为空字符串/空数组。
  - `GET /api/daily` 每个词追加 `index`（0–4）、`added`（在词库且有至少一份释义）、`inWordbook`、`wordId`（在词库时的 id，否则 `null`）。
  - `POST /api/daily/add`，body `{ date, index }`：
    - `date !== todayKey()` → 409 `{ error: '日期已变化，请刷新今日内容后再加入' }`
    - `index` 不是 0–4 整数 → 400
    - 已有词且有释义 → `{ ok: true, already: true, filledDefinition: false, item }`
    - 已有词但无释义 → 写 `dailyWordCard` 后 `{ ok: true, already: true, filledDefinition: true, item }`
    - 没有词 → 用 `createWord({ text: word.word, kind: 'word', sourceDoc: '每日5词 · ' + day, sourceSentence: word.example, tags: ['每日5词'], lookup: false })`，再写 `dailyWordCard`，返回 `{ ok: true, already: false, filledDefinition: false, item }`。
    - 返回的 `item` 都是 `hydrate` 后的词条；不增加 `lookup_count`。

- [x] **Step 1: 写失败测试**

```js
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

    const added = await api(server.baseUrl, 'desk-token', 'POST', '/api/daily/add', { date: day, index: 0 });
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

    const again = await api(server.baseUrl, 'desk-token', 'POST', '/api/daily/add', { date: day, index: 0 });
    assert.equal(again.body.already, true);
    assert.equal(again.body.filledDefinition, false);

    const existing = await api(server.baseUrl, 'desk-token', 'POST', '/api/words', {
      text: w1.word,
      lookup: false
    });
    assert.equal(existing.status, 200);
    const listed = await api(server.baseUrl, 'desk-token', 'GET', `/api/daily`);
    assert.equal(listed.body.words[1].inWordbook, true);
    assert.equal(listed.body.words[1].added, false);
    const filled = await api(server.baseUrl, 'desk-token', 'POST', '/api/daily/add', { date: day, index: 1 });
    assert.equal(filled.body.already, true);
    assert.equal(filled.body.filledDefinition, true);
    assert.equal(filled.body.item.id, existing.body.item.id);
    assert.equal(filled.body.item.definition.provider, 'daily');

    const words = await api(server.baseUrl, 'desk-token', 'GET', `/api/words?search=${encodeURIComponent(w0.word)}`);
    assert.equal(words.body.total, 1);

    const wrongDay = await api(server.baseUrl, 'desk-token', 'POST', '/api/daily/add', {
      date: '1999-01-01',
      index: 0
    });
    assert.equal(wrongDay.status, 409);
    const badIndex = await api(server.baseUrl, 'desk-token', 'POST', '/api/daily/add', { date: day, index: 5 });
    assert.equal(badIndex.status, 400);
  } finally {
    await server.stop();
    await rm(dataDir, { recursive: true, force: true });
  }
});
```

- [x] **Step 2: 运行测试，确认失败**

Run: `node --test --test-isolation=none server/test/learning-content.test.js`
Expected: FAIL（`added` 字段缺失 / `/api/daily/add` 404）。

- [x] **Step 3: 实现**

- `daily.js` 加 `dailyWordCard`。
- `api.js`：
  - import `dailyWordCard`；`PROVIDER_PREFERENCE` 末尾加 `'daily'`。
  - 新增 `decorateDaily(content)`：对每个词用 `findWordByKey(lookupKey(word.word))` 查有效词条，批量用 `definitionsFor` 判断是否有释义，返回带 `index, added, inWordbook, wordId` 的词数组。
  - `GET /api/daily` 返回 `decorateDaily(await getDailyContent(...))`。
  - 新增 `addDailyWord(body)` 按 Interfaces 实现；`POST /api/daily/add` 路由到它。
  - 注意：`storeDefinition` 不更新词条 `rev/updated_at` 与现有查词行为一致；`createWord` 返回的 `status` 在 `lookup:false` 时为 200。

- [x] **Step 4: 运行测试，确认通过**

Run: `npm run test:server`
Expected: 全部 PASS。

---

### Task 4: 语法栏目内容与进度接口

**Files:**
- Create: `server/src/grammar-content.js`
- Create: `server/src/grammar.js`
- Modify: `server/src/db.js`（SCHEMA 增加 `grammar_progress` 表）
- Modify: `server/src/api.js`（grammar 路由与 import）
- Modify: `server/test/learning-content.test.js`

**Interfaces:**
- Produces:
  - `GRAMMAR_CATEGORIES: { name: string, lessons: Lesson[] }[]`，6 类 × 3 课 = 18 课；`Lesson = { id, category, title, summary, intro, points: { title, body }[], examples: { en, zh, note }[], mistakes: { wrong, right, why }[], tip }`，`id` 全局唯一、稳定的小写 slug。
  - `server/src/grammar.js`：`listGrammar()`、`getGrammarLesson(id)`、`setGrammarLearned(id, learned)`。
  - API：`GET /api/grammar` → `{ categories: [{ name, lessons: [{ id, title, summary, learned }] }], stats: { total, learned } }`；`GET /api/grammar/:id` → `{ item: Lesson, learned, updatedAt }`（未知 404）；`PUT /api/grammar/:id/progress` body `{ learned: boolean }` → `{ ok: true, lessonId, learned, updatedAt }`（unknown id 404，非布尔 400）。全部接口需鉴权（沿用现有规则）。
  - 课程分布：句子骨架 / 时态与语态 / 情态与虚拟 / 从句 / 非谓语与修饰 / 技术文档高频结构，各 3 课，主题按设计文档 4.5 的表。

- [x] **Step 1: 写失败测试**

```js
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
    const detail = await api(server.baseUrl, 'desk-token', 'GET', `/api/grammar/${ids[0]}`);
    assert.equal(detail.status, 200);
    const item = detail.body.item;
    assert.equal(detail.body.learned, false);
    assert.ok(item.intro && item.tip);
    assert.ok(item.points.length >= 3);
    assert.ok(item.examples.length >= 3);
    assert.ok(item.mistakes.length >= 1);
    assert.ok(item.examples.every((e) => e.en && e.zh));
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
    let detail = await api(server.baseUrl, 'desk-token', 'GET', `/api/grammar/${id}`);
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
```

- [x] **Step 2: 运行测试，确认失败**

Run: `node --test --test-isolation=none server/test/learning-content.test.js`
Expected: FAIL（接口 404 / 模块不存在）。

- [x] **Step 3: 实现**

- 编写 `server/src/grammar-content.js`：按 Interfaces 与设计 4.5 写满 18 课；讲解准确、例句来自技术文档语境，常见错误写 `wrong`/`right`/`why`。
- `server/src/grammar.js`：模块加载时按 `id` 建索引；`listGrammar` 合并 `grammar_progress`（`SELECT lesson_id, learned, updated_at FROM grammar_progress`）；`getGrammarLesson` 返回 `{ item, learned, updatedAt }` 或 `null`；`setGrammarLearned` upsert 并调用 `nextRev()` 记修订。
- `server/src/db.js` 的 `SCHEMA` 增加 `grammar_progress` 表（字段见设计 4.1）。
- `server/src/api.js` 的 `handleApi` 加路由：`GET /api/grammar`；`GET /api/grammar/:id`；`PUT /api/grammar/:id/progress`（把 `tail` 按 `/` 拆成 `id` 与 `action`，校验 `typeof body?.learned === 'boolean'`，未知 id 返回 404）。

- [x] **Step 4: 运行测试，确认通过**

Run: `npm run test:server`
Expected: 全部 PASS。

---

### Task 5: 前端「每日」页

**Files:**
- Modify: `web/src/types.ts`（`DailySentence`、`DailyWord`、`DailyContent`）
- Modify: `web/src/api.ts`（`getDaily`、`addDailyWord`）
- Modify: `web/src/components.tsx`（新增 `IconCalendar`）
- Modify: `web/src/util.ts`（`providerLabel('daily')` → `'每日5词'`）
- Modify: `web/src/plugins/learning/index.tsx`（tabs 加每日，渲染 `Daily`）
- Modify: `web/src/styles.css`（每日页样式）
- Create: `web/src/views/Daily.tsx`

**Interfaces:**
- Produces:
  - `Daily({ config, notify, onQueueChanged }: { config: AppConfig | null; notify: Notify; onQueueChanged: () => void })`
  - `api.getDaily(retry = false): Promise<DailyContent>`
  - `api.addDailyWord(date: string, index: number): Promise<{ ok: boolean; already: boolean; filledDefinition: boolean; item: Word }>`
  - `IconCalendar: ComponentType<{ className?: string }>`
  - Tabs 顺序：收录、每日、复习、词库、语法（Task 6 加）、统计、设置。

- [x] **Step 1: 实现类型与接口封装**

`web/src/types.ts` 加：

```ts
export interface DailySentence {
  en: string;
  zh: string;
  note: string;
  keyPhrases: { en: string; zh: string }[];
}

export interface DailyWord {
  index: number;
  word: string;
  phonetic: string;
  pos: string;
  meaning: string;
  domainNote: string;
  example: string;
  exampleZh: string;
  added: boolean;
  inWordbook: boolean;
  wordId: string | null;
}

export interface DailyContent {
  date: string;
  source: 'llm' | 'builtin';
  reason: string;
  model: string;
  sentence: DailySentence;
  words: DailyWord[];
}
```

`web/src/api.ts` 加：

```ts
getDaily: (retry = false) => request<DailyContent>(`/api/daily${retry ? '?retry=1' : ''}`),

addDailyWord: (date: string, index: number) =>
  request<{ ok: boolean; already: boolean; filledDefinition: boolean; item: Word }>('/api/daily/add', {
    method: 'POST',
    body: JSON.stringify({ date, index })
  }),
```

- [x] **Step 2: 实现 `Daily.tsx`**

- 挂载时 `api.getDaily()`；`loading` 时显示带 `Spinner` 的 `.banner`（「正在生成今天的每日内容…」）；出错显示错误卡 + 重试按钮。
- 头部：`<h1>每日学习</h1>`、日期、来源 chip（`AI 生成` / `内置内容`）、刷新按钮（`IconRefresh`）。
- `source === 'builtin'` 时显示 `.banner`：`今天使用内置内容：${reason}` + `重试 AI 生成`（调用 `getDaily(true)`）+ `去设置`（与 `Capture.tsx` 的 `openSettings` 写法一致：`window.desktop ? window.desktop.openWorkbench('#/settings') : (window.location.hash = '#/settings')`）。
- 句子卡：`<h2>每日一句</h2>`、英文（`.daily-sentence`）、中文（`.daily-sentence-zh`）、`PronounceButton`（`config?.tts.accent || 'us'`）、`CopyButton`、`keyPhrases` chips、`note` 用 `.notebox`（标题 `看点`）。
- 词卡：`<h2>每日5词</h2>`；每词 `<article className="card stack daily-wordcard">`，含 `.daily-word` 单词、`pos` chip、音标、`PronounceButton`；按钮三态（`added` → 禁用按钮「已在词库」；`inWordbook && !added` → 「补充释义」；否则「加入词库」）。点击调用 `api.addDailyWord(data.date, word.index)`，成功后更新该词为 `added: true, inWordbook: true, wordId: res.item.id`，通知：`res.already ? (res.filledDefinition ? '已补充释义' : '这个词已经在词库里了') : '已加入词库，进入复习队列'`，并调用 `onQueueChanged()`；`ApiError` 409 时通知错误并重新加载当天内容。
- 词卡正文：中文释义、`.notebox`（`技术语境` + `domainNote`）、`.ex` 例句（英文 + 中文 + `PronounceButton`）。
- `adding` 状态用 index 记录；按钮禁用并显示 `Spinner`。
- 样式：`.daily-sentence`（约 1.15rem、600 字重）、`.daily-sentence-zh`（`--muted`、0.92rem）、`.daily-word`（约 1.25rem、650 字重）；其他沿用现有类。

- [x] **Step 3: 注册 tab 与 provider 标签**

- `components.tsx` 加 `IconCalendar`（`svg` 工厂 + 日历路径）。
- `util.ts` 的 `providerLabel` 加 `if (provider === 'daily') return '每日5词';`。
- `plugins/learning/index.tsx`：`tabs` 在「收录」后插入 `{ key: 'daily', label: '每日', icon: IconCalendar }`（IconCalendar 从 components 引入）；`renderWorkbench` 在 capture 分支后加 `daily` 分支渲染 `<Daily config={ctx.config} notify={ctx.notify} onQueueChanged={ctx.onQueueChanged} />`。

- [x] **Step 4: 构建验证**

Run: `npm --prefix web run build`
Expected: `tsc --noEmit` 与 Vite build 均成功，无类型错误。

---

### Task 6: 前端「语法」页

**Files:**
- Modify: `web/src/types.ts`（`GrammarLessonSummary`、`GrammarCategory`、`GrammarLesson`、`GrammarList`）
- Modify: `web/src/api.ts`（`listGrammar`、`getGrammarLesson`、`setGrammarLearned`）
- Modify: `web/src/plugins/learning/index.tsx`（tabs 加语法、渲染 `Grammar`）
- Modify: `web/src/styles.css`（语法页样式）
- Create: `web/src/views/Grammar.tsx`

**Interfaces:**
- Produces:
  - `Grammar({ notify, accent }: { notify: Notify; accent?: string })`
  - `api.listGrammar(): Promise<GrammarList>`
  - `api.getGrammarLesson(id: string): Promise<{ item: GrammarLesson; learned: boolean; updatedAt: string | null }>`
  - `api.setGrammarLearned(id: string, learned: boolean): Promise<{ ok: boolean; lessonId: string; learned: boolean; updatedAt: string }>`
  - 类型：

```ts
export interface GrammarLessonSummary { id: string; title: string; summary: string; learned: boolean }
export interface GrammarCategory { name: string; lessons: GrammarLessonSummary[] }
export interface GrammarList { categories: GrammarCategory[]; stats: { total: number; learned: number } }
export interface GrammarLesson {
  id: string;
  category: string;
  title: string;
  summary: string;
  intro: string;
  points: { title: string; body: string }[];
  examples: { en: string; zh: string; note: string }[];
  mistakes: { wrong: string; right: string; why: string }[];
  tip: string;
}
```

- [x] **Step 1: 实现接口封装与类型**（同上 `types.ts` / `api.ts`）

- [x] **Step 2: 实现 `Grammar.tsx`**

- 列表视图：`<h1>语法学习</h1>`、已学进度 `已学 x / y`（`.chip.accent`）+ `.progress` 进度条；按 `categories` 分组，`section-title` 显示分类名；每课一个 `<button className="grammar-row">`，左边标题（`.t`）+ 摘要（`.d`），右边 `已学` chip（`.chip.ok`）或 `IconChevron`。
- 点击课程：`api.getGrammarLesson(id)`；加载时显示 `Spinner`；详情视图有返回按钮（「← 返回课程列表」）、分类 chip、`<h1>` 标题、intro、`<h2>讲解</h2>` + 每个 point 的 `h3`/`p`、`<h2>技术英语例句</h2>` + `.ex`（英文 + 中文 + `PronounceButton` + note）、`<h2>常见错误</h2>` + wrong/right/why 对比块、`tip` 的 `.notebox.purple`。
- 底部按钮：`标记为已学` / `标记为未学`（`btn primary block` / `btn ghost block`，保存中禁用 + `Spinner`）；保存成功后更新详情 `learned` 与列表里该课 `learned`、`stats.learned`，并 `notify('已标记为已学', 'ok')` / `notify('已标记为未学')`；失败 `notify(error.message, 'error')`。
- 样式：`.grammar-row` 按钮卡（宽度 100%、`--surface` 背景、边框、左对齐、hover 边框变亮）；`.grammar-row .t` / `.d`；`.grammar-mistake` 块与 `.wrong` / `.right` 颜色（用现状色系，不新增 CSS 变量）。

- [x] **Step 3: 注册语法 tab**

- `plugins/learning/index.tsx`：复用现有 `IconBook`，在「词库」后插入 `{ key: 'grammar', label: '语法', icon: IconBook }`；`renderWorkbench` 加 `grammar` 分支渲染 `<Grammar notify={ctx.notify} accent={ctx.config?.tts.accent || 'us'} />`。

- [x] **Step 4: 构建验证**

Run: `npm --prefix web run build`
Expected: 成功，无类型错误。

---

### Task 7: 桌面 E2E、文档与全量回归

**Files:**
- Create: `desktop/test/daily-grammar.e2e.test.mjs`
- Modify: `package.json`（`test:desktop` 加入新测试文件）
- Modify: `README.md`

**Interfaces:**
- Consumes: 前六个任务的全部接口与界面；测试走桌面应用（临时 userDataDir、无大模型 Key → 内置兜底），只用 UI 与 `api()` helper 验证。

- [x] **Step 1: 写并运行桌面 E2E**

```js
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { api, closeApp, launchApp, workspaceTemp } from './helpers.mjs';

test('daily content adds a word and grammar progress persists', async () => {
  const userDataDir = workspaceTemp('daily-grammar-');
  const handle = await launchApp({ userDataDir, skipSetup: true });
  try {
    const { main } = handle;
    await main.getByText('收录生词', { exact: true }).waitFor({ state: 'visible', timeout: 15000 });

    await main.locator('.sidebar .navitem', { hasText: '每日' }).click();
    await main.getByText('每日一句', { exact: true }).waitFor({ timeout: 15000 });
    await main.getByText('每日5词', { exact: true }).waitFor({ timeout: 15000 });
    assert.equal(await main.locator('.daily-wordcard').count(), 5);
    await main.locator('.daily-wordcard').first().getByRole('button', { name: '加入词库', exact: true }).click();
    await main.locator('.daily-wordcard').first().getByRole('button', { name: '已在词库', exact: true }).waitFor({ timeout: 5000 });
    const daily = await api(main, 'GET', '/api/daily');
    assert.equal(daily.body.words[0].added, true);

    await main.locator('.sidebar .navitem', { hasText: '语法' }).click();
    await main.getByText('语法学习', { exact: true }).waitFor({ timeout: 10000 });
    await main.locator('.grammar-row').first().click();
    await main.getByText('讲解', { exact: true }).waitFor({ timeout: 5000 });
    await main.getByRole('button', { name: '标记为已学', exact: true }).click();
    await main.getByRole('button', { name: '标记为未学', exact: true }).waitFor({ timeout: 5000 });
    const grammar = await api(main, 'GET', '/api/grammar');
    assert.equal(grammar.body.stats.learned, 1);
  } finally {
    await closeApp(handle);
    await fs.rm(userDataDir, { recursive: true, force: true });
  }
});
```

- `package.json` 的 `test:desktop` 在末尾追加 `desktop/test/daily-grammar.e2e.test.mjs`。
- 先构建前端再跑该测试：`npm run build && node --test --test-isolation=none desktop/test/daily-grammar.e2e.test.mjs`；Expected: PASS。
- 若 E2E 因环境（无显示 / Electron 沙箱）无法启动，保留测试并把完整报错写进交付说明，改用服务端测试 + 构建 + 手工冒烟验证，不得删测试假装通过。

- [x] **Step 2: 更新 README**

- 「功能」列表补充：每日一句 + 每日5词（AI 生成 + 内置兜底、按天缓存、词可加入词库进入复习）、语法学习（18 课、已学进度）。
- 桌面章节的「现有五页」改成七个页面（收录 / 每日 / 复习 / 词库 / 语法 / 统计 / 设置）。
- 目录结构补充 `server/src/daily.js`、`daily-fallback.js`、`grammar.js`、`grammar-content.js` 与 `web/src/views/Daily.tsx`、`Grammar.tsx`。
- 如果 `test:desktop` 的测试数量变了，同步更新 README 里括号里的项数（以实际输出为准）。

- [x] **Step 3: 全量验证**

Run（按顺序）:
```powershell
npm run test:server
npm --prefix web run build
npm run check:contrast
npm run test:desktop
```
Expected:
- `test:server` 全部 PASS（原契约测试 + 新增每日/语法测试）。
- 前端构建成功。
- 对比度检查 `contrast check passed`。
- `test:desktop` 全部 PASS（若环境不支持 Electron，记录完整报错并至少确认原有与新增服务端测试、构建、对比度通过）。

- [x] **Step 4: 不执行 git；交付时给出改动点、复用/新建说明、验证结果和建议的 git 命令（含英文 commit message）。**

---

## Self-Review（写完后已逐项核对）

- **Spec coverage**：每日生成/缓存/兜底（Task 2）、加词与补释义（Task 3）、语法内容/进度（Task 4）、每日页（Task 5）、语法页（Task 6）、测试/文档/回归（Task 7）；设计 4.1–4.8 均能对应。
- **Step scan**：每个测试步骤带命令与期望结果；实现步骤给出文件、签名、固定值，不写可由签名和测试推导的函数体。
- **Type consistency**：`DailyWord` 的 `index/added/inWordbook/wordId` 在服务端 Task 3 与前端 Task 5 同名；`GrammarLesson` 字段与 `grammar-content.js`、API、UI 一致；`getDailyContent` 返回字段与 `DailyContent` 对齐；`providerLabel('daily')` 与 `PROVIDER_PREFERENCE` 对应。
- **Review Focus 覆盖**：缺字段/短词表/空句（Task 2 归一化测试）、并发单次调用（Task 2 `__stats` 测试）、缺释义词条（Task 3 测试）、跨天 409（Task 3 测试）、兜底轮换（Task 1 测试）。
- **Proportion**：计划按任务列接口与测试，不贴业务函数完整实现。

