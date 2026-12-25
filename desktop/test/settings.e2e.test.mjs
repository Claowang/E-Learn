import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import {
  appState,
  closeApp,
  launchApp,
  waitFor,
  workspaceTemp
} from './helpers.mjs';

test('desktop settings hide server/login controls and persist valid hotkey and reminder changes', async () => {
  const userDataDir = workspaceTemp('settings-');
  const handle = await launchApp({ userDataDir, skipSetup: true });
  try {
    const { main } = handle;
    await main.getByText('收录生词', { exact: true }).waitFor({ state: 'visible', timeout: 15000 });
    await main.locator('.sidebar .navitem', { hasText: '设置' }).click();
    await main.getByText('桌面插件', { exact: true }).waitFor({ timeout: 5000 });
    assert.equal(await main.getByText('账号与地址', { exact: true }).count(), 0);
    assert.equal(await main.getByRole('button', { name: '退出登录', exact: true }).count(), 0);

    const captureHotkey = main.getByLabel('快速收录快捷键');
    await captureHotkey.fill('NotAKey');
    await main.getByRole('button', { name: '保存桌面设置', exact: true }).click();
    await main.getByText('快捷键至少需要一个修饰键和一个按键').waitFor({ timeout: 5000 });
    const unchanged = await main.evaluate(() => window.desktop.getSettings());
    assert.equal(
      unchanged.commands.find((command) => command.label === '快速收录').hotkey,
      'Control+Alt+E'
    );

    await captureHotkey.fill('Control+Alt+Shift+E');
    await main.getByRole('button', { name: '保存桌面设置', exact: true }).click();
    await waitFor(
      async () => {
        const current = await main.evaluate(() => window.desktop.getSettings());
        return (
          current.commands.find((command) => command.label === '快速收录').hotkey ===
          'Control+Alt+Shift+E'
        );
      },
      5000
    );

    await main.getByLabel('启用每日提醒').check();
    await main.getByLabel('提醒时间').fill('21:30');
    await main.getByRole('button', { name: '保存桌面设置', exact: true }).click();
    await waitFor(
      async () => {
        const current = await main.evaluate(() => window.desktop.getSettings());
        return current.reminder.enabled === true && current.reminder.time === '21:30';
      },
      5000
    );
    const finalSettings = await main.evaluate(() => window.desktop.getSettings());
    assert.deepEqual(finalSettings.reminder, { enabled: true, time: '21:30' });

    await main.getByLabel('显示桌面小组件').check();
    await main.getByRole('button', { name: '保存桌面设置', exact: true }).click();
    await waitFor(async () => (await appState(main)).surfaces.widget === true, 5000);
    const withWidget = await main.evaluate(() => window.desktop.getSettings());
    assert.equal(withWidget.widget.visible, true);
  } finally {
    await closeApp(handle);
    await fs.rm(userDataDir, { recursive: true, force: true });
  }
});
