import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { fitSize, topCenter } = require('../lib/layout.cjs');
const { SettingsStore } = require('../lib/settings.cjs');
const { validateAccelerator } = require('../lib/hotkeys.cjs');

test('fitSize keeps windows inside 1366x768 at 150% (911x485 work area)', () => {
  assert.deepEqual(
    fitSize({ width: 1120, height: 760, minWidth: 780, minHeight: 420 }, { x: 0, y: 0, width: 911, height: 485 }),
    { width: 895, height: 469 }
  );
  assert.deepEqual(
    fitSize({ width: 480, height: 600, minWidth: 360, minHeight: 320 }, { x: 0, y: 0, width: 911, height: 485 }),
    { width: 480, height: 469 }
  );
});

test('topCenter centers a surface on the cursor display with 24px top margin', () => {
  assert.deepEqual(topCenter({ x: 1920, y: 0, width: 1920, height: 1040 }, 420, 600), {
    x: 2670,
    y: 24
  });
});

test('settings store persists completed setup and hotkey overrides', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'english-learn-settings-'));
  const file = path.join(dir, 'desktop-settings.json');
  try {
    const store = new SettingsStore(file);
    assert.deepEqual(store.get().widget, { visible: true, pinned: false, bounds: null });
    store.markSetupComplete('learning');
    store.setHotkey('learning:capture', 'Control+Alt+Shift+E');
    store.update({ reminder: { enabled: true, time: '21:30' } });
    store.update({ widget: { visible: false, pinned: true, bounds: { x: 120, y: 80 } } });
    const reread = new SettingsStore(file);
    assert.equal(reread.isSetupComplete('learning'), true);
    assert.equal(reread.getHotkey('learning:capture', 'Control+Alt+E'), 'Control+Alt+Shift+E');
    assert.deepEqual(reread.get().reminder, { enabled: true, time: '21:30', lastSentDate: '' });
    assert.deepEqual(reread.get().widget, { visible: false, pinned: true, bounds: { x: 120, y: 80 } });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

const { shouldRemind } = require('../lib/reminders.cjs');

test('shouldRemind triggers once after time when reviews or new words are available', () => {
  const base = { enabled: true, time: '20:00', lastSentDate: '', dueTotal: 0, newAllowance: 0 };
  assert.equal(shouldRemind({ ...base, now: new Date(2026, 11, 21, 19, 59) }), false);
  assert.equal(shouldRemind({ ...base, now: new Date(2026, 11, 21, 20, 0), dueTotal: 1 }), true);
  assert.equal(shouldRemind({ ...base, now: new Date(2026, 11, 21, 21, 0), newAllowance: 2 }), true);
  assert.equal(
    shouldRemind({ ...base, now: new Date(2026, 11, 22, 9, 0), dueTotal: 1, lastSentDate: '2026-12-21' }),
    false
  );
  assert.equal(
    shouldRemind({ ...base, now: new Date(2026, 11, 22, 20, 0), dueTotal: 1, lastSentDate: '2026-12-21' }),
    true
  );
  assert.equal(shouldRemind({ ...base, now: new Date(2026, 11, 21, 20, 0) }), false);
  assert.equal(
    shouldRemind({ ...base, now: new Date(2026, 11, 21, 20, 0), dueTotal: 1, lastSentDate: '2026-12-21' }),
    false
  );
  assert.equal(shouldRemind({ ...base, now: new Date(2026, 11, 21, 20, 0), dueTotal: 1, enabled: false }), false);
});

test('hotkey validation rejects unknown keys and accepts Windows-style accelerators', () => {
  assert.equal(validateAccelerator('Control+Alt+Shift+E').ok, true);
  assert.equal(validateAccelerator('').ok, true);
  assert.equal(validateAccelerator('NotAKey').ok, false);
  assert.equal(validateAccelerator('Control+NotAKey').ok, false);
});
