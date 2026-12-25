import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import {
  appState,
  closeApp,
  launchApp,
  pageForSurface,
  repoRoot,
  waitFor,
  workspaceTemp
} from './helpers.mjs';

const packagedExe = process.env.EL_PACKAGED_DIR
  ? path.join(path.resolve(repoRoot, process.env.EL_PACKAGED_DIR), 'english-learn.exe')
  : path.join(repoRoot, 'release', 'english-learn-win32-x64', 'english-learn.exe');
const packagedDir = path.dirname(packagedExe);

test('portable launcher is relative and carries the sandbox compatibility flag', () => {
  const launcher = path.join(packagedDir, '启动技术英语生词本.cmd');
  assert.equal(fs.existsSync(launcher), true);
  const content = fs.readFileSync(launcher, 'utf8');
  assert.ok(content.includes('%~dp0english-learn.exe'));
  assert.ok(content.includes('--no-sandbox'));
  assert.equal(fs.existsSync(path.join(packagedDir, '启动技术英语生词本.lnk')), false);
});

test('packaged app starts without system Node, serves API, and opens the capture surface', async () => {
  if (!fs.existsSync(packagedExe)) {
    throw new Error(`packaged app not found at ${packagedExe}; run npm run desktop:pack first`);
  }
  const userDataDir = workspaceTemp('packaged-');
  const handle = await launchApp({
    userDataDir,
    skipSetup: true,
    executablePath: packagedExe,
    appArgs: [],
    cwd: packagedDir,
    env: {
      PATH: 'C:\\Windows\\System32;C:\\Windows'
    }
  });
  try {
    const { main } = handle;
    await main.getByText('收录生词', { exact: true }).waitFor({ state: 'visible', timeout: 20000 });
    const base = await main.evaluate(() => window.desktop.getApiBase());
    const settings = await main.evaluate(() => window.desktop.getSettings());
    assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
    const health = await (await fetch(base + '/api/health')).json();
    assert.equal(health.ok, true);
    assert.equal(settings.autoStartSupported, true);
    assert.equal(settings.dataDir.endsWith('data'), true);

    const capture = await pageForSurface(handle, 'capture');
    await main.evaluate(() => window.desktop.openSurface('capture'));
    await capture.getByText('快速收录', { exact: true }).waitFor({ timeout: 10000 });
    await waitFor(async () => (await appState(main)).surfaces.capture === true, 5000);

    await main.evaluate(() => window.desktop.updateSettings({ widget: { visible: true } }));
    await waitFor(async () => (await appState(main)).surfaces.widget === true, 5000);
    const widget = await pageForSurface(handle, 'widget');
    await widget.getByText('待复习', { exact: true }).waitFor({ timeout: 5000 });
  } finally {
    await closeApp(handle);
    await fsPromises.rm(userDataDir, { recursive: true, force: true });
  }
});
