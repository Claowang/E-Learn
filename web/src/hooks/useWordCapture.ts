import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import type { LookupResult, Word } from '../types';
import { splitTags } from '../util';

export type CapturePhase =
  | 'idle'
  | 'saving'
  | 'looking'
  | 'done'
  | 'lookupFailed'
  | 'querying'
  | 'queryDone'
  | 'queryFailed';

export type CaptureNotify = (text: string, kind?: 'ok' | 'error' | 'info') => void;

export interface UseWordCaptureOptions {
  notify: CaptureNotify;
  onSaved?: () => void;
  defaultProvider?: string;
}

export interface UseWordCaptureResult {
  text: string;
  setText: (value: string) => void;
  sourceDoc: string;
  setSourceDoc: (value: string) => void;
  sourceSentence: string;
  setSourceSentence: (value: string) => void;
  tagText: string;
  setTagText: (value: string) => void;
  provider: string;
  setProvider: (value: string) => void;
  busy: boolean;
  phase: CapturePhase;
  error: string | null;
  saved: Word | null;
  created: boolean;
  result: LookupResult | null;
  activeProvider: string;
  setActiveProvider: (value: string) => void;
  spellHint: { suggestion: string; reason: string } | null;
  fixing: boolean;
  encounterCount: number | null;
  capture: () => Promise<void>;
  queryOnly: () => Promise<void>;
  retryLookup: () => Promise<void>;
  saveFromQuery: () => Promise<void>;
  applySpellingFix: () => Promise<void>;
  keepOriginalSpelling: () => Promise<void>;
  reset: () => void;
  setError: (value: string | null) => void;
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function useWordCapture({
  notify,
  onSaved,
  defaultProvider
}: UseWordCaptureOptions): UseWordCaptureResult {
  const [text, setTextState] = useState('');
  const setText = useCallback((value: string) => {
    setTextState(String(value ?? '').slice(0, 500));
  }, []);
  const [sourceDoc, setSourceDoc] = useState('');
  const [sourceSentence, setSourceSentence] = useState('');
  const [tagText, setTagText] = useState('');
  const [provider, setProviderState] = useState(defaultProvider || 'auto');
  const [phase, setPhase] = useState<CapturePhase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Word | null>(null);
  const [created, setCreated] = useState(false);
  const [result, setResult] = useState<LookupResult | null>(null);
  const [activeProvider, setActiveProvider] = useState('');
  const [spellHint, setSpellHint] = useState<{ suggestion: string; reason: string } | null>(null);
  const [fixing, setFixing] = useState(false);
  const [encounterCount, setEncounterCount] = useState<number | null>(null);
  const providerTouched = useRef(false);

  useEffect(() => {
    if (!providerTouched.current && defaultProvider) setProviderState(defaultProvider);
  }, [defaultProvider]);

  const setProvider = (value: string) => {
    providerTouched.current = true;
    setProviderState(value);
  };

  const busy = phase === 'saving' || phase === 'looking' || phase === 'querying';

  async function considerSpelling(value: string, card: LookupResult['card'] | undefined, word: Word | null) {
    if (word && (word.kind !== 'word' || word.spellingDismissed)) {
      setSpellHint(null);
      return;
    }
    const spelling = card?.spelling;
    if (spelling) {
      if (!spelling.isCorrect && spelling.suggestion) {
        setSpellHint({ suggestion: spelling.suggestion, reason: spelling.note || '' });
      } else {
        setSpellHint(null);
      }
      return;
    }
    try {
      const check = await api.spellcheck(value);
      if (check.checked && !check.isCorrect && check.suggestion) {
        setSpellHint({ suggestion: check.suggestion, reason: check.reason || '' });
      } else {
        setSpellHint(null);
      }
    } catch {
      /* a failed spelling check must never block saving or lookup */
    }
  }

  async function refreshSavedWord(wordId: string, fallback: Word, card?: LookupResult['card']) {
    try {
      const detail = await api.getWord(wordId);
      setSaved(detail.item);
      return detail.item;
    } catch {
      if (card) {
        const merged: Word = {
          ...fallback,
          definition: card,
          definitions: { ...(fallback.definitions || {}), [card.provider]: card }
        };
        setSaved(merged);
        return merged;
      }
      return fallback;
    }
  }

  async function lookupForWord(word: Word, countLookup: boolean) {
    return api.lookup({
      text: word.text,
      wordId: word.id,
      provider,
      force: false,
      countLookup,
      sourceDoc,
      sourceSentence,
      kind: word.kind
    });
  }

  async function capture() {
    const value = text.trim();
    if (!value) {
      notify('先输入要收录的内容', 'error');
      return;
    }
    if (busy) return;

    setPhase('saving');
    setError(null);
    setResult(null);
    setSpellHint(null);
    setSaved(null);
    setCreated(false);
    setEncounterCount(null);
    setActiveProvider('');

    try {
      const response = await api.createWord({
        text: value,
        provider,
        sourceDoc,
        sourceSentence,
        tags: splitTags(tagText),
        lookup: false
      });
      const count = response.item.lookupCount + 1;
      const savedWord: Word = { ...response.item, lookupCount: count };
      setSaved(savedWord);
      setCreated(response.created);
      setEncounterCount(count);
      setPhase('looking');
      onSaved?.();
      notify(
        response.created ? '已收录，正在查释义…' : `已在词库 · 第 ${count} 次遇到，进度不变`,
        'ok'
      );

      try {
        const lookup = await lookupForWord(savedWord, true);
        if (!lookup.ok) throw new Error(lookup.error || '没有查到释义');
        const updated = await refreshSavedWord(savedWord.id, savedWord, lookup.card);
        setResult(lookup);
        setActiveProvider(lookup.provider || updated.definition?.provider || '');
        setPhase('done');
        notify('已收录，并加入复习队列', 'ok');
        void considerSpelling(updated.text, lookup.card || updated.definition || undefined, updated);
        setText('');
        setSourceSentence('');
        setTagText('');
      } catch (err) {
        setPhase('lookupFailed');
        setError(errorMessage(err, '释义查询失败'));
        notify('已收录，但这次没查到释义', 'error');
        void considerSpelling(savedWord.text, undefined, savedWord);
        // Keep the user's draft/context after a lookup failure so they can
        // adjust it or retry without losing what they typed.
      }
    } catch (err) {
      setPhase('idle');
      const message = errorMessage(err, '保存失败');
      setError(message);
      notify(message, 'error');
    }
  }

  async function queryOnly() {
    const value = text.trim();
    if (!value) {
      notify('先输入要查的内容', 'error');
      return;
    }
    if (busy) return;

    setPhase('querying');
    setError(null);
    setResult(null);
    setSpellHint(null);
    setSaved(null);
    setCreated(false);
    setEncounterCount(null);
    setActiveProvider('');

    try {
      const lookup = await api.lookup({
        text: value,
        provider,
        force: true,
        sourceDoc,
        sourceSentence
      });
      if (!lookup.ok) throw new Error(lookup.error || '没有查到释义');
      setResult(lookup);
      setActiveProvider(lookup.provider || '');
      setPhase('queryDone');
      void considerSpelling(value, lookup.card, null);
    } catch (err) {
      setPhase('queryFailed');
      setError(errorMessage(err, '没有查到释义'));
      notify('没有查到释义，看下面的原因', 'error');
      void considerSpelling(value, undefined, null);
    }
  }

  async function retryLookup() {
    if (!saved || busy) return;
    setPhase('looking');
    setError(null);
    try {
      const lookup = await lookupForWord(saved, false);
      if (!lookup.ok) throw new Error(lookup.error || '没有查到释义');
      const updated = await refreshSavedWord(saved.id, saved, lookup.card);
      setResult(lookup);
      setActiveProvider(lookup.provider || updated.definition?.provider || '');
      setPhase('done');
      notify('已补上释义', 'ok');
      void considerSpelling(updated.text, lookup.card || updated.definition || undefined, updated);
    } catch (err) {
      setPhase('lookupFailed');
      setError(errorMessage(err, '释义查询失败'));
      notify('还是没查到释义', 'error');
    }
  }

  async function saveFromQuery() {
    await capture();
  }

  async function applySpellingFix() {
    if (!spellHint || fixing) return;
    const target = spellHint.suggestion;
    const current = saved;

    if (!current) {
      setText(target);
      setResult(null);
      setSpellHint(null);
      setPhase('idle');
      setError(null);
      notify(`已改为 ${target}，再点一次查词`, 'ok');
      return;
    }

    setFixing(true);
    try {
      const patched = await api.patchWord(current.id, { text: target });
      const wordId = patched.item.id;
      const lookup = await api.lookup({
        text: target,
        wordId,
        provider,
        force: true,
        countLookup: false,
        sourceDoc,
        sourceSentence
      });
      const detail = await api.getWord(wordId);
      setSaved({ ...detail.item, preview: detail.preview });
      setResult(lookup.ok ? lookup : null);
      setActiveProvider(lookup.ok ? lookup.provider || '' : '');
      setSpellHint(null);
      if (lookup.ok) {
        setPhase('done');
        notify(patched.merged ? `已合并到已有的「${target}」` : `已改为「${target}」`, 'ok');
      } else {
        setPhase('lookupFailed');
        setError(lookup.error || '没有查到释义');
        notify(`已改为「${target}」，但没有查到释义`, 'error');
      }
      onSaved?.();
    } catch (err) {
      const message = errorMessage(err, '替换失败');
      setError(message);
      notify(message, 'error');
    } finally {
      setFixing(false);
    }
  }

  async function keepOriginalSpelling() {
    setSpellHint(null);
    if (!saved) return;
    try {
      const patched = await api.patchWord(saved.id, { spellingDismissed: true });
      setSaved(patched.item);
      notify('已保留原拼写，不再提示');
    } catch {
      /* keep the UI responsive even if the flag fails to save */
    }
  }

  function reset() {
    setText('');
    setSourceSentence('');
    setTagText('');
    setSaved(null);
    setCreated(false);
    setResult(null);
    setActiveProvider('');
    setSpellHint(null);
    setEncounterCount(null);
    setError(null);
    setPhase('idle');
  }

  return {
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
    created,
    result,
    activeProvider,
    setActiveProvider,
    spellHint,
    fixing,
    encounterCount,
    capture,
    queryOnly,
    retryLookup,
    saveFromQuery,
    applySpellingFix,
    keepOriginalSpelling,
    reset,
    setError
  };
}
