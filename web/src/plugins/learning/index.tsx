import { api } from '../../api';
import {
  IconBook,
  IconCalendar,
  IconChart,
  IconList,
  IconPlus,
  IconReview,
  IconSettings
} from '../../components';
import { Capture } from '../../views/Capture';
import { Daily } from '../../views/Daily';
import { Grammar } from '../../views/Grammar';
import { Review } from '../../views/Review';
import { Settings } from '../../views/Settings';
import { Stats } from '../../views/Stats';
import { Words } from '../../views/Words';
import type { LearningPluginUI } from '../types';
import { CaptureSurface } from './CaptureSurface';
import { ReviewSurface } from './ReviewSurface';
import { SetupPage } from './SetupPage';
import { WidgetSurface } from './WidgetSurface';

export const learningPlugin: LearningPluginUI = {
  id: 'learning',
  tabs: [
    { key: 'capture', label: '收录', icon: IconPlus },
    { key: 'daily', label: '每日', icon: IconCalendar },
    { key: 'review', label: '复习', icon: IconReview },
    { key: 'words', label: '词库', icon: IconList },
    { key: 'grammar', label: '语法', icon: IconBook },
    { key: 'stats', label: '统计', icon: IconChart },
    { key: 'settings', label: '设置', icon: IconSettings }
  ],

  renderWorkbench(tab, ctx) {
    if (tab === 'capture') {
      return (
        <Capture
          config={ctx.config}
          notify={ctx.notify}
          onSaved={ctx.onQueueChanged}
        />
      );
    }
    if (tab === 'daily') {
      return (
        <Daily
          config={ctx.config}
          notify={ctx.notify}
          onQueueChanged={ctx.onQueueChanged}
        />
      );
    }
    if (tab === 'review') {
      return (
        <Review
          config={ctx.config}
          notify={ctx.notify}
          online={ctx.online}
          onProgress={ctx.onQueueChanged}
        />
      );
    }
    if (tab === 'words') {
      return (
        <Words
          config={ctx.config}
          notify={ctx.notify}
          refreshKey={ctx.refreshKey}
          initialWordId={ctx.initialWordId}
        />
      );
    }
    if (tab === 'grammar') {
      return <Grammar notify={ctx.notify} accent={ctx.config?.tts.accent || 'us'} />;
    }
    if (tab === 'stats') {
      return <Stats notify={ctx.notify} refreshKey={ctx.refreshKey} />;
    }
    if (tab === 'settings') {
      return (
        <Settings
          config={ctx.config}
          notify={ctx.notify}
          onConfigChange={ctx.onConfigChange}
          onLogout={ctx.onLogout}
        />
      );
    }
    return null;
  },

  renderSurface(surface, ctx) {
    if (surface === 'capture') {
      return (
        <CaptureSurface
          config={ctx.config}
          notify={ctx.notify}
          onDataChanged={ctx.onDataChanged}
        />
      );
    }
    if (surface === 'review') {
      return (
        <ReviewSurface
          config={ctx.config}
          notify={ctx.notify}
          onDataChanged={ctx.onDataChanged}
        />
      );
    }
    if (surface === 'widget') {
      return <WidgetSurface />;
    }
    return <div className="surface-placeholder">未知浮窗：{surface}</div>;
  },

  renderSetup(ctx) {
    return (
      <SetupPage
        notify={ctx.notify}
        recovery={ctx.recovery}
        onDone={ctx.onDone}
      />
    );
  },

  async getBadgeStats() {
    const response = await api.reviewQueue(1, false);
    return {
      dueTotal: response.stats.dueTotal,
      newAllowance: response.stats.newAllowance
    };
  }
};
