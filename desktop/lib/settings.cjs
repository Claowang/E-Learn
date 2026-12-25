'use strict';

const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_SETTINGS = Object.freeze({
  version: 1,
  hotkeys: {},
  autoStart: false,
  reminder: Object.freeze({ enabled: false, time: '20:00', lastSentDate: '' }),
  widget: Object.freeze({ visible: true, pinned: false, bounds: null }),
  completedPlugins: []
});

function freshDefault() {
  return {
    version: DEFAULT_SETTINGS.version,
    hotkeys: {},
    autoStart: false,
    reminder: { ...DEFAULT_SETTINGS.reminder },
    widget: { ...DEFAULT_SETTINGS.widget },
    completedPlugins: []
  };
}

function normalize(data) {
  const base = freshDefault();
  if (!data || typeof data !== 'object') return base;
  if (data.hotkeys && typeof data.hotkeys === 'object' && !Array.isArray(data.hotkeys)) {
    for (const [key, value] of Object.entries(data.hotkeys)) {
      if (typeof key === 'string' && typeof value === 'string') base.hotkeys[key] = value;
    }
  }
  base.autoStart = Boolean(data.autoStart);
  if (data.reminder && typeof data.reminder === 'object') {
    base.reminder.enabled = Boolean(data.reminder.enabled);
    if (typeof data.reminder.time === 'string' && /^\d{2}:\d{2}$/.test(data.reminder.time)) {
      base.reminder.time = data.reminder.time;
    }
    if (typeof data.reminder.lastSentDate === 'string') {
      base.reminder.lastSentDate = data.reminder.lastSentDate;
    }
  }
  if (data.widget && typeof data.widget === 'object') {
    base.widget.visible = data.widget.visible !== undefined ? Boolean(data.widget.visible) : true;
    base.widget.pinned = Boolean(data.widget.pinned);
    if (
      data.widget.bounds &&
      typeof data.widget.bounds === 'object' &&
      Number.isFinite(data.widget.bounds.x) &&
      Number.isFinite(data.widget.bounds.y)
    ) {
      base.widget.bounds = { x: Number(data.widget.bounds.x), y: Number(data.widget.bounds.y) };
    } else {
      base.widget.bounds = null;
    }
  }
  if (Array.isArray(data.completedPlugins)) {
    base.completedPlugins = [...new Set(data.completedPlugins.filter((item) => typeof item === 'string'))];
  }
  return base;
}

class SettingsStore {
  constructor(file) {
    this.file = file;
    this.data = this.read();
  }

  read() {
    try {
      if (fs.existsSync(this.file)) {
        return normalize(JSON.parse(fs.readFileSync(this.file, 'utf8')));
      }
    } catch {
      /* corrupt settings fall back to defaults */
    }
    return freshDefault();
  }

  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const temp = `${this.file}.${process.pid}.tmp`;
    fs.writeFileSync(temp, `${JSON.stringify(this.data, null, 2)}\n`, 'utf8');
    fs.renameSync(temp, this.file);
  }

  get() {
    return normalize(this.data);
  }

  update(patch) {
    const next = normalize(this.data);
    if (patch && typeof patch === 'object') {
      if (patch.hotkeys && typeof patch.hotkeys === 'object') {
        next.hotkeys = { ...next.hotkeys, ...patch.hotkeys };
      }
      if (patch.autoStart !== undefined) next.autoStart = Boolean(patch.autoStart);
      if (patch.reminder && typeof patch.reminder === 'object') {
        next.reminder = {
          ...next.reminder,
          enabled: patch.reminder.enabled !== undefined ? Boolean(patch.reminder.enabled) : next.reminder.enabled,
          time: typeof patch.reminder.time === 'string' ? patch.reminder.time : next.reminder.time,
          lastSentDate:
            typeof patch.reminder.lastSentDate === 'string' ? patch.reminder.lastSentDate : next.reminder.lastSentDate
        };
      }
      if (patch.widget && typeof patch.widget === 'object') {
        next.widget = {
          ...next.widget,
          visible:
            patch.widget.visible !== undefined ? Boolean(patch.widget.visible) : next.widget.visible,
          pinned: patch.widget.pinned !== undefined ? Boolean(patch.widget.pinned) : next.widget.pinned,
          bounds:
            patch.widget.bounds === null
              ? null
              : patch.widget.bounds &&
                  typeof patch.widget.bounds === 'object' &&
                  Number.isFinite(patch.widget.bounds.x) &&
                  Number.isFinite(patch.widget.bounds.y)
                ? { x: Number(patch.widget.bounds.x), y: Number(patch.widget.bounds.y) }
                : next.widget.bounds
        };
      }
      if (Array.isArray(patch.completedPlugins)) {
        next.completedPlugins = [...new Set(patch.completedPlugins.filter((item) => typeof item === 'string'))];
      }
    }
    this.data = normalize(next);
    this.save();
    return this.get();
  }

  isSetupComplete(pluginId) {
    return this.data.completedPlugins.includes(pluginId);
  }

  markSetupComplete(pluginId) {
    const next = new Set(this.data.completedPlugins);
    next.add(pluginId);
    this.update({ completedPlugins: [...next] });
  }

  getHotkey(commandId, fallback) {
    return Object.prototype.hasOwnProperty.call(this.data.hotkeys, commandId)
      ? this.data.hotkeys[commandId]
      : fallback;
  }

  setHotkey(commandId, accelerator) {
    this.update({ hotkeys: { [commandId]: accelerator } });
  }
}

module.exports = { SettingsStore, DEFAULT_SETTINGS, normalize };
