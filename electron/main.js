const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const { fork, execFileSync } = require('child_process');
const http = require('http');
const net = require('net');

let mainWindow = null;
let serverProcess = null;
const BACKEND_PORT = process.env.PORT || 5000;
const HEALTH_URL = `http://127.0.0.1:${BACKEND_PORT}/api/health`;

/**
 * Validate external URLs to restrict protocols strictly to http: and https:
 * Rejects file:, javascript:, data:, and custom or malformed protocols.
 */
function isValidExternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Check if the target port is currently in use on localhost
 */
function isPortInUse(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const tester = net.createServer()
      .once('error', (err) => {
        resolve(err.code === 'EADDRINUSE');
      })
      .once('listening', () => {
        tester.once('close', () => resolve(false)).close();
      })
      .listen(port, host);
  });
}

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
    serverProcess = null;
  });
}

/**
 * Stop backend server gracefully and reliably on Windows & POSIX
 * Uses argument-safe process tree termination without shell interpolation.
 */
function stopBackendServer() {
  if (serverProcess) {
    console.log('[Electron] Stopping local backend server...');
    const pid = serverProcess.pid;
    try {
      if (process.platform === 'win32' && pid) {
        execFileSync('taskkill', ['/pid', String(pid), '/T', '/F'], {
          stdio: 'ignore',
          windowsHide: true
        });
      } else if (serverProcess.kill) {
        serverProcess.kill('SIGTERM');
      }
    } catch (e) {
      // Safe no-op if process has already terminated
      console.warn('[Electron] Backend termination notice:', e.message);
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
    if (isValidExternalUrl(url)) {
      shell.openExternal(url);
    } else {
      console.warn('[Electron] Blocked invalid external URL protocol:', url);
    }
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

ipcMain.handle('app:open-external', (_event, url) => {
  if (isValidExternalUrl(url)) {
    shell.openExternal(url);
    return true;
  }
  console.warn('[Electron] Blocked disallowed IPC external URL:', url);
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
      const portOccupied = await isPortInUse(BACKEND_PORT);
      if (portOccupied) {
        let isOurBackend = false;
        try {
          await waitForBackend(1500);
          isOurBackend = true;
          console.log('[Electron] Connected to existing running backend server on port', BACKEND_PORT);
        } catch {
          isOurBackend = false;
        }

        if (!isOurBackend) {
          throw new Error(
            `Port ${BACKEND_PORT} is already in use by another application.\n\n` +
            `Please close the conflicting application or background service before launching Maa Durga ERP.`
          );
        }
      } else {
        startBackendServer();
        console.log('[Electron] Waiting for backend server...');
        await waitForBackend();
      }

      console.log('[Electron] Backend server is healthy. Launching desktop UI...');
      createMainWindow();
    } catch (err) {
      console.error('[Electron] Startup failed:', err);
      dialog.showErrorBox(
        'Maa Durga ERP Startup Error',
        `Unable to start local ERP server:\n\n${err.message}\n\nPlease check that MongoDB is installed and running.`
      );
      stopBackendServer();
      app.quit();
    }
  });

  app.on('before-quit', stopBackendServer);
  app.on('will-quit', stopBackendServer);
  process.on('exit', stopBackendServer);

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
