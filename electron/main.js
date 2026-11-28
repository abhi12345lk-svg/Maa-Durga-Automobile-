const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const { fork } = require('child_process');
const http = require('http');

let mainWindow = null;
let serverProcess = null;
const BACKEND_PORT = process.env.PORT || 5000;
const HEALTH_URL = `http://127.0.0.1:${BACKEND_PORT}/api/health`;

/**
 * Poll backend server health until it reports 200 OK
 */
function waitForBackend(timeoutMs = 20000) {
  const startTime = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      http.get(HEALTH_URL, (res) => {
        if (res.statusCode === 200) {
          resolve();
        } else {
          retry();
        }
      }).on('error', () => {
        retry();
      });
    };

    const retry = () => {
      if (Date.now() - startTime > timeoutMs) {
        reject(new Error('Backend server startup timed out.'));
      } else {
        setTimeout(check, 300);
      }
    };

    check();
  });
}

/**
 * Start the local Node.js Express backend server
 */
function startBackendServer() {
  const serverPath = path.join(__dirname, '..', 'server', 'server.js');
  console.log('[Electron] Starting local backend server:', serverPath);

  const env = {
    ...process.env,
    PORT: BACKEND_PORT,
    NODE_ENV: 'production',
    IS_DESKTOP_APP: 'true'
  };

  serverProcess = fork(serverPath, [], {
    env,
    silent: false
  });

  serverProcess.on('error', (err) => {
    console.error('[Electron] Backend server process error:', err);
  });

  serverProcess.on('exit', (code, signal) => {
    console.log(`[Electron] Backend server exited with code ${code}, signal ${signal}`);
  });
}

/**
 * Stop backend server gracefully on quit
 */
function stopBackendServer() {
  if (serverProcess) {
    console.log('[Electron] Stopping local backend server...');
    try {
      if (process.platform === 'win32' && serverProcess.pid) {
        const { execSync } = require('child_process');
        execSync(`taskkill /pid ${serverProcess.pid} /T /F`);
      } else {
        serverProcess.kill('SIGTERM');
      }
    } catch (e) {
      console.warn('[Electron] Could not cleanly terminate backend process:', e.message);
    }
    serverProcess = null;
  }
}

/**
 * Create the main desktop window
 */
function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 868,
    minWidth: 1024,
    minHeight: 700,
    title: 'Maa Durga Automobile — Dealership Management System',
    backgroundColor: '#f6f6f4',
    show: false, // Don't show until ready-to-show
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  // Remove default top menu bar for clean modern ERP feel
  mainWindow.setMenuBarVisibility(false);

  // Load production dist bundle or dev server
  const isDev = process.env.NODE_ENV === 'development' && !app.isPackaged;
  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
  } else {
    mainWindow.loadURL(`http://127.0.0.1:${BACKEND_PORT}`);
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Open external links in default web browser, not inside the ERP window
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

// ----------------------------------------------------------------------------
// Desktop IPC Handlers (Backup, Dialogs, Controls)
// ----------------------------------------------------------------------------
ipcMain.handle('dialog:select-backup-destination', async (event, defaultName) => {
  if (!mainWindow) return null;
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Maa Durga Automobile Backup (USB / External Drive)',
    defaultPath: defaultName || `MDA_BACKUP_${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'JSON Backup Files', extensions: ['json'] }]
  });
  return result.canceled ? null : result.filePath;
});

ipcMain.handle('dialog:select-backup-file', async () => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Maa Durga Automobile Backup to Restore',
    filters: [{ name: 'JSON Backup Files', extensions: ['json'] }],
    properties: ['openFile']
  });
  return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0];
});

ipcMain.handle('app:get-system-status', () => ({
  isDesktop: true,
  version: app.getVersion(),
  platform: process.platform,
  arch: process.arch
}));

ipcMain.handle('app:open-external', (event, url) => {
  if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) {
    shell.openExternal(url);
    return true;
  }
  return false;
});

ipcMain.on('window:minimize', () => mainWindow?.minimize());
ipcMain.on('window:maximize', () => {
  if (mainWindow?.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow?.maximize();
  }
});
ipcMain.on('window:close', () => mainWindow?.close());

// ----------------------------------------------------------------------------
// Single Instance Lock & App Lifecycle
// ----------------------------------------------------------------------------
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  console.log('[Electron] Another instance is already running. Focusing existing instance...');
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      startBackendServer();
      console.log('[Electron] Waiting for backend server...');
      await waitForBackend();
      console.log('[Electron] Backend server is healthy. Launching desktop UI...');
      createMainWindow();
    } catch (err) {
      console.error('[Electron] Startup failed:', err);
      dialog.showErrorBox(
        'Maa Durga ERP Startup Error',
        `Unable to start local ERP server: ${err.message}\n\nPlease check that MongoDB is installed and running.`
      );
      app.quit();
    }
  });

  app.on('before-quit', () => {
    stopBackendServer();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
}
