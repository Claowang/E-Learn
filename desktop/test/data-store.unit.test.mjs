import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { DataAlreadyInitializedError, importData, isInitialized } = require('../lib/data-store.cjs');

function makeSource() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'english-learn-src-'));
  fs.writeFileSync(path.join(dir, 'english-learn.db'), 'db');
  fs.writeFileSync(path.join(dir, 'english-learn.db-wal'), 'wal');
  fs.writeFileSync(path.join(dir, 'config.json'), '{}');
  fs.mkdirSync(path.join(dir, 'audio'));
  fs.writeFileSync(path.join(dir, 'audio', 'a.mp3'), 'x');
  fs.writeFileSync(path.join(dir, 'ecdict.db'), 'dict');
  return dir;
}

test('replace backs up an existing but unmarked target before copying', () => {
  const source = makeSource();
  const target = fs.mkdtempSync(path.join(os.tmpdir(), 'english-learn-dst-unmarked-'));
  const backupRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'english-learn-backups-unmarked-'));
  try {
    fs.writeFileSync(path.join(target, 'config.json'), '{corrupt');
    const result = importData({
      sourceDir: source,
      targetDir: target,
      entries: ['english-learn.db', 'config.json'],
      marker: '.desktop-data',
      replace: true,
      backupRoot
    });
    assert.ok(result.backupDir);
    assert.equal(fs.readFileSync(path.join(result.backupDir, 'config.json'), 'utf8'), '{corrupt');
    assert.equal(fs.readFileSync(path.join(target, 'config.json'), 'utf8'), '{}');
  } finally {
    fs.rmSync(source, { recursive: true, force: true });
    fs.rmSync(target, { recursive: true, force: true });
    fs.rmSync(backupRoot, { recursive: true, force: true });
  }
});

test('import copies db/wal/config/audio/ecdict, marks data, and refuses silent overwrite', () => {
  const source = makeSource();
  const target = fs.mkdtempSync(path.join(os.tmpdir(), 'english-learn-dst-'));
  const backupRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'english-learn-backups-'));
  const entries = [
    'english-learn.db',
    'english-learn.db-wal',
    'english-learn.db-shm',
    'config.json',
    'audio',
    'ecdict.db',
    'ecdict.csv'
  ];
  try {
    importData({
      sourceDir: source,
      targetDir: target,
      entries,
      marker: '.desktop-data',
      replace: false
    });
    assert.equal(isInitialized(target, '.desktop-data'), true);
    assert.equal(fs.readFileSync(path.join(target, 'english-learn.db'), 'utf8'), 'db');
    assert.equal(fs.readFileSync(path.join(target, 'english-learn.db-wal'), 'utf8'), 'wal');
    assert.equal(fs.readFileSync(path.join(target, 'ecdict.db'), 'utf8'), 'dict');
    assert.equal(fs.readFileSync(path.join(target, 'audio', 'a.mp3'), 'utf8'), 'x');

    assert.throws(
      () =>
        importData({
          sourceDir: source,
          targetDir: target,
          entries,
          marker: '.desktop-data',
          replace: false
        }),
      DataAlreadyInitializedError
    );

    fs.writeFileSync(path.join(source, 'english-learn.db'), 'db2');
    const replaced = importData({
      sourceDir: source,
      targetDir: target,
      entries,
      marker: '.desktop-data',
      replace: true,
      backupRoot
    });
    assert.ok(replaced.backupDir);
    assert.equal(fs.existsSync(replaced.backupDir), true);
    assert.equal(fs.readFileSync(path.join(target, 'english-learn.db'), 'utf8'), 'db2');
    assert.equal(fs.readFileSync(path.join(replaced.backupDir, 'english-learn.db'), 'utf8'), 'db');
  } finally {
    fs.rmSync(source, { recursive: true, force: true });
    fs.rmSync(target, { recursive: true, force: true });
    fs.rmSync(backupRoot, { recursive: true, force: true });
  }
});
