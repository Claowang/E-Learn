'use strict';

const {
  app,
  BrowserWindow,
  Menu,
  Notification,
  Tray,
  clipboard,
  dialog,
  globalShortcut,
  ipcMain,
  nativeImage,
  protocol,
  screen,
  shell
} = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { loadPlugins } = require('./lib/plugins.cjs');
const { SettingsStore } = require('./lib/settings.cjs');
const { readLog, startService } = require('./lib/service.cjs');
const { fitSize, topCenter } = require('./lib/layout.cjs');
const { validateAccelerator } = require('./lib/hotkeys.cjs');
const { buildMenuTemplate, trayImage, trayIconPath, trayTooltip } = require('./lib/tray.cjs');
const { localDateKey, shouldRemind } = require('./lib/reminders.cjs');
const dataStore = require('./lib/data-store.cjs');

const APP_ROOT = app.isPackaged ? process.resourcesPath : path.resolve(__dirname, '..');
const RESOURCE_ROOT = app.isPackaged ? process.resourcesPath : APP_ROOT;
const WEB_DIST = app.isPackaged
  ? path.join(process.resourcesPath, 'web', 'dist')
  : path.join(APP_ROOT, 'web', 'dist');

if (process.env.EL_USER_DATA_DIR) {
  app.setPath('userData', path.resolve(process.env.EL_USER_DATA_DIR));
}
const USER_DATA_DIR = app.getPath('userData');
const LOG_DIR = path.join(USER_DATA_DIR, 'logs');
const SETTINGS_FILE = path.join(USER_DATA_DIR, 'desktop-settings.json');

app.setAppUserModelId('com.englishlearn.desktop');

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true
    }
  }
]);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8'
};

const isE2E = process.env.EL_E2E === '1';
const authToken = crypto.randomBytes(32).toString('hex');
const settings = new SettingsStore(SETTINGS_FILE);
const plugins = loadPlugins(path.join(__dirname, 'plugins'));
const pluginStates = new Map();
const surfaceWindows = new Map();
const hotkeyErrors = new Map();
let mainWindow = null;
let mainReady = Promise.resolve();
let tray = null;
let reminderTimer = null;
let splashWindow = null;
let isQuitting = false;
let hasShownTrayHint = false;

for (const plugin of plugins) {
  pluginStates.set(plugin.id, {
    plugin,
    service: null,
    serviceError: null,
    badge: { dueTotal: 0, newAllowance: 0 },
    surfaces: new Map()
  });
}

function primaryState() {
  for (const state of pluginStates.values()) return state;
  return null;
}

function dataDirFor(plugin) {
  if (process.env.EL_DATA_DIR) return path.resolve(process.env.EL_DATA_DIR);
  return path.join(USER_DATA_DIR, plugin.data?.dirName || 'data');
}

function serviceContextFor(plugin) {
  return {
    appRoot: APP_ROOT,
    resourceRoot: RESOURCE_ROOT,
    webDist: WEB_DIST,
    dataDir: dataDirFor(plugin),
    authToken
  };
}

function markerFor(plugin) {
  return plugin.data?.marker || '.desktop-data';
}

function legacyInfoFor(plugin) {
  const candidates = [];
  if (process.env.EL_LEGACY_DATA_DIR) {
    candidates.push(path.resolve(process.env.EL_LEGACY_DATA_DIR));
  }
  if (!app.isPackaged) {
    candidates.push(path.resolve(APP_ROOT, plugin.data?.legacyDir || 'server/data'));
  }
  for (const candidate of candidates) {
    if (dataStore.hasLegacyData(candidate)) return { available: true, path: candidate };
  }
  return { available: false, path: null };
}

function getDataInfo() {
  const state = primaryState();
  if (!state) {
    return { dataDir: '', initialized: false, legacy: { available: false, path: null } };
  }
  const dataDir = dataDirFor(state.plugin);
  return {
    dataDir,
    initialized: dataStore.isInitialized(dataDir, markerFor(state.plugin)),
    legacy: legacyInfoFor(state.plugin)
  };
}

function friendlyServiceError(error, logFile) {
  const text = `${error?.message || ''}\n${readLog(logFile)}`;
  if (/not valid JSON|Unexpected token|JSON/i.test(text)) {
    return '数据目录里的 config.json 无法解析，可能已损坏。可以选择恢复旧数据，或重试启动。';
  }
  if (/EADDRINUSE|address already in use/i.test(text)) {
    return '本机服务端口被占用，无法启动本地服务。请关闭占用端口的程序后重试。';
  }
  if (/SQLITE|database disk image|no such table|database/i.test(text)) {
    return '词库数据库可能已损坏。可以先备份当前数据目录，再导入旧数据。';
  }
  if (/exited with code/i.test(text)) {
    return '本地服务启动后立即退出，可能是数据目录或配置损坏。';
  }
  return '本地服务启动失败，数据目录可能损坏，或文件被其他程序占用。';
}

function getServiceStatus() {
  const state = primaryState();
  return {
    ok: Boolean(state?.service && !state.serviceError),
    error: state?.serviceError || ''
  };
}

function initialRouteFor() {
  const state = primaryState();
  if (!state) return '#/capture';
  if (state.serviceError) {
    return (
      state.plugin.setup?.recoveryRoute ||
      state.plugin.setup?.route ||
      state.plugin.workbench?.route ||
      '#/capture'
    );
  }
  if (state.plugin.setup && !settings.isSetupComplete(state.plugin.id)) {
    return state.plugin.setup.route;
  }
  return state.plugin.workbench?.route || '#/capture';
}

function commandId(pluginId, name) {
  return `${pluginId}:${name}`;
}

function commandEntries() {
  const entries = [];
  for (const state of pluginStates.values()) {
    for (const [name, command] of Object.entries(state.plugin.commands || {})) {
      const id = commandId(state.plugin.id, name);
      entries.push({
        id,
        name,
        pluginId: state.plugin.id,
        plugin: state.plugin,
        label: command.label || name,
        hotkey: settings.getHotkey(id, command.hotkey),
        defaultHotkey: command.hotkey,
        surface: command.surface,
        error: hotkeyErrors.get(id) || ''
      });
    }
  }
  return entries;
}

function getSettingsView() {
  const primary = primaryState();
  return {
    commands: commandEntries().map((entry) => ({
      id: entry.id,
      label: entry.label,
      hotkey: entry.hotkey,
      defaultHotkey: entry.defaultHotkey,
      error: entry.error
    })),
    autoStart: settings.get().autoStart,
    autoStartSupported: app.isPackaged,
    reminder: {
      enabled: settings.get().reminder.enabled,
      time: settings.get().reminder.time
    },
    widget: {
      visible: settings.get().widget.visible,
      pinned: settings.get().widget.pinned
    },
    dataDir: primary ? dataDirFor(primary.plugin) : ''
  };
}

function registerAppProtocol() {
  protocol.handle('app', async (request) => {
    try {
      const url = new URL(request.url);
      let relative = decodeURIComponent(url.pathname || '/');
      if (!relative || relative === '/') relative = '/index.html';
      const target = path.resolve(path.join(WEB_DIST, `.${relative}`));
      const inside = target === WEB_DIST || target.startsWith(WEB_DIST + path.sep);
      if (!inside) return new Response('Forbidden', { status: 403 });

      let file = target;
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
        const ext = path.extname(relative).toLowerCase();
        if (ext && ext !== '.html') return new Response('Not found', { status: 404 });
        file = path.join(WEB_DIST, 'index.html');
      }
      if (!fs.existsSync(file)) return new Response('Frontend is not built', { status: 404 });
      const ext = path.extname(file).toLowerCase();
      const headers = { 'content-type': MIME[ext] || 'application/octet-stream' };
      if (file === path.join(WEB_DIST, 'index.html')) headers['cache-control'] = 'no-cache';
      return new Response(fs.readFileSync(file), { headers });
    } catch (error) {
      return new Response(`Bad request: ${error.message}`, { status: 400 });
    }
  });
}

function createWindowOptions() {
  return {
    preload: path.join(__dirname, 'preload.cjs'),
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true
  };
}

function guardWindowNavigation(window) {
  window.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('app://desktop/')) event.preventDefault();
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
}

function isTrustedEvent(event) {
  try {
    const url = event.senderFrame?.url || event.sender.getURL();
    return typeof url === 'string' && url.startsWith('app://desktop/');
  } catch {
    return false;
  }
}

function assertTrustedEvent(event) {
  if (!isTrustedEvent(event)) throw new Error('Untrusted frame');
}

function showMainWindow() {
  if (!mainWindow) {
    createMainWindow(primaryState()?.plugin.workbench?.route || '#/capture');
  }
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function createMainWindow(route = '#/capture') {
  const workArea = screen.getPrimaryDisplay().workArea;
  const size = fitSize({ width: 1120, height: 760, minWidth: 780, minHeight: 420 }, workArea);
  const icon = path.join(WEB_DIST, 'icons', 'icon-192.png');
  const showOnLaunch = !process.argv.includes('--hidden');
  const window = new BrowserWindow({
    width: size.width,
    height: size.height,
    minWidth: Math.min(780, size.width),
    minHeight: Math.min(420, size.height),
    show: showOnLaunch,
    title: '技术英语生词本',
    backgroundColor: '#0b1120',
    icon: fs.existsSync(icon) ? icon : undefined,
    webPreferences: createWindowOptions()
  });

  window.on('close', (event) => {
    if (isQuitting || !tray) return;
    event.preventDefault();
    window.hide();
    if (!hasShownTrayHint) {
      hasShownTrayHint = true;
      try {
        tray.displayBalloon({
          iconType: 'info',
          title: '仍在托盘运行',
          content: '点击托盘图标打开工作台；右键托盘菜单可以退出。'
        });
      } catch {
        /* tray hints are best effort */
      }
    }
  });
  window.on('closed', () => {
    if (mainWindow === window) {
      mainWindow = null;
      mainReady = Promise.resolve();
    }
  });
  guardWindowNavigation(window);

  mainWindow = window;
  mainReady = new Promise((resolve) => {
    window.webContents.once('did-finish-load', resolve);
    window.webContents.once('did-fail-load', resolve);
  });
  window.loadURL(`app://desktop/index.html${route}`).catch((error) => {
    console.error('[main] load failed', error);
  });
  return window;
}

function surfaceTitle(plugin, surfaceId) {
  const spec = plugin.surfaces?.[surfaceId];
  if (spec?.title) return `${spec.title} - ${plugin.name}`;
  const command = Object.values(plugin.commands || {}).find((entry) => entry.surface === surfaceId);
  return command ? `${command.label} - ${plugin.name}` : `${surfaceId} - ${plugin.name}`;
}

function createSurfaceWindow(state, surfaceId) {
  const spec = state.plugin.surfaces?.[surfaceId];
  if (!spec) return null;
  const key = commandId(state.plugin.id, `surface:${surfaceId}`);
  if (surfaceWindows.has(key)) return surfaceWindows.get(key);

  const initialSize = fitSize(spec, screen.getPrimaryDisplay().workArea);
  const window = new BrowserWindow({
    width: initialSize.width,
    height: initialSize.height,
    minWidth: Math.min(spec.minWidth || 360, initialSize.width),
    minHeight: Math.min(spec.minHeight || 320, initialSize.height),
    show: false,
    frame: spec.frame !== false ? true : false,
    alwaysOnTop: spec.alwaysOnTop !== false,
    skipTaskbar: spec.skipTaskbar !== false,
    resizable: spec.resizable !== false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    backgroundColor: '#0b1120',
    title: surfaceTitle(state.plugin, surfaceId),
    webPreferences: createWindowOptions()
  });
  window.setMenu(null);

  let resolveReady;
  const ready = new Promise((resolve) => {
    resolveReady = resolve;
  });
  window.webContents.once('did-finish-load', resolveReady);
  window.webContents.once('did-fail-load', resolveReady);
  guardWindowNavigation(window);
  window.on('close', (event) => {
    if (isQuitting) return;
    event.preventDefault();
    window.hide();
    if (surfaceId === 'widget') {
      settings.update({ widget: { visible: false } });
      refreshTray();
    }
  });
  window.on('closed', () => {
    surfaceWindows.delete(key);
    state.surfaces.delete(surfaceId);
  });
  if (surfaceId === 'widget') {
    window.on('moved', () => {
      if (window.isDestroyed()) return;
      const [x, y] = window.getPosition();
      settings.update({ widget: { bounds: { x, y } } });
    });
  }

  const entry = { key, pluginId: state.plugin.id, surfaceId, window, ready, spec };
  surfaceWindows.set(key, entry);
  state.surfaces.set(surfaceId, entry);
  const route = spec.route || '';
  window
    .loadURL(`app://desktop/index.html?surface=${encodeURIComponent(surfaceId)}${route}`)
    .catch((error) => {
      console.error('[main] surface load failed', surfaceId, error);
      resolveReady();
    });
  return entry;
}

function precreateSurfaceWindows() {
  for (const state of pluginStates.values()) {
    for (const surfaceId of Object.keys(state.plugin.surfaces || {})) {
      createSurfaceWindow(state, surfaceId);
    }
  }
}

function readClipboardForSurface(surfaceId) {
  if (surfaceId !== 'capture') return undefined;
  if (isE2E) return process.env.EL_E2E_CLIPBOARD || '';
  try {
    return clipboard.readText();
  } catch {
    return '';
  }
}

async function showSurface(state, surfaceId, { toggle = false, focus = true } = {}) {
  const spec = state.plugin.surfaces?.[surfaceId];
  if (!spec) return false;
  const entry = state.surfaces.get(surfaceId) || createSurfaceWindow(state, surfaceId);
  if (!entry) return false;

  if (toggle && entry.window.isVisible()) {
    entry.window.hide();
    if (surfaceId === 'widget') {
      settings.update({ widget: { visible: false } });
      refreshTray();
    }
    return true;
  }

  await entry.ready;
  if (entry.window.isDestroyed()) return false;

  const savedBounds = surfaceId === 'widget' ? settings.get().widget.bounds : null;
  const display = savedBounds
    ? screen.getDisplayMatching({ x: savedBounds.x, y: savedBounds.y, width: 1, height: 1 })
    : screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const size = fitSize(spec, display.workArea);
  const maxX = display.workArea.x + Math.max(0, display.workArea.width - size.width);
  const maxY = display.workArea.y + Math.max(0, display.workArea.height - size.height);
  let position;
  if (surfaceId === 'widget') {
    if (savedBounds) {
      position = {
        x: Math.min(Math.max(savedBounds.x, display.workArea.x), maxX),
        y: Math.min(Math.max(savedBounds.y, display.workArea.y), maxY)
      };
    } else {
      position = {
        x: Math.max(display.workArea.x, maxX - 24),
        y: Math.max(display.workArea.y, maxY - 24)
      };
    }
    entry.window.setAlwaysOnTop(Boolean(settings.get().widget.pinned));
  } else {
    position = topCenter(display.workArea, size.width, size.height, 24);
  }
  entry.window.setMinimumSize(
    Math.min(spec.minWidth || 360, size.width),
    Math.min(spec.minHeight || 320, size.height)
  );
  entry.window.setBounds({ x: position.x, y: position.y, width: size.width, height: size.height });
  if (entry.window.isMinimized()) entry.window.restore();
  if (focus) {
    entry.window.show();
    entry.window.focus();
  } else {
    entry.window.showInactive();
  }
  entry.window.webContents.send('host:surface-shown', {
    surface: surfaceId,
    clipboard: readClipboardForSurface(surfaceId)
  });
  return true;
}

function setWidgetVisible(visible) {
  settings.update({ widget: { visible: Boolean(visible) } });
  applyWidgetSettings();
  refreshTray();
}

function applyWidgetSettings({ allowShow = true } = {}) {
  const state = primaryState();
  if (!state?.plugin.surfaces?.widget) return;
  const widget = settings.get().widget;
  const entry = state.surfaces.get('widget') || createSurfaceWindow(state, 'widget');
  if (!entry || entry.window.isDestroyed()) return;
  entry.window.setAlwaysOnTop(Boolean(widget.pinned));
  if (!widget.visible) {
    if (entry.window.isVisible()) entry.window.hide();
    return;
  }
  if (!allowShow) return;
  if (!state.service || state.serviceError) return;
  if (state.plugin.setup && !settings.isSetupComplete(state.plugin.id)) return;
  if (!entry.window.isVisible()) {
    void showSurface(state, 'widget', { toggle: false, focus: false });
  }
}

function toggleWidget() {
  setWidgetVisible(!settings.get().widget.visible);
}

function triggerCommand(state, name, { toggle = false } = {}) {
  if (!state) return;
  const command = state.plugin.commands?.[name];
  if (!command) return;
  if (command.surface) {
    void showSurface(state, command.surface, { toggle });
  }
}

function surfaceForSender(sender) {
  const senderWindow = BrowserWindow.fromWebContents(sender);
  if (!senderWindow) return null;
  for (const entry of surfaceWindows.values()) {
    if (entry.window === senderWindow) return entry;
  }
  return null;
}

function applyAutoStart(enabled) {
  if (!app.isPackaged) return false;
  try {
    app.setLoginItemSettings({ openAtLogin: Boolean(enabled), args: ['--hidden'] });
    return true;
  } catch {
    return false;
  }
}

function refreshTray() {
  if (!tray) return;
  const primary = primaryState();
  if (!primary) return;
  const commands = Object.entries(primary.plugin.commands || {}).map(([name, command]) => {
    const id = commandId(primary.plugin.id, name);
    return {
      name,
      label: command.label || name,
      hotkey: settings.getHotkey(id, command.hotkey)
    };
  });
  const template = buildMenuTemplate({
    plugin: primary.plugin,
    commands,
    status: `今日待复习 ${primary.badge.dueTotal} · 新词额度 ${primary.badge.newAllowance}`,
    autoStart: settings.get().autoStart,
    autoStartSupported: app.isPackaged,
    widgetVisible: settings.get().widget.visible,
    actions: {
      triggerCommand: (name) => triggerCommand(primary, name, { toggle: false }),
      openWorkbench: () => showMainWindow(),
      toggleWidget: () => toggleWidget(),
      toggleAutoStart: () => {
        const next = !settings.get().autoStart;
        settings.update({ autoStart: next });
        applyAutoStart(next);
        refreshTray();
      },
      quit: () => {
        isQuitting = true;
        app.quit();
      }
    }
  });
  tray.setToolTip(trayTooltip(primary.plugin, primary.badge));
  tray.setContextMenu(Menu.buildFromTemplate(template));
}

function createTray() {
  const icon = trayImage(nativeImage, trayIconPath(WEB_DIST));
  if (icon.isEmpty()) {
    console.error('[main] tray icon is missing; close-to-tray disabled');
    return;
  }
  tray = new Tray(icon);
  tray.on('click', () => showMainWindow());
  tray.on('double-click', () => showMainWindow());
  refreshTray();
}

function checkReminder() {
  if (isE2E) return;
  const primary = primaryState();
  if (!primary) return;
  const current = settings.get();
  const { enabled, time, lastSentDate } = current.reminder;
  if (
    !shouldRemind({
      enabled,
      now: new Date(),
      time,
      lastSentDate,
      dueTotal: primary.badge.dueTotal,
      newAllowance: primary.badge.newAllowance
    })
  ) {
    return;
  }
  settings.update({
    reminder: { enabled, time, lastSentDate: localDateKey(new Date()) }
  });
  const title = '技术英语生词本';
  const body = `今日待复习 ${primary.badge.dueTotal} 个，另有 ${primary.badge.newAllowance} 个新词额度。`;
  if (Notification.isSupported()) {
    const notification = new Notification({ title, body, silent: false });
    notification.on('click', () => {
      const surface = primary.plugin.reminder?.surface || 'review';
      if (primary.plugin.surfaces?.[surface]) {
        void showSurface(primary, surface, { toggle: false });
      } else {
        showMainWindow();
      }
    });
    notification.show();
  } else if (tray) {
    tray.displayBalloon({ iconType: 'info', title, content: body });
  }
}

function startReminderTimer() {
  if (reminderTimer) return;
  reminderTimer = setInterval(checkReminder, 30000);
  checkReminder();
}

function applyHotkeys(nextHotkeys) {
  const entries = commandEntries().map((entry) => {
    const value = Object.prototype.hasOwnProperty.call(nextHotkeys, entry.id)
      ? String(nextHotkeys[entry.id] ?? '')
      : entry.hotkey;
    return { ...entry, value, old: entry.hotkey };
  });
  const errors = {};
  const seen = new Map();

  for (const entry of entries) {
    const validation = validateAccelerator(entry.value);
    if (!validation.ok) {
      errors[entry.id] = validation.error || '快捷键格式无效';
      continue;
    }
    if (entry.value) {
      if (seen.has(entry.value)) {
        errors[entry.id] = '与其他命令的快捷键冲突';
        const previous = seen.get(entry.value);
        if (previous && !errors[previous]) errors[previous] = '与其他命令的快捷键冲突';
      } else {
        seen.set(entry.value, entry.id);
      }
    }
  }

  if (Object.keys(errors).length) {
    hotkeyErrors.clear();
    for (const [id, message] of Object.entries(errors)) hotkeyErrors.set(id, message);
    return { ok: false, errors };
  }

  if (!isE2E) {
    for (const entry of entries) {
      if (!entry.old) continue;
      try {
        globalShortcut.unregister(entry.old);
      } catch {
        /* ignore */
      }
    }
    const registered = [];
    for (const entry of entries) {
      if (!entry.value) continue;
      const state = pluginStates.get(entry.pluginId);
      try {
        const ok = globalShortcut.register(entry.value, () => {
          triggerCommand(state, entry.name, { toggle: true });
        });
        if (!ok) {
          errors[entry.id] = '快捷键已被其他程序占用';
          break;
        }
        registered.push(entry);
      } catch {
        errors[entry.id] = '快捷键格式无效';
        break;
      }
    }
    if (Object.keys(errors).length) {
      for (const entry of registered) {
        try {
          globalShortcut.unregister(entry.value);
        } catch {
          /* ignore */
        }
      }
      for (const entry of entries) {
        if (!entry.old) continue;
        const state = pluginStates.get(entry.pluginId);
        try {
          globalShortcut.register(entry.old, () => {
            triggerCommand(state, entry.name, { toggle: true });
          });
        } catch {
          /* restore is best effort */
        }
      }
      hotkeyErrors.clear();
      for (const [id, message] of Object.entries(errors)) hotkeyErrors.set(id, message);
      return { ok: false, errors };
    }
  }

  settings.update({
    hotkeys: Object.fromEntries(entries.map((entry) => [entry.id, entry.value]))
  });
  hotkeyErrors.clear();
  refreshTray();
  return { ok: true, errors: {} };
}

function updateSettings(patch = {}) {
  const errors = {};
  if (patch.hotkeys && typeof patch.hotkeys === 'object') {
    const result = applyHotkeys(patch.hotkeys);
    if (!result.ok) errors.commands = result.errors;
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'autoStart')) {
    const desired = Boolean(patch.autoStart);
    if (desired && !app.isPackaged) {
      errors.autoStart = '打包版才能设置开机自启';
    } else {
      settings.update({ autoStart: desired });
      applyAutoStart(desired);
    }
  }
  if (patch.reminder && typeof patch.reminder === 'object') {
    const current = settings.get().reminder;
    const enabled =
      patch.reminder.enabled !== undefined ? Boolean(patch.reminder.enabled) : current.enabled;
    const time =
      typeof patch.reminder.time === 'string' ? patch.reminder.time : current.time;
    if (!/^\d{2}:\d{2}$/.test(time) || Number(time.slice(0, 2)) > 23 || Number(time.slice(3, 5)) > 59) {
      errors.reminder = '提醒时间格式应为 HH:mm';
    } else {
      settings.update({ reminder: { enabled, time } });
    }
  }
  if (patch.widget && typeof patch.widget === 'object') {
    const current = settings.get().widget;
    settings.update({
      widget: {
        visible: patch.widget.visible !== undefined ? Boolean(patch.widget.visible) : current.visible,
        pinned: patch.widget.pinned !== undefined ? Boolean(patch.widget.pinned) : current.pinned
      }
    });
    applyWidgetSettings();
  }
  refreshTray();
  return { ok: Object.keys(errors).length === 0, settings: getSettingsView(), errors };
}

function registerHotkeys() {
  if (isE2E) return;
  for (const entry of commandEntries()) {
    hotkeyErrors.delete(entry.id);
    if (!entry.hotkey) continue;
    const validation = validateAccelerator(entry.hotkey);
    if (!validation.ok) {
      hotkeyErrors.set(entry.id, validation.error || '快捷键格式无效');
      continue;
    }
    const state = pluginStates.get(entry.pluginId);
    try {
      const registered = globalShortcut.register(entry.hotkey, () => {
        triggerCommand(state, entry.name, { toggle: true });
      });
      if (!registered) hotkeyErrors.set(entry.id, '快捷键已被其他程序占用');
    } catch {
      hotkeyErrors.set(entry.id, '快捷键格式无效');
    }
  }
}

function registerIpc() {
  ipcMain.on('host:get-api-base', (event) => {
    if (!isTrustedEvent(event)) {
      event.returnValue = '';
      return;
    }
    const state = primaryState();
    event.returnValue = state?.service?.baseUrl || '';
  });
  ipcMain.on('host:get-auth-token', (event) => {
    event.returnValue = isTrustedEvent(event) ? authToken : '';
  });
  ipcMain.on('host:is-e2e', (event) => {
    event.returnValue = isTrustedEvent(event) ? isE2E : false;
  });
  ipcMain.on('host:e2e-quit', (event) => {
    if (isTrustedEvent(event)) app.quit();
  });
  ipcMain.on('host:e2e-close-main', (event) => {
    if (isTrustedEvent(event)) mainWindow?.close();
  });
  ipcMain.on('host:e2e-state', (event) => {
    if (!isTrustedEvent(event)) {
      event.returnValue = { mainVisible: false, surfaces: {} };
      return;
    }
    const surfaces = {};
    for (const entry of surfaceWindows.values()) {
      surfaces[entry.surfaceId] = !entry.window.isDestroyed() && entry.window.isVisible();
    }
    event.returnValue = {
      mainVisible: Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()),
      surfaces
    };
  });

  ipcMain.handle('host:get-settings', (event) => {
    assertTrustedEvent(event);
    return getSettingsView();
  });
  ipcMain.handle('host:update-settings', (event, patch) => {
    assertTrustedEvent(event);
    return updateSettings(patch || {});
  });
  ipcMain.handle('host:get-service-status', (event) => {
    assertTrustedEvent(event);
    return getServiceStatus();
  });
  ipcMain.handle('host:restart-service', async (event) => {
    assertTrustedEvent(event);
    const state = primaryState();
    if (!state) return { ok: false, error: '没有可用的学习插件' };
    await stopServiceFor(state);
    try {
      await launchServiceFor(state);
      precreateSurfaceWindows();
      applyWidgetSettings();
    } catch {
      /* friendly error was recorded on state.serviceError */
    }
    return getServiceStatus();
  });
  ipcMain.handle('host:open-surface', async (event, surfaceId) => {
    assertTrustedEvent(event);
    for (const state of pluginStates.values()) {
      if (state.plugin.surfaces?.[surfaceId]) return showSurface(state, surfaceId, { toggle: false });
    }
    return false;
  });
  ipcMain.on('host:hide-surface', (event) => {
    if (!isTrustedEvent(event)) return;
    const entry = surfaceForSender(event.sender);
    if (!entry) return;
    entry.window.hide();
    if (entry.surfaceId === 'widget') {
      settings.update({ widget: { visible: false } });
      refreshTray();
    }
  });
  ipcMain.handle('host:open-workbench', async (event, route) => {
    assertTrustedEvent(event);
    const entry = surfaceForSender(event.sender);
    if (entry) entry.window.hide();
    showMainWindow();
    if (mainWindow) {
      if (mainWindow.webContents.isLoading()) await mainReady;
      if (typeof route === 'string' && route) {
        mainWindow.webContents.send('host:navigate', route);
      }
    }
    return true;
  });
  ipcMain.on('host:set-badge', (event, payload) => {
    if (!isTrustedEvent(event)) return;
    if (!payload || typeof payload !== 'object') return;
    const state = pluginStates.get(payload.pluginId) || primaryState();
    if (!state) return;
    state.badge = {
      dueTotal: Math.max(0, Number(payload.dueTotal) || 0),
      newAllowance: Math.max(0, Number(payload.newAllowance) || 0)
    };
    refreshTray();
    const widgetEntry = state.surfaces.get('widget');
    if (widgetEntry && !widgetEntry.window.isDestroyed()) {
      widgetEntry.window.webContents.send('host:badge', state.badge);
    }
  });

  ipcMain.handle('host:get-data-info', (event) => {
    assertTrustedEvent(event);
    return getDataInfo();
  });
  ipcMain.handle('host:choose-legacy-folder', async (event) => {
    assertTrustedEvent(event);
    const options = {
      title: '选择旧数据文件夹（server/data）',
      properties: ['openDirectory']
    };
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, options)
      : await dialog.showOpenDialog(options);
    return result.canceled ? null : result.filePaths[0] || null;
  });
  ipcMain.handle('host:import-data', async (event, options) => {
    assertTrustedEvent(event);
    return importLegacyData(options || {});
  });
  ipcMain.handle('host:complete-setup', async (event, pluginId) => {
    assertTrustedEvent(event);
    return completeSetup(pluginId);
  });
  ipcMain.handle('host:open-data-dir', async (event) => {
    assertTrustedEvent(event);
    const state = primaryState();
    if (!state) return false;
    const error = await shell.openPath(dataDirFor(state.plugin));
    return error === '';
  });
}

async function launchServiceFor(state) {
  const plugin = state.plugin;
  const logFile = path.join(LOG_DIR, `server-${plugin.id}.log`);
  state.serviceError = null;
  try {
    state.service = await startService({
      plugin,
      context: serviceContextFor(plugin),
      logFile
    });
  } catch (error) {
    state.serviceError = friendlyServiceError(error, logFile);
    console.error(`[main] plugin ${plugin.id} service failed`, error);
    fs.mkdirSync(LOG_DIR, { recursive: true });
    fs.appendFileSync(
      logFile,
      `\n[host] service start failed: ${error.stack || error.message}\n`,
      'utf8'
    );
    throw error;
  }
}

async function startPluginServices() {
  for (const state of pluginStates.values()) {
    if (!state.plugin.service) continue;
    try {
      await launchServiceFor(state);
    } catch {
      /* error already recorded on state.serviceError */
    }
  }
}

async function stopServiceFor(state) {
  if (!state.service) return;
  try {
    await state.service.stop();
  } catch {
    /* best effort */
  }
  state.service = null;
}

async function stopPluginServices() {
  for (const state of pluginStates.values()) {
    if (state.service) {
      try {
        state.service.child.kill();
      } catch {
        /* best effort */
      }
    }
  }
}

function createSplashWindow() {
  if (process.argv.includes('--hidden')) return;
  const workArea = screen.getPrimaryDisplay().workArea;
  const width = Math.min(440, Math.max(320, workArea.width - 32));
  const height = Math.min(220, Math.max(180, workArea.height - 32));
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
    html,body{margin:0;height:100%;background:#0b1120;color:#e8eef8;font-family:"Segoe UI","Microsoft YaHei UI",sans-serif;display:flex;align-items:center;justify-content:center}
    main{text-align:center;padding:24px}.dot{width:10px;height:10px;border-radius:50%;background:#38bdf8;display:inline-block;margin-right:10px;animation:pulse 1s infinite alternate}
    @keyframes pulse{from{opacity:.35}to{opacity:1}}h1{font-size:18px;margin:0 0 8px;font-weight:600}p{font-size:13px;color:#8b9bb4;margin:0}
  </style></head><body><main><h1><span class="dot"></span>技术英语生词本</h1><p>正在启动本地服务…</p></main></body></html>`;
  splashWindow = new BrowserWindow({
    width,
    height,
    frame: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    show: true,
    backgroundColor: '#0b1120',
    title: '技术英语生词本',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  splashWindow.on('closed', () => {
    splashWindow = null;
  });
  splashWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`).catch(() => undefined);
}

function closeSplashWindow() {
  if (!splashWindow) return;
  const current = splashWindow;
  splashWindow = null;
  if (!current.isDestroyed()) current.close();
}

async function importLegacyData({ sourceDir, replace } = {}) {
  const state = primaryState();
  if (!state) throw new Error('没有可用的学习插件');
  const plugin = state.plugin;
  const legacy = legacyInfoFor(plugin);
  const source = sourceDir ? path.resolve(sourceDir) : legacy.path;
  if (!source) throw new Error('请先选择旧数据文件夹');
  const target = dataDirFor(plugin);
  const entries = plugin.data?.copyEntries || [];
  const marker = markerFor(plugin);
  const wasRunning = Boolean(state.service);

  if (state.service) await stopServiceFor(state);
  try {
    const result = await dataStore.importData({
      sourceDir: source,
      targetDir: target,
      entries,
      marker,
      replace: Boolean(replace),
      backupRoot: path.join(USER_DATA_DIR, 'backups')
    });
    await launchServiceFor(state);
    precreateSurfaceWindows();
    return { ...getDataInfo(), backupDir: result.backupDir || null };
  } catch (error) {
    if (wasRunning) {
      try {
        await launchServiceFor(state);
      } catch {
        /* the recovery page will show the original import error */
      }
    }
    throw error;
  }
}

function completeSetup(pluginId) {
  const state = pluginStates.get(pluginId) || primaryState();
  if (!state) throw new Error('插件不存在');
  const dataDir = dataDirFor(state.plugin);
  const marker = markerFor(state.plugin);
  if (!dataStore.isInitialized(dataDir, marker)) {
    dataStore.writeMarker(dataDir, marker, { setupCompletedAt: new Date().toISOString() });
  }
  settings.markSetupComplete(state.plugin.id);
  precreateSurfaceWindows();
  applyWidgetSettings();
  return true;
}

async function initialize() {
  registerAppProtocol();
  registerIpc();
  createSplashWindow();
  await startPluginServices();
  const primary = primaryState();
  createMainWindow(initialRouteFor());
  if (primary && primary.service && !primary.serviceError) {
    precreateSurfaceWindows();
  }
  createTray();
  registerHotkeys();
  startReminderTimer();
  if (settings.get().autoStart) applyAutoStart(true);
  closeSplashWindow();
  applyWidgetSettings();
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showMainWindow();
  });

  app.whenReady().then(initialize);

  app.on('before-quit', () => {
    isQuitting = true;
  });

  app.on('will-quit', () => {
    if (reminderTimer) {
      clearInterval(reminderTimer);
      reminderTimer = null;
    }
    globalShortcut.unregisterAll();
    if (tray) {
      tray.destroy();
      tray = null;
    }
    void stopPluginServices();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !tray) app.quit();
  });

  app.on('activate', () => {
    showMainWindow();
  });
}
