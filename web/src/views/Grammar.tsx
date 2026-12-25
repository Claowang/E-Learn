import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { IconChevron, PronounceButton, Spinner } from '../components';
import type { GrammarLesson, GrammarList } from '../types';

interface LessonDetail {
  item: GrammarLesson;
  learned: boolean;
  updatedAt: string | null;
}

export function Grammar({
  notify,
  accent = 'us'
}: {
  notify: (text: string, kind?: 'ok' | 'error' | 'info') => void;
  accent?: string;
}) {
  const [list, setList] = useState<GrammarList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState<LessonDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadList = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      setList(await api.listGrammar());
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载语法课程失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  async function openLesson(id: string) {
    setSelectedId(id);
    setDetail(null);
    setDetailLoading(true);
    try {
      setDetail(await api.getGrammarLesson(id));
    } catch (err) {
      notify(err instanceof Error ? err.message : '加载课程失败', 'error');
      setSelectedId('');
    } finally {
      setDetailLoading(false);
    }
  }

  function closeLesson() {
    setSelectedId('');
    setDetail(null);
  }

  async function toggleLearned() {
    if (!detail || saving) return;
    const next = !detail.learned;
    setSaving(true);
    try {
      await api.setGrammarLearned(detail.item.id, next);
      setDetail((prev) => (prev ? { ...prev, learned: next } : prev));
      setList((prev) =>
        prev
          ? {
              ...prev,
              categories: prev.categories.map((category) => ({
                ...category,
                lessons: category.lessons.map((lesson) =>
                  lesson.id === detail.item.id ? { ...lesson, learned: next } : lesson
                )
              })),
              stats: {
                ...prev.stats,
                learned: prev.categories
                  .flatMap((category) => category.lessons)
                  .filter((lesson) => (lesson.id === detail.item.id ? next : lesson.learned)).length
              }
            }
          : prev
      );
      notify(next ? '已标记为已学' : '已标记为未学', next ? 'ok' : 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : '保存进度失败', 'error');
    } finally {
      setSaving(false);
    }
  }

  if (selectedId) {
    return (
      <div className="container">
        <div>
          <button className="btn ghost sm" onClick={closeLesson}>
            ← 返回课程列表
          </button>
        </div>
        {detailLoading && (
          <div className="banner" aria-live="polite">
            <Spinner /> 正在加载课程…
          </div>
        )}
        {detail && (
          <>
            <div className="card stack">
              <div className="row between wrap">
                <span className="chip accent">{detail.item.category}</span>
                {detail.learned && <span className="chip ok">已学</span>}
              </div>
              <h1>{detail.item.title}</h1>
              <p className="muted">{detail.item.intro}</p>
            </div>

            <div className="card stack">
              <h2>讲解</h2>
              {detail.item.points.map((point, index) => (
                <div className="grammar-point" key={`${point.title}-${index}`}>
                  <h3>{point.title}</h3>
                  <p className="small muted" style={{ marginTop: 4 }}>
                    {point.body}
                  </p>
                </div>
              ))}
            </div>

            <div className="card stack">
              <h2>技术英语例句</h2>
              {detail.item.examples.map((example, index) => (
                <div className="ex" key={index}>
                  <div className="row" style={{ alignItems: 'flex-start', gap: 8 }}>
                    <div className="grow">
                      <div className="en">{example.en}</div>
                      <div className="zh">{example.zh}</div>
                      {example.note && (
                        <div className="tiny faint" style={{ marginTop: 4 }}>
                          {example.note}
                        </div>
                      )}
                    </div>
                    <PronounceButton text={example.en} accent={accent} />
                  </div>
                </div>
              ))}
            </div>

            <div className="card stack">
              <h2>常见错误</h2>
              {detail.item.mistakes.map((mistake, index) => (
                <div className="grammar-mistake" key={index}>
                  <div className="wrong">✗ {mistake.wrong}</div>
                  <div className="right">✓ {mistake.right}</div>
                  <div className="tiny faint" style={{ marginTop: 4 }}>
                    {mistake.why}
                  </div>
                </div>
              ))}
            </div>

            {detail.item.tip && (
              <div className="notebox purple">
                <strong style={{ color: 'var(--purple)' }}>记忆提示　</strong>
                {detail.item.tip}
              </div>
            )}

            <button
              className={`btn block ${detail.learned ? 'ghost' : 'primary'}`}
              disabled={saving}
              onClick={() => void toggleLearned()}
            >
              {saving ? <Spinner /> : null}
              {detail.learned ? '标记为未学' : '标记为已学'}
            </button>
          </>
        )}
      </div>
    );
  }

  const total = list?.stats.total || 0;
  const learned = list?.stats.learned || 0;

  return (
    <div className="container">
      <div className="row between wrap">
        <h1>语法学习</h1>
        {list && (
          <span className="chip accent">
            已学 {learned} / {total}
          </span>
        )}
      </div>

      {list && (
        <div className="progress" aria-label="语法学习进度">
          <div style={{ width: total ? `${(learned / total) * 100}%` : '0%' }} />
        </div>
      )}

      {loading && !list && (
        <div className="banner" aria-live="polite">
          <Spinner /> 正在加载语法课程…
        </div>
      )}

      {error && !loading && (
        <div className="card stack" role="alert">
          <h3 className="err">加载失败</h3>
          <div className="small muted">{error}</div>
          <div>
            <button className="btn sm" onClick={() => void loadList()}>
              重试
            </button>
          </div>
        </div>
      )}

      {list?.categories.map((category) => (
        <section className="stack" key={category.name}>
          <div className="section-title" style={{ marginBottom: 0 }}>
            {category.name}
          </div>
          {category.lessons.map((lesson) => (
            <button key={lesson.id} className="grammar-row" onClick={() => void openLesson(lesson.id)}>
              <div className="grow">
                <div className="t">{lesson.title}</div>
                <div className="d">{lesson.summary}</div>
              </div>
              {lesson.learned ? <span className="chip ok">已学</span> : <IconChevron />}
            </button>
          ))}
        </section>
      ))}
    </div>
  );
}
