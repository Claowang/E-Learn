import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { api, closeApp, launchApp, workspaceTemp } from './helpers.mjs';

test('daily content adds a word and grammar progress persists', async () => {
  const userDataDir = workspaceTemp('daily-grammar-');
  const handle = await launchApp({ userDataDir, skipSetup: true });
  try {
    const { main } = handle;
    await main.getByText('收录生词', { exact: true }).waitFor({ state: 'visible', timeout: 15000 });

    await main.locator('.sidebar .navitem', { hasText: '每日' }).click();
    await main.getByText('每日一句', { exact: true }).waitFor({ timeout: 15000 });
    await main.getByText('每日5词', { exact: true }).waitFor({ timeout: 15000 });
    assert.equal(await main.locator('.daily-wordcard').count(), 5);
    await main
      .locator('.daily-wordcard')
      .first()
      .getByRole('button', { name: '加入词库', exact: true })
      .click();
    await main
      .locator('.daily-wordcard')
      .first()
      .getByRole('button', { name: '已在词库', exact: true })
      .waitFor({ timeout: 5000 });
    const daily = await api(main, 'GET', '/api/daily');
    assert.equal(daily.body.words[0].added, true);

    await main.locator('.sidebar .navitem', { hasText: '语法' }).click();
    await main.getByText('语法学习', { exact: true }).waitFor({ timeout: 10000 });
    await main.locator('.grammar-row').first().click();
    await main.getByText('讲解', { exact: true }).waitFor({ timeout: 5000 });
    await main.getByRole('button', { name: '标记为已学', exact: true }).click();
    await main.getByRole('button', { name: '标记为未学', exact: true }).waitFor({ timeout: 5000 });
    const grammar = await api(main, 'GET', '/api/grammar');
    assert.equal(grammar.body.stats.learned, 1);
  } finally {
    await closeApp(handle);
    await fs.rm(userDataDir, { recursive: true, force: true });
  }
});
