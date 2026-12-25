import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { startMockLlm } from '../../server/test/helpers.js';
import {
  api,
  closeApp,
  configureLlm,
  launchApp,
  workspaceTemp
} from './helpers.mjs';

test('capture page saves before lookup and can save a query-only result', async () => {
  const llm = await startMockLlm();
  const userDataDir = workspaceTemp('capture-page-');
  const handle = await launchApp({ userDataDir, skipSetup: true });
  try {
    const { main } = handle;
    await main.getByText('收录生词', { exact: true }).waitFor({ state: 'visible', timeout: 15000 });
    const configured = await configureLlm(main, llm.baseUrl);
    assert.equal(configured.status, 200);

    await main.locator('#word-input').fill('register');
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    await main.route('**/api/lookup', async (route) => {
      await gate;
      await route.continue();
    });
    await main.getByRole('main').getByRole('button', { name: '收录', exact: true }).click();
    await main.locator('.banner', { hasText: '已收录' }).waitFor({ timeout: 1000 });
    release();
    await main.getByText('register（示例释义）').waitFor({ timeout: 5000 });
    const list = await api(main, 'GET', '/api/words?search=register');
    assert.equal(list.body.total, 1);

    await main.locator('#word-input').fill('power cycle');
    await main.getByRole('main').getByRole('button', { name: '查词', exact: true }).click();
    await main.getByText('未保存', { exact: true }).waitFor({ timeout: 5000 });
    await main.getByRole('main').getByRole('button', { name: '收录并保存', exact: true }).click();
    await main.locator('.banner', { hasText: '已收录' }).waitFor({ timeout: 5000 });
    await main.getByText('power cycle（示例释义）').waitFor({ timeout: 5000 });
    const list2 = await api(main, 'GET', '/api/words?search=power%20cycle');
    assert.equal(list2.body.total, 1);
  } finally {
    await handle.main.unroute('**/api/lookup').catch(() => undefined);
    await closeApp(handle);
    await llm.stop();
    await fs.rm(userDataDir, { recursive: true, force: true });
  }
});
