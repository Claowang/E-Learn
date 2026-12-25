import { all, get, nextRev, run } from './db.js';
import { nowIso } from './util.js';
import { GRAMMAR_CATEGORIES } from './grammar-content.js';

const LESSONS = new Map();
for (const category of GRAMMAR_CATEGORIES) {
  for (const lesson of category.lessons) {
    LESSONS.set(lesson.id, lesson);
  }
}

function progressMap() {
  const rows = all('SELECT lesson_id, learned, updated_at FROM grammar_progress');
  return new Map(rows.map((row) => [row.lesson_id, row]));
}

function learnedFlag(row) {
  return Boolean(row && row.learned);
}

export function listGrammar() {
  const progress = progressMap();
  const categories = GRAMMAR_CATEGORIES.map((category) => ({
    name: category.name,
    lessons: category.lessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      summary: lesson.summary,
      learned: learnedFlag(progress.get(lesson.id))
    }))
  }));
  const learned = categories.reduce(
    (total, category) => total + category.lessons.filter((lesson) => lesson.learned).length,
    0
  );
  return { categories, stats: { total: LESSONS.size, learned } };
}

export function getGrammarLesson(id) {
  const lesson = LESSONS.get(id);
  if (!lesson) return null;
  const row = get('SELECT learned, updated_at FROM grammar_progress WHERE lesson_id = ?', [id]);
  return { item: lesson, learned: learnedFlag(row), updatedAt: row ? row.updated_at : null };
}

export function setGrammarLearned(id, learned) {
  if (!LESSONS.has(id)) return null;
  const now = nowIso();
  const rev = nextRev();
  run(
    `INSERT INTO grammar_progress(lesson_id, learned, updated_at, rev) VALUES (?, ?, ?, ?)
     ON CONFLICT(lesson_id) DO UPDATE SET learned = excluded.learned,
       updated_at = excluded.updated_at, rev = excluded.rev`,
    [id, learned ? 1 : 0, now, rev]
  );
  return { ok: true, lessonId: id, learned: Boolean(learned), updatedAt: now };
}
