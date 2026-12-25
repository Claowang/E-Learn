import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { Toasts } from '../components';
import { appPlugin } from '../plugins/registry';
import type { AppConfig } from '../types';

export function SurfaceApp({ surface }: { surface: string }) {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [toasts, setToasts] = useState<{ id: number; text: string; kind: 'ok' | 'error' | 'info' }[]>([]);
  const [error, setError] = useState('');

  const notify = useCallback((text: string, kind: 'ok' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, text, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  const loadConfig = useCallback(() => {
    setError('');
    api
      .getConfig()
      .then((loaded) => setConfig(loaded))
      .catch((err) => {
        setError(err instanceof Error ? err.message : '加载设置失败');
      });
  }, []);

  const refreshBadge = useCallback(() => {
    appPlugin
      .getBadgeStats()
      .then((stats) => {
        window.desktop?.setBadge(appPlugin.id, stats);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    refreshBadge();
    const timer = window.setInterval(refreshBadge, 120000);
    return () => window.clearInterval(timer);
  }, [refreshBadge]);

  return (
    <div className="surface-root">
      {error && (
        <div className="surface-load-error" role="alert">
          <span>{error}</span>
          <button className="btn ghost sm" onClick={loadConfig}>
            重试
          </button>
        </div>
      )}
      {appPlugin.renderSurface(surface, {
        config,
        notify,
        onDataChanged: refreshBadge
      })}
      <Toasts items={toasts} />
    </div>
  );
}
