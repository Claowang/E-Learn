import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import {
  appState,
  closeApp,
  launchApp,
  pageForSurface,
  waitFor,
  workspaceTemp
} from './helpers.mjs';

test('desktop widget shows live counts, opens capture, pins, and hides through its close button', async () => {
  const userDataDir = workspaceTemp('widget-');
  const handle = await launchApp({ userDataDir, skipSetup: true });
  try {
    const { main } = handle;
    await main.getByText('收录生词', { exact: true }).waitFor({ state: 'visible', timeout: 15000 });
    await main.evaluate(() => window.desktop.updateSettings({ widget: { visible: true } }));
    await waitFor(async () => (await appState(main)).surfaces.widget === true, 5000);

    const widget = await pageForSurface(handle, 'widget');
    await widget.getByText('技术英语生词本', { exact: true }).waitFor({ timeout: 5000 });
    await widget.getByText('待复习', { exact: true }).waitFor();
    await widget.getByText('今日新词额度', { exact: true }).waitFor();

    await main.evaluate(() => window.desktop.setBadge('learning', { dueTotal: 7, newAllowance: 4 }));
    await waitFor(async () => {
      const values = await widget.locator('.widget-stat strong').allTextContents();
      return values.join(',') === '7,4';
    }, 5000);

    await widget.getByRole('button', { name: '快速收录', exact: true }).click();
    await waitFor(async () => (await appState(main)).surfaces.capture === true, 5000);
    const capture = await pageForSurface(handle, 'capture');
    await capture.evaluate(() => window.desktop.hideSurface());
    await waitFor(async () => (await appState(main)).surfaces.capture === false, 5000);

    await widget.getByRole('button', { name: '置顶', exact: true }).click();
    await waitFor(async () => {
      const current = await main.evaluate(() => window.desktop.getSettings());
      return current.widget.pinned === true;
    }, 5000);
    await widget.getByRole('button', { name: '取消置顶', exact: true }).waitFor({ timeout: 5000 });

    await widget.getByRole('button', { name: '关闭浮窗', exact: true }).click();
    await waitFor(async () => (await appState(main)).surfaces.widget === false, 5000);
    const afterClose = await main.evaluate(() => window.desktop.getSettings());
    assert.equal(afterClose.widget.visible, false);

    await main.evaluate(() => window.desktop.updateSettings({ widget: { visible: true } }));
    await waitFor(async () => (await appState(main)).surfaces.widget === true, 5000);
  } finally {
    await closeApp(handle);
    await fs.rm(userDataDir, { recursive: true, force: true });
  }
});
