import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import {
  api,
  appState,
  closeApp,
  launchApp,
  pageForSurface,
  waitFor,
  workspaceTemp
} from './helpers.mjs';

test('host loads workbench with desktop token against a healthy local service', async () => {
  const userDataDir = workspaceTemp('host-');
  const handle = await launchApp({ userDataDir, skipSetup: true });
  try {
    const { main } = handle;
    await main.getByText('收录生词', { exact: true }).waitFor({ state: 'visible', timeout: 15000 });
    const info = await main.evaluate(() => ({
      base: window.desktop.getApiBase(),
      token: window.desktop.getAuthToken()
    }));
    assert.match(info.base, /^http:\/\/127\.0\.0\.1:\d+$/);
    assert.ok(info.token.length >= 32);
    const health = await (await fetch(info.base + '/api/health')).json();
    assert.equal(health.ok, true);
    assert.equal(await main.getByText('登录', { exact: true }).count(), 0);
    const before = main.url();
    await main.evaluate(() => {
      window.location.href = 'https://example.com/';
    }).catch(() => undefined);
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.equal(main.url(), before);
  } finally {
    await closeApp(handle);
    await fs.rm(userDataDir, { recursive: true, force: true });
  }
});

test('workbench tabs come from the plugin and word deep link opens the detail modal', async () => {
  const userDataDir = workspaceTemp('deeplink-');
  const handle = await launchApp({ userDataDir, skipSetup: true });
  try {
    const { main } = handle;
    await main.getByText('收录生词', { exact: true }).waitFor({ state: 'visible', timeout: 15000 });
    for (const label of ['收录', '复习', '词库', '统计', '设置']) {
      await main.locator('.sidebar .navitem', { hasText: label }).waitFor();
    }
    const created = await api(main, 'POST', '/api/words', { text: 'register', lookup: false });
    await main.evaluate((id) => {
      window.location.hash = `#/words?word=${id}`;
    }, created.body.item.id);
    await main.getByText('拼写（改完会自动用新拼写重新查询）').waitFor({ timeout: 5000 });
  } finally {
    await closeApp(handle);
    await fs.rm(userDataDir, { recursive: true, force: true });
  }
});

test('host pre-creates surfaces, sends clipboard on capture show, hides it, and closes main to tray', async () => {
  const userDataDir = workspaceTemp('shell-');
  const handle = await launchApp({ userDataDir, skipSetup: true, clipboard: 'power cycle' });
  try {
    const { main } = handle;
    await main.getByText('收录生词', { exact: true }).waitFor({ state: 'visible', timeout: 15000 });
    const capture = await pageForSurface(handle, 'capture');
    await capture.waitForLoadState('domcontentloaded');
    await capture.evaluate(() => {
      window.__shown = [];
      window.desktop.onSurfaceShown((event) => window.__shown.push(event));
    });

    await main.evaluate(() => window.desktop.openSurface('capture'));
    await capture.waitForFunction(() => window.__shown.length > 0);
    const shown = await capture.evaluate(() => window.__shown[0]);
    assert.equal(shown.surface, 'capture');
    assert.equal(shown.clipboard, 'power cycle');
    assert.equal((await appState(main)).surfaces.capture, true);

    await capture.evaluate(() => window.desktop.hideSurface());
    await waitFor(async () => (await appState(main)).surfaces.capture === false, 3000);

    const settings = await main.evaluate(() => window.desktop.getSettings());
    assert.ok(settings.commands.some((command) => command.hotkey === 'Control+Alt+E'));
    assert.ok(settings.dataDir.endsWith('data'));

    await main.evaluate(() => window.desktop.__e2e.closeMain());
    await waitFor(async () => (await appState(main)).mainVisible === false, 3000);

    await main.evaluate(() => window.desktop.openWorkbench('#/words'));
    await waitFor(async () => (await appState(main)).mainVisible === true, 3000);
    await waitFor(async () => (await main.evaluate(() => window.location.hash)) === '#/words', 3000);
  } finally {
    await closeApp(handle);
    await fs.rm(userDataDir, { recursive: true, force: true });
  }
});
