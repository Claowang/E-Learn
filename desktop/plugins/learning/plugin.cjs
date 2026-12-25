'use strict';

module.exports = {
  id: 'learning',
  name: '技术英语生词本',
  workbench: { route: '#/capture' },
  setup: {
    route: '#/desktop-setup',
    recoveryRoute: '#/desktop-setup?recovery=1'
  },
  surfaces: {
    capture: {
      route: '#/capture',
      width: 480,
      height: 600,
      minWidth: 360,
      minHeight: 320,
      frame: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: true
    },
    review: {
      route: '#/review',
      width: 420,
      height: 600,
      minWidth: 360,
      minHeight: 400,
      frame: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: true
    },
    widget: {
      title: '桌面小组件',
      route: '#/widget',
      width: 340,
      height: 224,
      minWidth: 320,
      minHeight: 200,
      frame: false,
      alwaysOnTop: false,
      skipTaskbar: true,
      resizable: false
    }
  },
  commands: {
    capture: {
      label: '快速收录',
      hotkey: 'Control+Alt+E',
      surface: 'capture'
    },
    review: {
      label: '开始复习',
      hotkey: 'Control+Alt+R',
      surface: 'review'
    }
  },
  tray: {
    statusFrom: 'badge',
    workbenchLabel: '打开工作台'
  },
  reminder: { surface: 'review' },
  service: {
    entry: 'server/src/index.js',
    healthPath: '/api/health',
    env: (ctx) => ({
      EL_DATA_DIR: ctx.dataDir,
      EL_WEB_DIST: ctx.webDist,
      EL_HOST: '127.0.0.1',
      EL_PORT: String(ctx.port),
      EL_DESKTOP: '1',
      EL_DESKTOP_TOKEN: ctx.authToken
    })
  },
  data: {
    dirName: 'data',
    marker: '.desktop-data',
    legacyDir: 'server/data',
    copyEntries: [
      'english-learn.db',
      'english-learn.db-wal',
      'english-learn.db-shm',
      'config.json',
      'audio',
      'ecdict.db',
      'ecdict.csv'
    ]
  }
};
