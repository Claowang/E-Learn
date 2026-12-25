# 技术英语生词本 · 每日一句 / 每日5词 / 语法栏目设计

- 日期：2026-12-25
- 状态：**已批准并实现**（2026-12-25 用户批准；实现计划见 `docs/superpowers/plans/2026-12-25-daily-grammar.md`）
- 已确认的形态（用户选择）：
  - 每日一句 / 每日5词：**大模型生成 + 内置兜底**
  - 语法栏目：**内置课程 + 标记已学**
- 说明：本文把实现所需的决定都写死，没写到的细节由实现者按现有项目习惯处理。
- 已做过一次独立的 builder check；其中的两个问题已由本文件定案：「已在词库但缺释义」单独提供「补充释义」状态（见 4.4 / 4.6）；每日内容只做英文发音（复用现有英音 / 美音按钮），不做中文 TTS。

## 1. 为什么做

现有工具是「遇到生词才查」的被动闭环：收录 → 释义 → 间隔重复复习。用户希望增加两块**每天主动输入的固定内容**：

1. 每天打开就能看到的「每日一句」和「每日5词」，给技术英语持续输入，并让每日5词能顺手进入现有复习系统。
2. 一个按主题组织的「语法」栏目，用来系统补齐读 Datasheet / 手册 / Issue 时反复卡住的语法。

都要复用现有的大模型、发音、词库/SRS、SQLite 和界面样式，不另起一套学习逻辑。

## 2. 目标、非目标、反目标

### 2.1 目标

- **G1** 「每日」页每天展示 1 句 + 5 词，按服务端本地日期（与复习日志的 `todayKey()` 一致）确定；当天多次打开、多设备看到同一份；次日自动换。
- **G2** 每日内容优先由已配置的大模型生成并缓存；无 Key / 请求失败时回退到内置内容库，页面标注来源与原因，且可手动重试 AI 生成。
- **G3** 每个每日词都能一键加入词库并进入现有复习队列；已在词库的词显示为已加入，不重复创建；加入后的释义直接来自当天内容，不额外调用一次大模型。
- **G4** 新增「语法」一级栏目：内置 18 课（6 类 × 3 课），列表 → 详情，可标记已学 / 取消已学，进度保存在服务端，多设备一致。
- **G5** 不回归：原有五个页面、SRS、词库结构、桌面浮窗、通知与快捷键行为不变；新增服务端测试覆盖每日生成与兜底、加入词库、语法进度。

### 2.2 非目标（本轮不做）

- 每日推送 / 系统通知、连续打卡 / 积分 / 学习目标。
- 每日内容的「换一批」或历史归档浏览（数据库保留历史行用于去重，不提供历史 UI）。
- 把每日句子加入词库（句子只展示、复制、发音）。
- 中文发音 / 中文 TTS（现有发音链路只有英文；页面上的发音只针对英文句子、短语和例句）。
- 语法练习题、测验、错题本、AI 生成语法课程。
- 每日内容 / 语法内容离线缓存到客户端（离线时提示重试；多设备共享的是同一个服务端）。
- 改变 SRS 算法、新词额度、复习队列统计规则（每日加的词照常占新词额度）。
- 改变工作台默认落地页（仍为「收录」）与桌面插件默认路由（仍为 `#/capture`）。

### 2.3 反目标

- 每日页做成第二套查词 / 保存逻辑，或让加词绕开 SRS。
- 内置兜底每天固定不变，或失败时让用户干等、反复触发大模型。
- 语法栏目依赖大模型才能看（没 Key 就不可用）。
- 为了新功能重构已有五个页面或改变已有接口语义。

## 3. 方案取舍

| 决策 | 候选 | 结论 / 理由 |
| --- | --- | --- |
| 每日内容来源 | A. 大模型生成 + 内置兜底（选）<br>B. 纯内置库<br>C. 纯大模型 | 选 A：有 Key 时内容贴合嵌入式语境、每天新鲜；无 Key / 失败时仍可用。B 内容有限、重复快；C 无 Key 时功能不可用。 |
| 每日5词与词库 | A. 一键加入词库（选）<br>B. 自动全部加入<br>C. 只展示 | 选 A：不污染用户的词库和每日新词额度，由用户决定哪个词值得背。 |
| 语法栏目形态 | A. 内置课程 + 标记已学（选）<br>B. 内置课程 + 小测<br>C. 大模型按主题生成 | 选 A：内容稳定、离线可看、不花 token；B 范围更大，留给以后。 |

## 4. 设计定案

### 4.1 日期与缓存口径

- 使用服务端本地日期 `todayKey()`（`YYYY-MM-DD`），与现有复习日志一致。
- 新表：

```sql
CREATE TABLE IF NOT EXISTS daily_content (
  day TEXT PRIMARY KEY,
  payload TEXT NOT NULL,      -- { sentence, words }
  source TEXT NOT NULL,       -- 'llm' | 'builtin'
  model TEXT,
  reason TEXT,                -- 兜底原因（未配置 Key / 生成失败原因）
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS grammar_progress (
  lesson_id TEXT PRIMARY KEY,
  learned INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  rev INTEGER NOT NULL DEFAULT 0
);
```

- 当天第一次请求时生成并落库（LLM 成功或内置兜底都落库），之后直接读缓存，保证当天稳定；跨天后自然换新。
- 同一进程内并发请求同一天时复用同一个进行中的 Promise，避免重复调用大模型。
- 生成大模型内容时，把最近 7 天已缓存词条里的单词作为 `avoidWords` 传给提示词（最多 35 个），减少重复；内置兜底按日期确定性轮换。

### 4.2 大模型生成

- 在 `server/src/providers/llm.js` 新增 `generateDailyWithLlm(settings, { date, avoidWords })`，复用与 `lookupWithLlm` 相同的 JSON 请求 / 解析路径（抽取一个内部 helper，保留 `lookupWithLlm` 现有行为）。
- 提示词要求只输出一个 JSON：

```json
{
  "sentence": {
    "en": "一句 12–25 词的技术英语句子",
    "zh": "中文翻译",
    "note": "阅读/语法看点（可空）",
    "keyPhrases": [{ "en": "关键短语", "zh": "中文" }]
  },
  "words": [
    {
      "word": "单词",
      "phonetic": "/IPA/",
      "pos": "v.",
      "meaning": "中文释义（可含技术语境义）",
      "domainNote": "嵌入式/技术语境下怎么理解，1–2 句",
      "example": "技术英语例句",
      "exampleZh": "中文翻译"
    }
  ]
}
```

- 内容约束：句子来自 Datasheet / 手册 / Errata / Issue / 工程邮件这类技术语境，不编造具体芯片型号与数值；`words` **恰好 5 个**常见的嵌入式 / 技术英语词（至少包含 1 个动词），不与 `avoidWords` 重复；音标用 IPA。
- 归一化与校验：`sentence.en` 为空 → 整体按失败处理；`words` 去重后不足 5 个时，用内置词池按日期顺序补齐到 5 个；字段缺失补空字符串；`words` 首项缺失视为失败。
- 超时：每日生成使用 `min(providers.llm.timeoutMs, 30000)`，最多等 30 秒；失败返回原因（截断到 200 字以内），不抛出 500。
- 失败结果也写入 `daily_content`（`source='builtin'`，`reason` 记录原因），避免每次打开都等一次失败；用户可通过「重试 AI 生成」手动再试。

### 4.3 内置兜底内容库

- 新建 `server/src/daily-fallback.js`，导出句子与词条数组及按日期选择函数。
- 内容量：**≥20 句**（en / zh / note / keyPhrases）和 **≥50 个词**（字段同大模型输出），按日期索引确定性轮换：句子按天取模；词按 `(dayIndex * 5) % WORDS.length` 起连续取 5 个，保证同一天固定、不同天变化。日期索引用 `Date.UTC(y, m-1, d) / 86400000` 计算，与服务器时区无关。
- 兜底内容同样要符合嵌入式技术语境、释义准确。

### 4.4 每日接口

- `GET /api/daily`：取当天缓存；没有则生成。返回：

```json
{
  "date": "2026-12-25",
  "source": "llm | builtin",
  "reason": "",
  "model": "deepseek-chat",
  "sentence": { "en": "", "zh": "", "note": "", "keyPhrases": [] },
  "words": [
    { "index": 0, "word": "", "phonetic": "", "pos": "", "meaning": "",
      "domainNote": "", "example": "", "exampleZh": "",
      "added": false, "inWordbook": false, "wordId": null }
  ]
}
```

  - `inWordbook` / `wordId`：按 `lookupKey(word)` 实时查 `words` 表（`deleted = 0`）。
  - `added`：`inWordbook` 为真**且**该词条至少有一份释义（`definitions` 有记录）时为真。收录流程「先保存、后查释义」可能留下已在词库但没有释义的词条，这种状态不算完成加入。
- `GET /api/daily?retry=1`：仅当当天已缓存的是 `builtin` 时，重新尝试一次大模型；成功则覆盖为 `llm`，失败保持 `builtin`（更新 `reason`）；已是 `llm` 时直接返回缓存，不重新生成。
- `POST /api/daily/add`，body `{ date, index, word }`：`date` 必须等于服务端今天，否则 409（提示刷新）；`index` 必须是 number 类型的 0–4 整数、`word` 必须是非空字符串，否则 400；服务端当天内容该位置的词与提交的 `word` 不一致（例如同一天发生过 AI 重试覆盖）时返回 409，提示刷新。流程：
  1. 取当天内容，按 `index` 取词；
  2. 若 `lookupKey(word)` 已有有效词条且已有释义：返回 `{ ok: true, already: true, filledDefinition: false, item }`，不新建、不改已有释义；
  3. 若已有有效词条但没有释义：只补写一份每日来源的释义，返回 `{ ok: true, already: true, filledDefinition: true, item }`，不新建词条、不增加 `lookup_count`；
  4. 若没有有效词条：复用现有 `createWord`（`lookup: false`、`sourceDoc: '每日5词 · <date>'`、`sourceSentence: word.example`、`tags: ['每日5词']`）建词，再写入一份 `DefinitionCard`（`provider: 'daily'`，`model` 记录 llm 模型名或 `builtin`），字段来自当天词条：`translation=meaning`、`pos=[pos]`、`phonetics.us=phonetic`、`senses=[{pos,meaning,note:domainNote}]`、`domainNote`、`examples=[{en:example,zh:exampleZh}]`，其余数组为空；返回 `{ ok: true, already: false, filledDefinition: false, item }`（hydrated 词条）；不增加 `lookup_count`。
- `server/src/api.js` 的 `PROVIDER_PREFERENCE` 末尾追加 `'daily'`；前端 `providerLabel('daily')` 映射为「每日5词」。

### 4.5 语法栏目内容与接口

- 新建 `server/src/grammar-content.js`，内置 **18 课 / 6 类**，内容为静态常量：

| 分类 | 课程（主题） |
| --- | --- |
| 句子骨架 | 五种基本句型；名词、单复数与冠词；主谓一致 |
| 时态与语态 | 一般现在时；一般过去时 vs 现在完成时；被动语态 |
| 情态与虚拟 | must / shall / should / may；if / when / unless / provided that；It is required that… 与虚拟语气 |
| 从句 | 定语从句；状语从句；名词性从句 |
| 非谓语与修饰 | 不定式；动名词；分词（-ing 与 -ed） |
| 技术文档高频结构 | 祈使句与说明书用语；比较与数量；固定表达与介词搭配 |

- 每课字段：`id`（稳定 slug）、`category`、`title`、`summary`、`intro`、`points: [{title, body}]`、`examples: [{en, zh, note}]`、`mistakes: [{wrong, right, why}]`、`tip`。每课至少 3 条讲解要点、3 条技术英语例句、1 条常见错误。
- 接口：
  - `GET /api/grammar` → `{ categories: [{ name, lessons: [{ id, title, summary, learned }] }], stats: { total, learned } }`
  - `GET /api/grammar/:id` → `{ item: { ...完整课程 }, learned }`；未知 id → 404
  - `PUT /api/grammar/:id/progress`，body `{ learned: boolean }` → 校验 id 存在与字段为布尔值，否则 404 / 400；upsert 后返回 `{ ok: true, lessonId, learned, updatedAt }`
- 进度只记「已学」布尔值，不要求按顺序学、不校验阅读行为。

### 4.6 前端

- `web/src/plugins/learning/index.tsx` 的 tabs 改为：**收录、每日、复习、词库、语法、统计、设置**（默认落地页仍为「收录」）。图标复用 `IconBook` 给语法，新增 `IconCalendar` 给每日。移动端底部导航从 5 项变 7 项，必要时微调 `.bottomnav` 间距 / 字号，保持可用。
- 新建 `web/src/views/Daily.tsx`：
  - 加载中显示「正在生成今天的每日内容…」（大模型可能要几秒）；失败显示错误与「重试」。
  - 顶部：日期、来源 chip（「AI 生成」/「内置内容」）、刷新按钮；来源为 `builtin` 时显示提示条（未配置 Key / 生成失败原因）、「去设置」入口和「重试 AI 生成」按钮（`retry=1`；已是 `llm` 不重新生成）。
  - 每日一句卡片：英文（大字號）、英文发音（复用现有英音 / 美音 `PronounceButton`，不做中文发音）、复制（复用 `CopyButton`）、中文翻译、关键短语 chips、note。
  - 每日5词：5 张卡片，每张含单词、音标、词性、释义、技术语境说明、例句（英文 + 中文 + 英文发音）；按钮三态：`added` → 「已在词库」禁用；`inWordbook && !added`（在词库但缺释义）→「补充释义」；否则 →「加入词库」。成功后更新本地状态、提示「已加入词库，进入复习队列」（补充释义时提示「已补充释义」）并调用 `onQueueChanged()` 刷新复习角标。
  - 409（跨天或当天内容被 AI 重试覆盖）时提示并重新加载当天内容；「重试 AI 生成」进行期间禁用「加入词库 / 补充释义」按钮。
- 新建 `web/src/views/Grammar.tsx`：
  - 列表视图：标题、已学进度（`x / 18` + 复用 `.progress`）、按分类分组的课程卡片（标题、摘要、已学 chip）；点击进入详情。
  - 详情视图：返回按钮、分类、标题、intro、讲解要点、例句（带发音）、常见错误（wrong / right / why 对比）、tip、底部「标记为已学 / 标记为未学」按钮；保存后同步更新列表状态。
  - 详情不写入 URL（刷新回到列表），本轮不做深链。
- `web/src/api.ts` 新增：`getDaily(retry?)`、`addDailyWord(date, index)`、`listGrammar()`、`getGrammar(id)`、`setGrammarLearned(id, learned)`。
- `web/src/types.ts` 新增 `DailySentence`、`DailyWord`、`DailyContent`、`GrammarLessonSummary`、`GrammarCategory`、`GrammarLesson` 类型。
- `web/src/styles.css` 新增每日 / 语法样式，复用现有 CSS 变量与 `.card`、`.btn`、`.chip`、`.notebox`、`.ex`、`.progress`、`.listline` 等；不改现有页面样式语义。
- `README.md` 功能与目录结构补充每日页、语法页、新接口说明。

### 4.7 与现有功能的边界

- 每日加词只走现有 `createWord` + `ensureReviewState` + 复习队列，不新增第二套 SRS。
- 每日生成不增加 `lookup_count`；加入词库也不增加。
- 语法进度不改动 `sync_rev` 的现有语义之外的数据（可照常调用 `nextRev()` 记录修订，但不需要加入 sync 接口）。
- 桌面端无需新窗口 / 快捷键 / 通知；工作台加载同一前端，两个新 tab 自动出现，现有桌面 E2E 依赖的五个标签保持存在。

### 4.8 测试与验证

- 扩展 `server/src/tools/mock-llm.js`：识别每日内容提示词，返回固定的每日 JSON（5 词）。
- 新增 `server/test/daily-grammar.test.js`，并把 `package.json` 的 `test:server` 改为同时跑现有契约测试与新测试：
  1. 无 Key：`GET /api/daily` 返回 `builtin`、1 句 5 词、当天两次一致；`POST /api/daily/add` 建词成功且 `added` 变 `true`，重复加入 `already: true` 且词条不重复；词条有 `daily` 释义与 `每日5词` 标签。
  1b. 词库已有同名词条但无释义：`GET /api/daily` 该词 `inWordbook: true`、`added: false`；`POST /api/daily/add` 只补释义（`already: true`、`filledDefinition: true`）、不新建词条。
  2. 配置 mock 大模型：`GET /api/daily` 返回 `llm`；停掉 mock 后再取仍返回同一份缓存（证明缓存）。
  3. 大模型失败（不可达地址 + 短超时）：返回 `builtin` 与 `reason`，不返回 500。
  4. 语法：列表 18 课 / 6 类；详情含要点 / 例句 / 错误；标记已学后列表反映、取消后恢复；未知 id 404、非法 body 400。
- 验证命令：`npm run test:server`、`npm --prefix web run build`、`npm run check:contrast`；条件允许时跑 `npm run test:desktop` 回归（E2E 依赖 Electron / 显示环境）。
- 手工验证：启动服务，打开「每日」「语法」两页，检查加入词库后词库页与复习队列可见、语法标记刷新后仍在。

## 5. 验收清单

- [ ] 「每日」页展示当天 1 句 + 5 词，来源与日期正确；当天重复请求内容一致。
- [ ] 已配置大模型时显示「AI 生成」；未配置 / 失败时显示「内置内容」及原因，可重试。
- [ ] 5 个词可逐个加入词库，词库中可见、带释义与「每日5词」标签、进入复习队列；重复加入不产生重复词条。
- [ ] 「语法」页 6 类 18 课，可看详情，可标记 / 取消已学，刷新与重开后进度仍在。
- [ ] 原有五个页面与桌面浮窗不回归；测试与构建通过。

## 6. 留给实现者的决定

- 内置句 / 词的具体文案与课程正文按上述字段和数量编写，必须准确、贴合嵌入式技术英语。
- 新样式、加载态、移动端 7 项导航的细节按现有深色主题和代码习惯处理。
- 是否额外补桌面 E2E 由实现时按环境决定；服务端测试与前端构建必须通过。
