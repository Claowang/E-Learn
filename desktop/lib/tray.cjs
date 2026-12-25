'use strict';

const path = require('node:path');
const { displayHotkey } = require('./hotkeys.cjs');

function trayImage(nativeImage, iconPath) {
  const source = nativeImage.createFromPath(iconPath);
  if (source.isEmpty()) return source;
  return source.resize({ width: 16, height: 16 });
}

function buildMenuTemplate({
  plugin,
  commands,
  status,
  autoStart,
  autoStartSupported,
  widgetVisible,
  actions
}) {
  const template = [
    { label: status, enabled: false },
    { type: 'separator' }
  ];

  for (const command of commands) {
    template.push({
      label: `${command.label}${command.hotkey ? ` (${displayHotkey(command.hotkey)})` : ''}`,
      click: () => actions.triggerCommand(command.name)
    });
  }

  template.push(
    {
      label: '显示桌面小组件',
      type: 'checkbox',
      checked: Boolean(widgetVisible),
      click: actions.toggleWidget
    },
    { label: plugin.tray?.workbenchLabel || '打开工作台', click: actions.openWorkbench },
    { type: 'separator' },
    {
      label: autoStartSupported ? '开机自启' : '开机自启（打包版可用）',
      type: 'checkbox',
      checked: Boolean(autoStart),
      enabled: Boolean(autoStartSupported),
      click: actions.toggleAutoStart
    },
    { type: 'separator' },
    { label: '退出', click: actions.quit }
  );
  return template;
}

function trayTooltip(plugin, badge) {
  return `${plugin.name} · 待复习 ${badge.dueTotal} · 新词额度 ${badge.newAllowance}`;
}

function trayIconPath(webDist) {
  return path.join(webDist, 'icons', 'icon-192.png');
}

module.exports = { trayImage, buildMenuTemplate, trayTooltip, trayIconPath };
