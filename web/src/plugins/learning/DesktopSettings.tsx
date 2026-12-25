import { useEffect, useState } from 'react';
import type {
  DesktopSettingsUpdateResult,
  DesktopSettingsView
} from '../../desktop';

export function DesktopSettings({
  notify
}: {
  notify: (text: string, kind?: 'ok' | 'error' | 'info') => void;
}) {
  const [settings, setSettings] = useState<DesktopSettingsView | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [autoStart, setAutoStart] = useState(false);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState('20:00');
  const [widgetVisible, setWidgetVisible] = useState(true);
  const [widgetPinned, setWidgetPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<DesktopSettingsUpdateResult['errors']>({});
  const [loadError, setLoadError] = useState('');

  function applySettings(next: DesktopSettingsView) {
    setSettings(next);
    setDraft(Object.fromEntries(next.commands.map((command) => [command.id, command.hotkey])));
    setAutoStart(next.autoStart);
    setReminderEnabled(next.reminder.enabled);
    setReminderTime(next.reminder.time);
    setWidgetVisible(next.widget.visible);
    setWidgetPinned(next.widget.pinned);
  }

  async function load() {
    if (!window.desktop) return;
    setLoading(true);
    setLoadError('');
    try {
      const loaded = await window.desktop.getSettings();
      applySettings(loaded);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : '读取桌面设置失败');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function save() {
    if (!window.desktop) return;
    setSaving(true);
    setErrors({});
    try {
      const result = await window.desktop.updateSettings({
        hotkeys: draft,
        autoStart,
        reminder: { enabled: reminderEnabled, time: reminderTime },
        widget: { visible: widgetVisible, pinned: widgetPinned }
      });
      applySettings(result.settings);
      setErrors(result.errors || {});
      notify(
        result.ok ? '桌面设置已保存' : '桌面设置未保存，请检查下面的提示',
        result.ok ? 'ok' : 'error'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : '保存桌面设置失败', 'error');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="card">
        <div className="small muted">正在读取桌面设置…</div>
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="card stack">
        <h2>桌面插件</h2>
        <div className="small err">{loadError || '无法读取桌面设置'}</div>
        <div>
          <button className="btn ghost sm" onClick={() => void load()}>
            重试
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="card stack">
      <div className="row between wrap">
        <h2>桌面插件</h2>
        <span className="chip">本机设置</span>
      </div>
      <p className="small muted">
        快捷键留空表示停用。修改后会立即重新注册；如果被其他程序占用，会保留原快捷键并在这里提示。
      </p>

      <div className="stack tight">
        {settings.commands.map((command) => {
          const message = errors.commands?.[command.id] || command.error;
          return (
            <div key={command.id}>
              <label className="label" htmlFor={`desktop-hotkey-${command.id}`}>
                {command.label}快捷键
              </label>
              <input
                id={`desktop-hotkey-${command.id}`}
                className="input mono"
                aria-label={`${command.label}快捷键`}
                value={draft[command.id] ?? command.hotkey}
                placeholder="例如 Control+Alt+E"
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, [command.id]: event.target.value }))
                }
              />
              <div className="tiny faint">
                默认：{command.defaultHotkey || '未设置'}
              </div>
              {message && <div className="small err">{message}</div>}
            </div>
          );
        })}
      </div>

      <div className="row wrap" style={{ gap: 14 }}>
        <label className="row small" style={{ gap: 6 }}>
          <input
            type="checkbox"
            checked={autoStart}
            disabled={!settings.autoStartSupported}
            onChange={(event) => setAutoStart(event.target.checked)}
          />
          开机自启
        </label>
        {!settings.autoStartSupported && (
          <span className="tiny faint">打包后可用；开发模式不会写入系统启动项。</span>
        )}
      </div>

      <div className="row wrap" style={{ gap: 10, alignItems: 'flex-end' }}>
        <label className="row small" style={{ gap: 6 }}>
          <input
            type="checkbox"
            aria-label="启用每日提醒"
            checked={reminderEnabled}
            onChange={(event) => setReminderEnabled(event.target.checked)}
          />
          启用每日提醒
        </label>
        <div>
          <label className="label" htmlFor="desktop-reminder-time">
            提醒时间
          </label>
          <input
            id="desktop-reminder-time"
            className="input"
            type="time"
            aria-label="提醒时间"
            value={reminderTime}
            onChange={(event) => setReminderTime(event.target.value)}
          />
        </div>
      </div>
      <div className="tiny faint">
        应用运行时生效，每天最多一条；到点时如果今天还有待复习或新词额度才提醒。通知只显示数量。
      </div>
      {errors.reminder && <div className="small err">{errors.reminder}</div>}

      <div className="row wrap" style={{ gap: 14 }}>
        <label className="row small" style={{ gap: 6 }}>
          <input
            type="checkbox"
            aria-label="显示桌面小组件"
            checked={widgetVisible}
            onChange={(event) => setWidgetVisible(event.target.checked)}
          />
          显示桌面小组件
        </label>
        <label className="row small" style={{ gap: 6 }}>
          <input
            type="checkbox"
            aria-label="置顶桌面小组件"
            checked={widgetPinned}
            onChange={(event) => setWidgetPinned(event.target.checked)}
          />
          置顶桌面小组件
        </label>
      </div>
      <div className="tiny faint">
        小组件显示在桌面右下角，可拖拽并记住位置；关闭后可以用托盘菜单「显示桌面小组件」重新打开。
      </div>

      <div className="row wrap" style={{ gap: 8 }}>
        <button className="btn primary" disabled={saving} onClick={() => void save()}>
          保存桌面设置
        </button>
        <button
          className="btn ghost"
          onClick={() => void window.desktop?.openDataDir()}
        >
          打开数据目录
        </button>
      </div>
      <div className="tiny faint">
        数据目录：<span className="mono">{settings.dataDir}</span>
      </div>
    </div>
  );
}
