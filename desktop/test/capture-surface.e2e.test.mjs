import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { startMockLlm } from '../../server/test/helpers.js';
import {
  api,
  appState,
  closeApp,
  configureLlm,
  launchApp,
  pageForSurface,
  waitFor,
  workspaceTemp
} from './helpers.mjs';

test('capture surface prefills clipboard, saves before lookup, handles duplicates, and opens the workbench', async () => {
  const llm = await startMockLlm();
  const userDataDir = workspaceTemp('capture-surface-');
  const handle = await launchApp({ userDataDir, skipSetup: true, clipboard: 'register' });
  try {
    const { main } = handle;
    await main.getByText('收录生词', { exact: true }).waitFor({ state: 'visible', timeout: 15000 });
    await configureLlm(main, llm.baseUrl);
    const capture = await pageForSurface(handle, 'capture');
    await capture.getByText('快速收录', { exact: true }).waitFor({ timeout: 5000 });
    await main.evaluate(() => window.desktop.openSurface('capture'));
    await capture.waitForFunction(() => document.querySelector('#capture-input')?.value === 'register');
    assert.equal((await appState(main)).surfaces.capture, true);

    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    await capture.route('**/api/lookup', async (route) => {
      await gate;
      await route.continue();
    });
    await capture.getByRole('button', { name: '收录', exact: true }).click();
    await capture.locator('.banner', { hasText: '已收录' }).waitFor({ timeout: 1000 });
    release();
    await capture.getByText('register（示例释义）').first().waitFor({ timeout: 5000 });
    const first = await api(main, 'GET', '/api/words?search=register');
    assert.equal(first.body.total, 1);

    await capture.evaluate(() => window.desktop.hideSurface());
    await waitFor(async () => (await appState(main)).surfaces.capture === false, 3000);
    await main.evaluate(() => window.desktop.openSurface('capture'));
    await waitFor(async () => (await appState(main)).surfaces.capture === true, 3000);
    await capture.waitForFunction(() => document.querySelector('#capture-input')?.value === 'register');
    await capture.getByText('register（示例释义）').first().waitFor({ timeout: 5000 });

    await capture.locator('#capture-input').fill('register');
    await capture.getByRole('button', { name: '收录', exact: true }).click();
    await capture.getByText(/已在词库/).first().waitFor({ timeout: 5000 });
    const duplicate = await api(main, 'GET', '/api/words?search=register');
    assert.equal(duplicate.body.total, 1);
    assert.equal(duplicate.body.items[0].lookupCount, 2);

    const wordId = duplicate.body.items[0].id;
    await capture.getByRole('button', { name: '展开完整释义', exact: true }).click();
    await waitFor(async () => (await appState(main)).mainVisible === true, 3000);
    await waitFor(async () => (await appState(main)).surfaces.capture === false, 3000);
    await waitFor(async () => (await main.evaluate(() => window.location.hash)) === `#/words?word=${wordId}`, 3000);
    await main.getByText('拼写（改完会自动用新拼写重新查询）').waitFor({ timeout: 5000 });
  } finally {
    await handle.main.unroute('**/api/lookup').catch(() => undefined);
    await closeApp(handle);
    await llm.stop();
    await fs.rm(userDataDir, { recursive: true, force: true });
  }
});

test('capture surface supports query-only save, lookup failure retry, and Esc hide', async () => {
  const llm = await startMockLlm();
  const userDataDir = workspaceTemp('capture-retry-');
  const handle = await launchApp({ userDataDir, skipSetup: true, clipboard: 'power cycle' });
  try {
    const { main } = handle;
    await main.getByText('收录生词', { exact: true }).waitFor({ state: 'visible', timeout: 15000 });
    await configureLlm(main, llm.baseUrl);
    const capture = await pageForSurface(handle, 'capture');
    await capture.getByText('快速收录', { exact: true }).waitFor({ timeout: 5000 });
    await main.evaluate(() => window.desktop.openSurface('capture'));
    await capture.waitForFunction(() => document.querySelector('#capture-input')?.value === 'power cycle');

    await capture.getByRole('button', { name: '查词', exact: true }).click();
    await capture.getByText('未保存', { exact: true }).waitFor({ timeout: 5000 });
    await capture.getByRole('button', { name: '收录并保存', exact: true }).click();
    await capture.getByText('power cycle（示例释义）').first().waitFor({ timeout: 5000 });
    const saved = await api(main, 'GET', '/api/words?search=power%20cycle');
    assert.equal(saved.body.total, 1);

    await capture.route('**/api/lookup', (route) =>
      route.fulfill({
        status: 502,
        contentType: 'application/json',
        body: JSON.stringify({ ok: false, error: '模型不可用' })
      })
    );
    await capture.locator('summary', { hasText: '来源 / 原句 / 标签' }).click();
    await capture.locator('#capture-sentence').fill('The family field selects the clock source.');
    await capture.locator('#capture-tags').fill('clock');
    await capture.locator('#capture-input').fill('family');
    await capture.getByRole('button', { name: '收录', exact: true }).click();
    await capture.getByText('已保存，但这次没查到释义', { exact: true }).waitFor({ timeout: 5000 });
    assert.equal(await capture.locator('#capture-input').inputValue(), 'family');
    assert.equal(
      await capture.locator('#capture-sentence').inputValue(),
      'The family field selects the clock source.'
    );
    assert.equal(await capture.locator('#capture-tags').inputValue(), 'clock');
    const family = await api(main, 'GET', '/api/words?search=family');
    assert.equal(family.body.total, 1);
    await capture.unroute('**/api/lookup');
    await capture.getByRole('button', { name: '重试', exact: true }).click();
    await capture.getByText('family（示例释义）').first().waitFor({ timeout: 5000 });

    await capture.keyboard.press('Escape');
    await waitFor(async () => (await appState(main)).surfaces.capture === false, 3000);
  } finally {
    await closeApp(handle);
    await llm.stop();
    await fs.rm(userDataDir, { recursive: true, force: true });
  }
});
