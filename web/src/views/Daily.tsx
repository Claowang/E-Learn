import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { CopyButton, IconRefresh, PronounceButton, Spinner } from '../components';
import type { AppConfig, DailyContent } from '../types';

export function Daily({
  config,
  notify,
  onQueueChanged
}: {
  config: AppConfig | null;
  notify: (text: string, kind?: 'ok' | 'error' | 'info') => void;
  onQueueChanged: () => void;
}) {
  const [data, setData] = useState<DailyContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState<number | null>(null);
  const accent = config?.tts.accent || 'us';

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      setData(await api.getDaily());
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载每日内容失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function openSettings() {
    if (window.desktop) void window.desktop.openWorkbench('#/settings');
    else window.location.hash = '#/settings';
  }

  async function retryLlm() {
    setRetrying(true);
    try {
      const next = await api.getDaily(true);
      setData(next);
      notify(
        next.source === 'llm' ? '已用 AI 重新生成今天的内容' : '大模型仍不可用，继续使用内置内容',
        next.source === 'llm' ? 'ok' : 'info'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : '重试失败', 'error');
    } finally {
      setRetrying(false);
    }
  }

  async function addWord(index: number) {
    if (!data || adding !== null || retrying) return;
    const shown = data.words.find((word) => word.index === index);
    if (!shown) return;
    setAdding(index);
    try {
      const result = await api.addDailyWord(data.date, index, shown.word);
      setData((prev) =>
        prev
          ? {
              ...prev,
              words: prev.words.map((word) =>
                word.index === index
                  ? { ...word, added: true, inWordbook: true, wordId: result.item.id }
                  : word
              )
            }
          : prev
      );
      notify(
        result.already
          ? result.filledDefinition
            ? '已补充释义'
            : '这个词已经在词库里了'
          : '已加入词库，进入复习队列',
        result.already && !result.filledDefinition ? 'info' : 'ok'
      );
      onQueueChanged();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        notify(err.message, 'error');
        void load();
      } else {
        notify(err instanceof Error ? err.message : '加入词库失败', 'error');
      }
    } finally {
      setAdding(null);
    }
  }

  return (
    <div className="container">
      <div className="row between wrap">
        <div>
          <h1>每日学习</h1>
          <div className="tiny faint">
            {data ? `${data.date} · 每日一句 + 5 个技术英语词` : '每日一句 + 5 个技术英语词'}
          </div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          {data && (
            <span className={`chip ${data.source === 'llm' ? 'accent' : 'warn'}`}>
              {data.source === 'llm' ? 'AI 生成' : '内置内容'}
            </span>
          )}
          <button
            className="iconbtn"
            title="刷新每日内容"
            aria-label="刷新每日内容"
            disabled={loading || retrying}
            onClick={() => void load()}
          >
            <IconRefresh />
          </button>
        </div>
      </div>

      {loading && (
        <div className="banner" aria-live="polite">
          <Spinner /> 正在生成今天的每日内容…
        </div>
      )}

      {data && data.source === 'builtin' && (
        <div className="banner daily-fallback">
          <span className="grow">今天使用内置内容{data.reason ? `：${data.reason}` : ''}</span>
          <button className="btn sm" disabled={retrying} onClick={() => void retryLlm()}>
            {retrying ? <Spinner /> : null}
            重试 AI 生成
          </button>
          <button className="btn ghost sm" onClick={openSettings}>
            去设置
          </button>
        </div>
      )}

      {error && !loading && (
        <div className="card stack" role="alert">
          <h3 className="err">加载失败</h3>
          <div className="small muted">{error}</div>
          <div>
            <button className="btn sm" onClick={() => void load()}>
              重试
            </button>
          </div>
        </div>
      )}

      {data && (
        <>
          <section className="card stack" aria-label="每日一句">
            <div className="row between wrap">
              <h2>每日一句</h2>
              <div className="row" style={{ gap: 6 }}>
                <PronounceButton text={data.sentence.en} accent={accent} />
                <CopyButton
                  text={data.sentence.en}
                  onCopied={(ok) => notify(ok ? '已复制' : '复制失败', ok ? 'ok' : 'error')}
                />
              </div>
            </div>
            <div className="daily-sentence">{data.sentence.en}</div>
            {data.sentence.zh && <div className="daily-sentence-zh">{data.sentence.zh}</div>}
            {data.sentence.keyPhrases.length > 0 && (
              <div className="row wrap" style={{ gap: 6 }}>
                {data.sentence.keyPhrases.map((phrase, index) => (
                  <span className="chip" key={`${phrase.en}-${index}`}>
                    <span className="mono">{phrase.en}</span>
                    {phrase.zh && <span className="faint">{phrase.zh}</span>}
                  </span>
                ))}
              </div>
            )}
            {data.sentence.note && (
              <div className="notebox">
                <strong className="kw">看点　</strong>
                {data.sentence.note}
              </div>
            )}
          </section>

          <section className="stack" aria-label="每日5词">
            <div className="row between wrap">
              <h2>每日5词</h2>
              <span className="tiny faint">加入词库后进入现有复习队列</span>
            </div>
            {data.words.map((word) => (
              <article className="card stack daily-wordcard" key={word.index}>
                <div className="row between wrap" style={{ gap: 8 }}>
                  <div className="row wrap" style={{ gap: 8 }}>
                    <span className="daily-word">{word.word}</span>
                    {word.pos && <span className="chip">{word.pos}</span>}
                    {word.phonetic && <span className="tiny faint mono">{word.phonetic}</span>}
                    <PronounceButton text={word.word} accent={accent} />
                  </div>
                  {word.added ? (
                    <button className="btn ghost sm" disabled>
                      已在词库
                    </button>
                  ) : (
                    <button
                      className={`btn sm ${word.inWordbook ? '' : 'primary'}`}
                      disabled={adding !== null || retrying}
                      onClick={() => void addWord(word.index)}
                    >
                      {adding === word.index ? <Spinner /> : null}
                      {word.inWordbook ? '补充释义' : '加入词库'}
                    </button>
                  )}
                </div>
                {word.meaning && <div className="translation">{word.meaning}</div>}
                {word.domainNote && (
                  <div className="notebox">
                    <strong className="kw">技术语境　</strong>
                    {word.domainNote}
                  </div>
                )}
                {word.example && (
                  <div className="ex">
                    <div className="row" style={{ alignItems: 'flex-start', gap: 8 }}>
                      <div className="grow">
                        <div className="en">{word.example}</div>
                        {word.exampleZh && <div className="zh">{word.exampleZh}</div>}
                      </div>
                      <PronounceButton text={word.example} accent={accent} />
                    </div>
                  </div>
                )}
              </article>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
