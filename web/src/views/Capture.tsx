import { useEffect, useRef } from 'react';
import { api } from '../api';
import { DefinitionView, IconPencil, IconTrash, Spinner, SpellingBanner } from '../components';
import { useWordCapture } from '../hooks/useWordCapture';
import type { AppConfig } from '../types';
import { formatDate, providerLabel, providerOptions } from '../util';

export function Capture({
  config,
  notify,
  onSaved,
  prefill
}: {
  config: AppConfig | null;
  notify: (text: string, kind?: 'ok' | 'error' | 'info') => void;
  onSaved: () => void;
  prefill?: string;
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
    provider,
    setProvider,
    busy,
    phase,
    error,
    saved,
    result,
    activeProvider,
    setActiveProvider,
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
    onSaved,
    defaultProvider: config?.lookup.defaultProvider
  });
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (prefill) {
      setText(prefill);
      inputRef.current?.focus();
    }
  }, [prefill, setText]);

  useEffect(() => {
    if (phase === 'done' || phase === 'lookupFailed') inputRef.current?.focus();
  }, [phase]);

  const shownCard = saved
    ? activeProvider && saved.definitions?.[activeProvider]
      ? saved.definitions[activeProvider]
      : saved.definition
    : result?.card || null;
  const alternatives =
    saved && shownCard
      ? Object.entries(saved.definitions || {}).filter(([key]) => key !== shownCard.provider)
      : [];
  const showEmpty = !saved && !result && !error && !busy;
  const busyLabel =
    phase === 'saving' ? '正在保存…' : phase === 'looking' ? '已收录 · 正在查释义…' : '正在查释义…';

  function openSettings() {
    if (window.desktop) void window.desktop.openWorkbench('#/settings');
    else window.location.hash = '#/settings';
  }

  async function removeSaved() {
    if (!saved) return;
    if (!confirm(`删除「${saved.text}」？这个词的复习进度也会一并删除。`)) return;
    try {
      await api.deleteWord(saved.id);
      reset();
      notify('已删除', 'ok');
      onSaved();
    } catch (err) {
      notify(err instanceof Error ? err.message : '删除失败', 'error');
    }
  }

  return (
    <div className="container">
      <div className="card stack">
        <div className="row between">
          <h1>收录生词</h1>
        </div>

        <div>
          <label className="label" htmlFor="word-input">
            单词 / 短语 / 整句（Ctrl + Enter 收录）
          </label>
          <textarea
            id="word-input"
            ref={inputRef}
            className="textarea"
            rows={2}
            value={text}
            placeholder="例如 register、power cycle、unless otherwise specified"
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                event.preventDefault();
                void capture();
              }
            }}
          />
        </div>

        <div className="row wrap" style={{ gap: 8 }}>
          <button className="btn primary" disabled={busy} onClick={() => void capture()}>
            {busy ? <Spinner /> : null}
            收录
          </button>
          <button className="btn ghost" disabled={busy} onClick={() => void queryOnly()}>
            查词
          </button>
          <button
            className="btn ghost"
            disabled={busy}
            onClick={async () => {
              try {
                const clip = await navigator.clipboard.readText();
                if (clip) {
                  setText(clip.trim().slice(0, 500));
                  notify('已从剪贴板粘贴');
                }
              } catch {
                notify('浏览器不允许读取剪贴板，请手动粘贴', 'error');
              }
            }}
          >
            从剪贴板
          </button>
          <select
            className="select"
            style={{ width: 'auto' }}
            value={provider}
            onChange={(event) => setProvider(event.target.value)}
            aria-label="释义来源"
          >
            {providerOptions(config).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <details>
          <summary>补充上下文（原句能让释义贴合你读到的实际含义）</summary>
          <div className="stack" style={{ marginTop: 10 }}>
            <div className="grid2">
              <div>
                <label className="label" htmlFor="doc">
                  来源文档
                </label>
                <input
                  id="doc"
                  className="input"
                  value={sourceDoc}
                  placeholder="LM75 datasheet / Zephyr issue #123"
                  onChange={(event) => setSourceDoc(event.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="tags">
                  标签
                </label>
                <input
                  id="tags"
                  className="input"
                  value={tagText}
                  placeholder="I2C, 电源, RTOS"
                  onChange={(event) => setTagText(event.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="sentence">
                我遇到它的原句
              </label>
              <textarea
                id="sentence"
                className="textarea"
                rows={2}
                value={sourceSentence}
                placeholder="The output is asserted low when the temperature exceeds T_OS."
                onChange={(event) => setSourceSentence(event.target.value)}
              />
            </div>
          </div>
        </details>
      </div>

      {busy && (
        <div className="banner" aria-live="polite">
          <Spinner /> {busyLabel}
        </div>
      )}

      {phase === 'lookupFailed' && saved && (
        <div className="card stack" role="alert">
          <h3 className="err">已保存，但这次没查到释义</h3>
          <div className="small muted">{error || '释义查询失败，请稍后重试。'}</div>
          {!config?.providers.llm.hasKey && (
            <div className="banner">
              还没有配置大模型 API Key，去「设置」里填一个即可获得最好的解释效果。
            </div>
          )}
          <div className="row wrap" style={{ gap: 8 }}>
            <button className="btn primary sm" disabled={busy} onClick={() => void retryLookup()}>
              重试查释义
            </button>
            <button className="btn ghost sm" onClick={openSettings}>
              打开设置
            </button>
            <span className="tiny faint">词条已保存并进入复习队列，释义可以稍后补。</span>
          </div>
        </div>
      )}

      {error && phase !== 'lookupFailed' && (
        <div className="card stack" role="alert">
          <h3 className="err">{phase === 'queryFailed' ? '没有查到释义' : '保存失败'}</h3>
          <div className="small muted">{error}</div>
          {phase === 'queryFailed' && !config?.providers.llm.hasKey && (
            <div className="banner">
              还没有配置大模型 API Key，去「设置」里填一个即可获得最好的解释效果。
            </div>
          )}
          {phase === 'queryFailed' && (
            <div className="row wrap" style={{ gap: 8 }}>
              <button className="btn ghost sm" disabled={busy} onClick={() => void queryOnly()}>
                重试查词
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
          onReplace={() => void applySpellingFix()}
          onKeep={() => void keepOriginalSpelling()}
        />
      )}

      {shownCard && (
        <div className="card stack">
          <div className="row between wrap">
            <div>
              <div className="word small">{saved?.text || text.trim()}</div>
              {saved ? (
                <div className="tiny faint">
                  收录于 {formatDate(saved.createdAt, true)} · 第 {saved.lookupCount} 次遇到
                </div>
              ) : (
                <div className="tiny faint">查词结果，尚未保存到词库</div>
              )}
            </div>
            {saved && (
              <div className="row" style={{ gap: 6 }}>
                <button
                  className="iconbtn"
                  title="删除这个词条"
                  aria-label={`删除 ${saved.text}`}
                  onClick={() => void removeSaved()}
                >
                  <IconTrash />
                </button>
              </div>
            )}
          </div>
          {!saved && (
            <div className="row wrap" style={{ gap: 8 }}>
              <span className="chip warn">未保存</span>
              <button className="btn primary sm" disabled={busy} onClick={() => void saveFromQuery()}>
                收录并保存
              </button>
            </div>
          )}
          <DefinitionView
            word={saved || { text: text.trim() }}
            card={shownCard}
            accent={config?.tts.accent || 'us'}
            onNotify={notify}
            providerSwitcher={
              alternatives.length > 0 ? (
                <div className="scroll-x">
                  <button
                    className={`chip ${!activeProvider || activeProvider === shownCard.provider ? 'accent' : ''}`}
                    onClick={() => setActiveProvider(shownCard.provider)}
                  >
                    {providerLabel(shownCard.provider)}
                  </button>
                  {alternatives.map(([key]) => (
                    <button key={key} className="chip" onClick={() => setActiveProvider(key)}>
                      {providerLabel(key)}
                    </button>
                  ))}
                </div>
              ) : undefined
            }
          />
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

      {showEmpty && (
        <div className="card">
          <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
            <span className="iconbtn" style={{ pointerEvents: 'none' }}>
              <IconPencil />
            </span>
            <div className="small muted">
              「收录」会把词条保存并加入复习队列；「查词」只看释义，不保存。填上「原句」效果最好——
              大模型会按你实际读到的语境来解释，而不是给通用词典释义。
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
