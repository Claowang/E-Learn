import { useEffect, useRef, useState } from 'react';
import { CompactDefinitionView, Spinner, SpellingBanner } from '../../components';
import { useWordCapture } from '../../hooks/useWordCapture';
import { SurfaceShell } from '../../surfaces/SurfaceShell';
import type { AppConfig } from '../../types';
import { formatDate } from '../../util';

export function CaptureSurface({
  config,
  notify,
  onDataChanged
}: {
  config: AppConfig | null;
  notify: (text: string, kind?: 'ok' | 'error' | 'info') => void;
  onDataChanged: () => void;
}) {
  const {
    text,
    setText,
    sourceDoc,
    setSourceDoc,
    sourceSentence,
    setSourceSentence,
    tagText,
    setTagText,
    busy,
    phase,
    error,
    saved,
    result,
    spellHint,
    fixing,
    capture,
    queryOnly,
    retryLookup,
    saveFromQuery,
    applySpellingFix,
    keepOriginalSpelling,
    reset
  } = useWordCapture({
    notify,
    onSaved: onDataChanged,
    defaultProvider: config?.lookup.defaultProvider
  });
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [prefilled, setPrefilled] = useState(false);
  const stateRef = useRef({ text, busy, setText, inputRef });

  stateRef.current = { text, busy, setText, inputRef };

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const subscribe = window.desktop?.onSurfaceShown;
    if (!subscribe) return;
    return subscribe((event) => {
      if (event.surface !== 'capture') return;
      const current = stateRef.current;
      const clip = (event.clipboard || '').trim().slice(0, 500);
      if (!current.busy && !current.text.trim() && clip) {
        current.setText(clip);
        setPrefilled(true);
      }
      window.requestAnimationFrame(() => current.inputRef.current?.focus());
    });
  }, []);

  useEffect(() => {
    if (!text && !busy) setPrefilled(false);
  }, [text, busy]);

  const shownCard = saved ? saved.definition : result?.card || null;
  const busyLabel =
    phase === 'saving' ? '正在保存…' : phase === 'looking' ? '已收录 · 正在查释义…' : '正在查释义…';

  async function handleSpellFix() {
    await applySpellingFix();
  }

  async function handleKeepOriginal() {
    await keepOriginalSpelling();
  }

  function openSettings() {
    if (window.desktop) void window.desktop.openWorkbench('#/settings');
    else window.location.hash = '#/settings';
  }

  return (
    <SurfaceShell
      title="快速收录"
      footer={
        <div className="surface-hint">
          Enter 收录 · Ctrl+Enter 查词 · Esc 收起
        </div>
      }
    >
      <div className="surface-capture stack">
        <div className="stack tight">
          <textarea
            id="capture-input"
            ref={inputRef}
            className="textarea surface-input"
            rows={2}
            value={text}
            aria-label="要收录的内容"
            placeholder="输入单词、短语或整句"
            onChange={(event) => {
              setText(event.target.value);
              setPrefilled(false);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key !== 'Enter') return;
              if (event.ctrlKey || event.metaKey) {
                event.preventDefault();
                void queryOnly();
              } else if (!event.shiftKey) {
                event.preventDefault();
                void capture();
              }
            }}
          />
          {prefilled && <div className="surface-hint">已从剪贴板预填，可修改或清空</div>}
          <div className="row wrap" style={{ gap: 8 }}>
            <button className="btn primary" disabled={busy} onClick={() => void capture()}>
              {busy ? <Spinner /> : null}
              收录
            </button>
            <button className="btn ghost" disabled={busy} onClick={() => void queryOnly()}>
              查词
            </button>
          </div>
        </div>

        <details className="surface-context">
          <summary>来源 / 原句 / 标签</summary>
          <div className="stack tight" style={{ marginTop: 8 }}>
            <div>
              <label className="label" htmlFor="capture-doc">
                来源文档
              </label>
              <input
                id="capture-doc"
                className="input"
                value={sourceDoc}
                placeholder="LM75 datasheet / Zephyr issue #123"
                onChange={(event) => setSourceDoc(event.target.value)}
              />
              {sourceDoc && <div className="tiny faint">来源文档沿用上次内容</div>}
            </div>
            <div>
              <label className="label" htmlFor="capture-sentence">
                我遇到它的原句
              </label>
              <textarea
                id="capture-sentence"
                className="textarea"
                rows={2}
                value={sourceSentence}
                placeholder="The output is asserted low when the temperature exceeds T_OS."
                onChange={(event) => setSourceSentence(event.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="capture-tags">
                标签
              </label>
              <input
                id="capture-tags"
                className="input"
                value={tagText}
                placeholder="I2C, 电源, RTOS"
                onChange={(event) => setTagText(event.target.value)}
              />
            </div>
          </div>
        </details>

        {busy && (
          <div className="banner" aria-live="polite">
            <Spinner /> {busyLabel}
          </div>
        )}

        {phase === 'lookupFailed' && saved && (
          <div className="card stack" role="alert">
            <strong>已保存，但这次没查到释义</strong>
            <div className="small muted">{error || '释义查询失败，请稍后重试。'}</div>
            <div className="row wrap" style={{ gap: 8 }}>
              <button className="btn primary sm" disabled={busy} onClick={() => void retryLookup()}>
                重试
              </button>
              <button className="btn ghost sm" onClick={openSettings}>
                打开设置
              </button>
            </div>
          </div>
        )}

        {error && phase !== 'lookupFailed' && (
          <div className="card stack" role="alert">
            <strong>{phase === 'queryFailed' ? '没有查到释义' : '保存失败'}</strong>
            <div className="small muted">{error}</div>
            {phase === 'queryFailed' && (
              <div className="row wrap" style={{ gap: 8 }}>
                <button className="btn ghost sm" disabled={busy} onClick={() => void queryOnly()}>
                  重试
                </button>
                <button className="btn ghost sm" onClick={openSettings}>
                  打开设置
                </button>
              </div>
            )}
          </div>
        )}

        {spellHint && (
          <SpellingBanner
            suggestion={spellHint.suggestion}
            reason={spellHint.reason}
            busy={fixing}
            onReplace={() => void handleSpellFix()}
            onKeep={() => void handleKeepOriginal()}
          />
        )}

        {shownCard && (
          <div className="card stack surface-result">
            <div className="row between wrap" style={{ gap: 8 }}>
              <div>
                <div className="word small">{saved?.text || text.trim()}</div>
                {saved ? (
                  <div className="tiny faint">
                    第 {saved.lookupCount} 次遇到
                    {saved.createdAt ? ` · 收录于 ${formatDate(saved.createdAt, true)}` : ''}
                  </div>
                ) : (
                  <div className="tiny faint">查词结果，尚未保存</div>
                )}
              </div>
              {!saved && <span className="chip warn">未保存</span>}
            </div>
            {!saved && (
              <div className="row">
                <button className="btn primary sm" disabled={busy} onClick={() => void saveFromQuery()}>
                  收录并保存
                </button>
              </div>
            )}
            <CompactDefinitionView
              word={saved || { text: text.trim() }}
              card={shownCard}
              accent={config?.tts.accent || 'us'}
              onNotify={notify}
            />
            {saved && (
              <div className="row between wrap" style={{ gap: 8 }}>
                <button
                  className="btn primary sm"
                  onClick={() => void window.desktop?.openWorkbench(`#/words?word=${saved.id}`)}
                >
                  展开完整释义
                </button>
                <button
                  className="btn ghost sm"
                  onClick={() => {
                    reset();
                    setPrefilled(false);
                    inputRef.current?.focus();
                  }}
                >
                  再收一个
                </button>
              </div>
            )}
          </div>
        )}

        {saved && !shownCard && phase !== 'lookupFailed' && (
          <div className="card stack">
            <div className="word small">{saved.text}</div>
            <div className="small muted">
              {phase === 'looking' ? (
                <>
                  <Spinner /> 正在查释义…
                </>
              ) : (
                '这个词条还没有释义。'
              )}
            </div>
          </div>
        )}
      </div>
    </SurfaceShell>
  );
}
