'use strict';

const fs = require('node:fs');
const path = require('node:path');

class DataAlreadyInitializedError extends Error {
  constructor(message = '目标数据目录已有用户数据') {
    super(message);
    this.name = 'DataAlreadyInitializedError';
    this.code = 'DATA_ALREADY_INITIALIZED';
  }
}

function isInitialized(dataDir, marker = '.desktop-data') {
  return fs.existsSync(path.join(dataDir, marker));
}

function hasLegacyData(dir) {
  if (!dir) return false;
  return (
    fs.existsSync(path.join(dir, 'english-learn.db')) ||
    fs.existsSync(path.join(dir, 'config.json'))
  );
}

function writeMarker(dataDir, marker = '.desktop-data', meta = {}) {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(
    path.join(dataDir, marker),
    `${JSON.stringify({ updatedAt: new Date().toISOString(), ...meta }, null, 2)}\n`,
    'utf8'
  );
}

function moveDirectory(source, destination) {
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  try {
    fs.renameSync(source, destination);
  } catch (error) {
    if (error.code !== 'EXDEV') throw error;
    fs.cpSync(source, destination, { recursive: true, force: true });
    fs.rmSync(source, { recursive: true, force: true });
  }
}

function timestamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

function importData({
  sourceDir,
  targetDir,
  entries = [],
  marker = '.desktop-data',
  replace = false,
  backupRoot
}) {
  if (!sourceDir || !targetDir) throw new Error('缺少源目录或目标目录');
  const source = path.resolve(sourceDir);
  const target = path.resolve(targetDir);
  if (source === target) throw new Error('源目录和目标目录不能相同');
  if (!fs.existsSync(source) || !fs.statSync(source).isDirectory()) {
    throw new Error(`旧数据目录不存在：${source}`);
  }
  const available = entries.filter((entry) => fs.existsSync(path.join(source, entry)));
  if (!available.length) throw new Error('没有找到可导入的数据文件');

  const initialized = isInitialized(target, marker);
  if (initialized && !replace) {
    throw new DataAlreadyInitializedError('目标数据目录已有数据，拒绝直接覆盖');
  }

  const parent = path.dirname(target);
  fs.mkdirSync(parent, { recursive: true });
  const staging = `${target}.importing-${process.pid}-${Date.now()}`;
  fs.rmSync(staging, { recursive: true, force: true });
  fs.mkdirSync(staging, { recursive: true });

  try {
    for (const entry of available) {
      const from = path.join(source, entry);
      const to = path.join(staging, entry);
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.cpSync(from, to, { recursive: true, force: true });
    }
    fs.writeFileSync(
      path.join(staging, marker),
      `${JSON.stringify({ importedAt: new Date().toISOString(), sourceDir: source }, null, 2)}\n`,
      'utf8'
    );

    const stamp = timestamp();
    let backupDir = null;
    let aside = null;

    if (initialized || (replace && fs.existsSync(target))) {
      backupDir = path.join(backupRoot || path.join(parent, 'backups'), `backup-${stamp}`);
      if (fs.existsSync(backupDir)) backupDir = `${backupDir}-${process.pid}`;
      moveDirectory(target, backupDir);
    } else if (fs.existsSync(target)) {
      aside = `${target}.initial-${process.pid}-${Date.now()}`;
      moveDirectory(target, aside);
    }

    try {
      moveDirectory(staging, target);
    } catch (error) {
      if (backupDir && fs.existsSync(backupDir)) {
        moveDirectory(backupDir, target);
        backupDir = null;
      } else if (aside && fs.existsSync(aside)) {
        moveDirectory(aside, target);
        aside = null;
      }
      throw error;
    }

    if (aside) {
      fs.rmSync(aside, { recursive: true, force: true });
      aside = null;
    }
    return { backupDir, importedEntries: available };
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
}

module.exports = {
  DataAlreadyInitializedError,
  hasLegacyData,
  importData,
  isInitialized,
  writeMarker
};
