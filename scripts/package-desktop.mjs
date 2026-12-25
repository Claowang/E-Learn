import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { packager } from '@electron/packager';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const releaseRoot = process.env.EL_RELEASE_DIR
  ? path.resolve(root, process.env.EL_RELEASE_DIR)
  : path.join(root, 'release');
const stageRoot = path.join(releaseRoot, '.stage');
const appDir = path.join(stageRoot, 'app');
const serverDir = path.join(stageRoot, 'resources', 'server');
const webDir = path.join(stageRoot, 'resources', 'web');
const outDir = releaseRoot;

const webIndex = path.join(root, 'web', 'dist', 'index.html');
if (!fs.existsSync(webIndex)) {
  console.error('web/dist/index.html is missing. Run "npm run build" first.');
  process.exit(1);
}

const rootPackage = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const electronVersion = JSON.parse(
  fs.readFileSync(path.join(root, 'node_modules', 'electron', 'package.json'), 'utf8')
).version;

fs.rmSync(stageRoot, { recursive: true, force: true });
fs.mkdirSync(appDir, { recursive: true });

fs.cpSync(path.join(root, 'desktop'), path.join(appDir, 'desktop'), { recursive: true });
fs.writeFileSync(
  path.join(appDir, 'package.json'),
  `${JSON.stringify(
    {
      name: 'english-learn',
      version: rootPackage.version,
      private: true,
      description: rootPackage.description,
      author: 'english-learn',
      main: 'desktop/main.cjs'
    },
    null,
    2
  )}\n`,
  'utf8'
);

fs.mkdirSync(serverDir, { recursive: true });
fs.cpSync(path.join(root, 'server', 'src'), path.join(serverDir, 'src'), { recursive: true });
fs.copyFileSync(path.join(root, 'server', 'package.json'), path.join(serverDir, 'package.json'));

fs.mkdirSync(webDir, { recursive: true });
fs.cpSync(path.join(root, 'web', 'dist'), path.join(webDir, 'dist'), { recursive: true });

process.env.LOCALAPPDATA = path.join(root, '.electron-cache', 'localappdata');

const icon = path.join(root, 'web', 'public', 'icons', 'icon.ico');
const outputs = await packager({
  dir: appDir,
  out: outDir,
  name: 'english-learn',
  appVersion: rootPackage.version,
  buildVersion: rootPackage.version,
  platform: 'win32',
  arch: 'x64',
  electronVersion,
  asar: true,
  prune: false,
  overwrite: true,
  quiet: false,
  icon: fs.existsSync(icon) ? icon : undefined,
  extraResource: [serverDir, webDir]
});

console.log('packaged:', outputs.join(', '));
fs.rmSync(stageRoot, { recursive: true, force: true });

const outputDir = outputs[0];
if (outputDir && fs.existsSync(outputDir)) {
  // The shortcut created during earlier packaging runs carried an absolute
  // target. Ship a relative launcher instead so the portable folder can be
  // extracted anywhere.
  fs.rmSync(path.join(outputDir, '启动技术英语生词本.lnk'), { force: true });
  fs.writeFileSync(
    path.join(outputDir, '启动技术英语生词本.cmd'),
    [
      '@echo off',
      'start "" "%~dp0english-learn.exe" --no-sandbox',
      ''
    ].join('\r\n'),
    'utf8'
  );
  fs.writeFileSync(
    path.join(outputDir, '使用说明.txt'),
    [
      '技术英语生词本 · Windows 桌面插件',
      '',
      '启动：双击本目录里的「启动技术英语生词本.cmd」。',
      '首次启动：可以导入旧的 server/data，也可以从空词库开始。',
      '快捷键：Ctrl+Alt+E 快速收录，Ctrl+Alt+R 开始复习；可在「设置 → 桌面插件」修改。',
      '桌面小组件：完成首次设置后显示在桌面右下角，可拖拽并记住位置；托盘菜单可显示/隐藏。',
      '托盘：关闭主窗口会隐藏到托盘；右键托盘菜单「退出」才真正退出。',
      '数据：%APPDATA%\\english-learn\\data。',
      '',
      '说明：当前 Windows 11 Build 26200 上 Electron 的进程沙箱会启动崩溃，因此启动器带 --no-sandbox。',
      '请使用启动器启动；直接双击 english-learn.exe 可能闪退。首版未签名，SmartScreen 提示时选「更多信息 → 仍要运行」。',
      ''
    ].join('\r\n'),
    'utf8'
  );

  const zipPath = process.env.EL_ZIP_PATH
    ? path.resolve(root, process.env.EL_ZIP_PATH)
    : `${outputDir}.zip`;
  try {
    fs.rmSync(zipPath, { force: true });
    execFileSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-Command',
        `Compress-Archive -Path '${outputDir}' -DestinationPath '${zipPath}' -CompressionLevel Optimal -Force`
      ],
      { stdio: 'ignore' }
    );
    console.log('zip:', zipPath);
  } catch (error) {
    console.warn('portable zip was not created automatically:', error.message);
  }
}
