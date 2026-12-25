import { extractJsonObject, truncate } from '../util.js';

const SYSTEM_PROMPT = `你是一位专门帮助中国嵌入式软件工程师阅读英文技术文档的词汇助手。
你熟悉芯片 Datasheet、Reference Manual、Errata、应用笔记、通信协议标准和开源项目的英文表达习惯。

你的任务是解释用户遇到的单词、短语或句子。要求：
1. 用简体中文解释，简明准确，不要空话。
2. 必须结合嵌入式/电子/计算机领域语境：如果这个词在技术文档里有不同于日常英语的含义，一定要指出。
3. 例句要像真实技术文档或工程交流里的句子，不要写文学化的句子。
4. 只输出一个 JSON 对象，不要输出 Markdown 代码块、不要任何解释性前后缀文字。
5. 拼写检查只针对单个英文单词：短语、整句、缩写、型号、变量名、公司/产品名一律视为拼写正确。
   英式/美式拼写差异（behaviour/behavior）不算错误，领域术语（datasheet、debounce、errata）也不算错误。
   只有在明显是打字错误时才给出建议，并保证建议是真实存在的常用词。

JSON 字段定义（严格遵守，缺失内容用空字符串或空数组，不要省略字段）：
{
  "translation": "最直接的中文意思，一行以内",
  "pos": ["n.", "v."],
  "phonetics": { "us": "/美式音标/", "uk": "/英式音标/" },
  "senses": [
    { "pos": "词性缩写", "meaning": "中文释义", "note": "什么场景下用这个义项，语域或限制" }
  ],
  "domainNote": "该词在嵌入式/电子/协议/软件工程语境下的特殊含义、常见误译或坑点；若与通用含义一致则写清",
  "abbreviations": [
    { "term": "缩写原文", "full": "English full form", "zh": "中文全称" }
  ],
  "collocations": ["高频搭配或固定表达，附中文"],
  "examples": [ { "en": "英文例句", "zh": "中文翻译" } ],
  "synonymNotes": [ { "word": "近义词", "distinction": "和本词的技术语感差异" } ],
  "writingExamples": ["3 条可直接用于邮件/commit message/issue/文档的英文句子"],
  "memoryHook": "记忆方法：词根词缀、联想、易混点，一到两句",
  "spelling": {
    "isCorrect": true,
    "suggestion": "如果拼写有误，给出正确拼写；否则空字符串",
    "note": "判断依据，一句话；没有把握时把 isCorrect 设为 true"
  }
}`;

function buildUserPrompt({ text, kind, sourceDoc, sourceSentence }) {
  const lines = [`需要解释的内容：${text}`, `类型：${kind}`];
  if (sourceDoc) lines.push(`来源文档：${sourceDoc}`);
  if (sourceSentence) {
    lines.push(`我遇到它时的原句：${sourceSentence}`);
    lines.push('请让释义贴合这句话中的实际含义。');
  }
  if (kind === 'sentence') {
    lines.push(
      '这是一整句：请给出整句翻译、句子结构拆解要点、其中的关键短语，并把它放进 examples 与 collocations。'
    );
  }
  lines.push(
    'examples 给 2 到 3 条，writingExamples 必须给满 3 条，collocations 至少 3 条（不足则给最接近的固定表达）。'
  );
  return lines.join('\n');
}

function normalize(raw, meta) {
  const phonetics = raw.phonetics && typeof raw.phonetics === 'object' ? raw.phonetics : {};
  const asArray = (value) => (Array.isArray(value) ? value.filter(Boolean) : value ? [value] : []);
  return {
    provider: 'llm',
    model: meta.model,
    translation: String(raw.translation || '').trim(),
    pos: asArray(raw.pos).map(String),
    phonetics: {
      us: String(phonetics.us || '').trim(),
      uk: String(phonetics.uk || '').trim()
    },
    senses: asArray(raw.senses).map((s) => ({
      pos: String(s?.pos || '').trim(),
      meaning: String(s?.meaning || '').trim(),
      note: String(s?.note || '').trim()
    })),
    domainNote: String(raw.domainNote || '').trim(),
    abbreviations: asArray(raw.abbreviations).map((a) => ({
      term: String(a?.term || '').trim(),
      full: String(a?.full || '').trim(),
      zh: String(a?.zh || '').trim()
    })),
    collocations: asArray(raw.collocations).map((c) =>
      typeof c === 'string' ? { en: c, zh: '' } : { en: String(c?.en || ''), zh: String(c?.zh || '') }
    ),
    examples: asArray(raw.examples).map((e) => ({
      en: String(e?.en || '').trim(),
      zh: String(e?.zh || '').trim()
    })),
    synonymNotes: asArray(raw.synonymNotes).map((s) => ({
      word: String(s?.word || '').trim(),
      distinction: String(s?.distinction || '').trim()
    })),
    writingExamples: asArray(raw.writingExamples).map(String),
    memoryHook: String(raw.memoryHook || '').trim(),
    spelling: {
      // Be conservative: only flag when the model explicitly says it is wrong and
      // actually proposes a replacement.
      isCorrect:
        raw.spelling?.isCorrect === false && String(raw.spelling?.suggestion || '').trim()
          ? false
          : true,
      suggestion: String(raw.spelling?.suggestion || '').trim(),
      note: String(raw.spelling?.note || '').trim()
    }
  };
}

async function requestCompletion(url, settings, body, timeoutMs = settings.timeoutMs ?? 60000) {
  return fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${settings.apiKey}`
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs)
  });
}

/**
 * One JSON-mode chat completion shared by word lookup and daily content.
 * Returns { ok: true, parsed, usage } or { ok: false, error }.
 */
async function requestJsonCompletion(
  settings,
  { system, user, temperature = 0.2, timeoutMs = settings.timeoutMs ?? 60000 }
) {
  if (!settings.apiKey) {
    return { ok: false, error: '未配置大模型 API Key' };
  }
  const url = `${settings.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const body = {
    model: settings.model,
    temperature,
    stream: false,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user }
    ]
  };

  let response;
  try {
    response = await requestCompletion(url, settings, body, timeoutMs);
  } catch (err) {
    return { ok: false, error: `请求大模型失败：${err.message}` };
  }

  if (!response.ok) {
    const detail = truncate(await response.text().catch(() => ''), 300);
    if (response.status === 400 && /response_format/i.test(detail)) {
      // Some OpenAI-compatible gateways reject response_format; retry once without it.
      delete body.response_format;
      try {
        const retry = await requestCompletion(url, settings, body, timeoutMs);
        if (retry.ok) {
          const data = await retry.json();
          const content = data?.choices?.[0]?.message?.content;
          const parsed = typeof content === 'string' ? extractJsonObject(content) : null;
          if (parsed) return { ok: true, parsed, usage: data?.usage || null };
        }
      } catch {
        /* fall through to the original error */
      }
    }
    return { ok: false, error: `大模型返回 ${response.status}：${detail}` };
  }

  let data;
  try {
    data = await response.json();
  } catch (err) {
    // A gateway can answer 200 with HTML or a truncated body; treat it as a normal failure.
    return { ok: false, error: `无法解析大模型返回的内容：${err.message}` };
  }
  const content = data?.choices?.[0]?.message?.content;
  const parsed = typeof content === 'string' ? extractJsonObject(content) : null;
  if (!parsed) return { ok: false, error: '无法解析大模型返回的 JSON' };
  return { ok: true, parsed, usage: data?.usage || null };
}

export async function lookupWithLlm(input, settings) {
  if (!settings.apiKey) {
    return { ok: false, provider: 'llm', error: '未配置大模型 API Key' };
  }
  const result = await requestJsonCompletion(settings, {
    system: SYSTEM_PROMPT,
    user: buildUserPrompt(input),
    temperature: settings.temperature ?? 0.2
  });
  if (!result.ok) return { ok: false, provider: 'llm', error: result.error };
  return {
    ok: true,
    payload: normalize(result.parsed, { model: settings.model }),
    usage: result.usage || null
  };
}

const DAILY_SYSTEM_PROMPT = `你是一位帮助中国嵌入式软件工程师每天学习技术英语的助手，负责生成「每日英语学习」内容。
你熟悉芯片 Datasheet、Reference Manual、Errata、应用笔记、通信协议、SDK 文档和工程邮件里的英文表达。

每天生成一句技术英语句子和 5 个技术英语单词。要求：
1. 用简体中文解释和翻译，简明准确，不要空话。
2. 句子来自真实的嵌入式/电子/软件工程语境（如 Datasheet、手册、Errata、GitHub Issue、工程邮件），12 到 25 个英文单词；不编造具体芯片型号和具体测试数值。
3. words 必须恰好 5 个，不重复；优先选嵌入式技术文档里的高频词，至少包含 1 个动词；不要与 avoidWords 里的词重复。
4. 每个词给 IPA 音标、词性、中文释义、技术语境说明和一句技术英语例句（带中文翻译）。
5. 只输出一个 JSON 对象，不要输出 Markdown 代码块，不要任何解释性前后缀文字。

JSON 字段定义（严格遵守，缺失内容用空字符串或空数组，不要省略字段）：
{
  "sentence": {
    "en": "英文句子",
    "zh": "中文翻译",
    "note": "阅读或语法看点，一到两句",
    "keyPhrases": [{ "en": "关键短语", "zh": "中文" }]
  },
  "words": [
    {
      "word": "单词",
      "phonetic": "/IPA/",
      "pos": "v.",
      "meaning": "中文释义（可附技术语境义）",
      "domainNote": "在嵌入式/技术语境下怎么理解，一到两句",
      "example": "技术英语例句",
      "exampleZh": "中文翻译"
    }
  ]
}`;

function buildDailyPrompt({ date, avoidWords }) {
  const lines = [`今天是 ${date}，请生成今天的每日一句和每日 5 词。`];
  if (avoidWords.length) {
    lines.push(`最近已经用过的词（请避开）：${avoidWords.join(', ')}`);
  }
  return lines.join('\n');
}

export async function generateDailyWithLlm(settings, { date, avoidWords = [] }) {
  if (!settings.apiKey) {
    return { ok: false, provider: 'llm', error: '未配置大模型 API Key' };
  }
  const result = await requestJsonCompletion(settings, {
    system: DAILY_SYSTEM_PROMPT,
    user: buildDailyPrompt({ date, avoidWords }),
    temperature: 0.7,
    timeoutMs: Math.min(Number(settings.timeoutMs) || 60000, 30000)
  });
  if (!result.ok) return { ok: false, provider: 'llm', error: result.error };
  return { ok: true, raw: result.parsed, model: settings.model, usage: result.usage || null };
}
