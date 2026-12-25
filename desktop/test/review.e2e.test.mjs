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

test('review surface reveals, stays on a non-network failure, and completes after success', async () => {
  const llm = await startMockLlm();
  const userDataDir = workspaceTemp('review-');
  const handle = await launchApp({ userDataDir, skipSetup: true });
  let reviewPage;
  try {
    const { main } = handle;
    await main.getByText('收录生词', { exact: true }).waitFor({ state: 'visible', timeout: 15000 });
    await configureLlm(main, llm.baseUrl);
    const created = await api(main, 'POST', '/api/words', { text: 'assert', provider: 'llm' });
    assert.equal(created.status, 200);

    const review = await pageForSurface(handle, 'review');
    reviewPage = review;
    await main.evaluate(() => window.desktop.openSurface('review'));
    await review.getByText('assert', { exact: true }).first().waitFor({ timeout: 5000 });
    await review.getByRole('button', { name: /显示答案/ }).click();
    await review.route('**/api/review', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: '服务器错误' })
      })
    );
    await review.getByRole('button', { name: /良好/ }).click();
    await review.getByText('服务器错误').waitFor({ timeout: 5000 });
    await review.getByText('assert', { exact: true }).first().waitFor();
    await review.getByRole('button', { name: /良好/ }).waitFor();

    await review.unroute('**/api/review');
    await review.getByRole('button', { name: /良好/ }).click();
    await review.getByText('这一轮复习完成').waitFor({ timeout: 5000 });
    await review.keyboard.press('Escape');
    await waitFor(async () => (await appState(main)).surfaces.review === false, 3000);
  } finally {
    await reviewPage?.unroute('**/api/review').catch(() => undefined);
    await closeApp(handle);
    await llm.stop();
    await fs.rm(userDataDir, { recursive: true, force: true });
  }
});
