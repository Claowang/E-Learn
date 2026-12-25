'use strict';

const MODIFIERS = new Set([
  'Command',
  'Cmd',
  'Control',
  'Ctrl',
  'CommandOrControl',
  'CmdOrCtrl',
  'Alt',
  'Option',
  'AltGr',
  'Shift',
  'Super',
  'Meta'
]);

const NAMED_KEYS = new Set([
  'Plus',
  'Space',
  'Tab',
  'Capslock',
  'Numlock',
  'Scrolllock',
  'Backspace',
  'Delete',
  'Insert',
  'Return',
  'Enter',
  'Up',
  'Down',
  'Left',
  'Right',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Escape',
  'Esc',
  'PrintScreen',
  'VolumeUp',
  'VolumeDown',
  'VolumeMute',
  'MediaNextTrack',
  'MediaPreviousTrack',
  'MediaStop',
  'MediaPlayPause'
]);

function isKeyName(key) {
  if (!key) return false;
  if (/^[A-Za-z0-9]$/.test(key)) return true;
  if (/^F([1-9]|1[0-9]|2[0-4])$/.test(key)) return true;
  if (NAMED_KEYS.has(key)) return true;
  if (/^[`\-=\[\]\\;',./]$/.test(key)) return true;
  return false;
}

function validateAccelerator(value) {
  if (value === '' || value === null || value === undefined) return { ok: true };
  if (typeof value !== 'string') return { ok: false, error: '快捷键必须是字符串' };
  const parts = value.split('+').map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2) return { ok: false, error: '快捷键至少需要一个修饰键和一个按键' };
  const key = parts[parts.length - 1];
  const modifiers = parts.slice(0, -1);
  if (!modifiers.every((modifier) => MODIFIERS.has(modifier))) {
    return { ok: false, error: '包含无法识别的修饰键' };
  }
  if (!isKeyName(key)) return { ok: false, error: '包含无法识别的按键' };
  return { ok: true };
}

function displayHotkey(value) {
  if (!value) return '未设置';
  return value
    .replace(/\bCommandOrControl\b/g, 'Ctrl')
    .replace(/\bCmdOrCtrl\b/g, 'Ctrl')
    .replace(/\bControl\b/g, 'Ctrl')
    .replace(/\bOption\b/g, 'Alt');
}

module.exports = { validateAccelerator, displayHotkey };
