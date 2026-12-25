import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import {
  api,
  closeApp,
  launchApp,
  repoRoot,
  workspaceTemp
} from './helpers.mjs';

test('first run opens setup, imports a legacy data copy, and enters capture', async () => {
  const legacyParent = workspaceTemp('legacy-');
  const legacy = path.join(legacyParent, 'data');
  fs.cpSync(path.join(repoRoot, 'server', 'data'), legacy, { recursive: true });
  const userDataDir = workspaceTemp('setup-');
  const handle = await launchApp({
    userDataDir,
    skipSetup: false,
    env: { EL_LEGACY_DATA_DIR: legacy }
  });
  try {
    const { main } = handle;
    await main.getByText('首次使用', { exact: true }).waitFor({ timeout: 15000 });
    await main.getByText('导入现有词库', { exact: true }).waitFor({ timeout: 5000 });
    await main.getByLabel('旧版服务已停止').check();
    await main.getByRole('button', { name: '导入现有词库', exact: true }).click();
    await main.getByText('已导入', { exact: true }).waitFor({ timeout: 20000 });
    await main.getByRole('button', { name: '稍后配置', exact: true }).click();
    await main.locator('#word-input').waitFor({ timeout: 15000 });
    const list = await api(main, 'GET', '/api/words?limit=1');
    assert.ok(list.body.total > 0);
    assert.equal(fs.existsSync(path.join(userDataDir, 'data', '.desktop-data')), true);
    assert.equal(fs.existsSync(path.join(userDataDir, 'data', 'english-learn.db')), true);
  } finally {
    await closeApp(handle);
    await fsPromises.rm(userDataDir, { recursive: true, force: true });
    await fsPromises.rm(legacyParent, { recursive: true, force: true });
  }
});

test('a failing local service still opens the recovery page without a working API', async () => {
  const userDataDir = workspaceTemp('recovery-');
  fs.mkdirSync(path.join(userDataDir, 'data'), { recursive: true });
  fs.writeFileSync(path.join(userDataDir, 'data', 'config.json'), '{not valid json', 'utf8');
  const handle = await launchApp({ userDataDir, skipSetup: false });
  try {
    const { main } = handle;
    await main.getByText('数据恢复', { exact: true }).waitFor({ timeout: 15000 });
    const base = await main.evaluate(() => window.desktop.getApiBase());
    assert.equal(base, '');
    await main.getByText(/config\.json/).waitFor({ timeout: 5000 });
    assert.equal(await main.getByRole('button', { name: '保存并开始', exact: true }).isDisabled(), true);
    assert.equal(await main.getByRole('button', { name: '稍后配置', exact: true }).isDisabled(), true);
    assert.equal(await main.getByRole('button', { name: '重试启动本地服务', exact: true }).count(), 1);
    await main.getByRole('button', { name: '重试启动本地服务', exact: true }).click();
    await main.getByText(/config\.json/).waitFor({ timeout: 10000 });
    assert.equal(await main.getByText('数据恢复', { exact: true }).count(), 1);
    assert.equal(await main.getByRole('button', { name: '稍后配置', exact: true }).isDisabled(), true);
  } finally {
    await closeApp(handle);
    await fsPromises.rm(userDataDir, { recursive: true, force: true });
  }
});
