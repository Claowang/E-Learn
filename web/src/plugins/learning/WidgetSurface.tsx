import { useEffect, useState } from 'react';
import { api } from '../../api';
import { SurfaceShell } from '../../surfaces/SurfaceShell';

export function WidgetSurface() {
  const [stats, setStats] = useState({ dueTotal: 0, newAllowance: 0 });
  const [pinned, setPinned] = useState(false);

  async function refreshStats() {
    try {
      const response = await api.reviewQueue(1, false);
      setStats({
        dueTotal: response.stats.dueTotal,
        newAllowance: response.stats.newAllowance
      });
    } catch {
      /* keep the last known numbers when the local service is busy */
    }
  }

  async function refreshPinned() {
    try {
      const settings = await window.desktop?.getSettings();
      if (settings) setPinned(settings.widget.pinned);
    } catch {
      /* keep the current state */
    }
  }

  useEffect(() => {
    void refreshStats();
    void refreshPinned();
    const offBadge = window.desktop?.onBadge?.((next) => {
      setStats({
        dueTotal: Number(next.dueTotal) || 0,
        newAllowance: Number(next.newAllowance) || 0
      });
    });
    const offShown = window.desktop?.onSurfaceShown?.((event) => {
      if (event.surface !== 'widget') return;
      void refreshStats();
      void refreshPinned();
    });
    const timer = window.setInterval(() => void refreshStats(), 60000);
    return () => {
      offBadge?.();
      offShown?.();
      window.clearInterval(timer);
    };
  }, []);

  async function togglePin() {
    const next = !pinned;
    setPinned(next);
    try {
      await window.desktop?.updateSettings({ widget: { pinned: next } });
    } catch {
      setPinned(!next);
    }
  }

  return (
    <SurfaceShell title="技术英语生词本">
      <div className="widget-surface">
        <div className="widget-stats">
          <div className="widget-stat">
            <strong>{stats.dueTotal}</strong>
            <span>待复习</span>
          </div>
          <div className="widget-stat">
            <strong>{stats.newAllowance}</strong>
            <span>今日新词额度</span>
          </div>
        </div>
        <div className="widget-actions">
          <button
            className="btn primary"
            onClick={() => void window.desktop?.openSurface('capture')}
          >
            快速收录
          </button>
          <button
            className="btn ghost"
            onClick={() => void window.desktop?.openSurface('review')}
          >
            开始复习
          </button>
        </div>
        <div className="widget-footer">
          <button
            className="btn ghost sm"
            aria-pressed={pinned}
            onClick={() => void togglePin()}
          >
            {pinned ? '取消置顶' : '置顶'}
          </button>
          <button
            className="btn ghost sm"
            onClick={() => void window.desktop?.openWorkbench('#/capture')}
          >
            打开工作台
          </button>
        </div>
      </div>
    </SurfaceShell>
  );
}
