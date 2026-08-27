const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const dns = require('dns');
const { promisify } = require('util');
const SftpClient = require('ssh2-sftp-client');

const dnsLookup = promisify(dns.lookup);

let mainWindow;
let sftp = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: '#0f0f1a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  if (app.isPackaged) {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  } else {
    mainWindow.loadURL('http://localhost:5173');
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', async () => {
  if (sftp) {
    try { await sftp.end(); } catch (_) {}
    sftp = null;
  }
  app.quit();
});

ipcMain.handle('sftp:connect', async (_event, { host, port, username, password }) => {
  try {
    if (sftp) {
      try { await sftp.end(); } catch (_) {}
    }

    let resolvedHost = host.trim();
    try {
      const { address } = await dnsLookup(resolvedHost);
      resolvedHost = address;
    } catch (_) {}

    sftp = new SftpClient();
    await sftp.connect({
      host: resolvedHost,
      port: parseInt(port) || 22,
      username,
      password,
      readyTimeout: 15000,
    });
    return { success: true };
  } catch (err) {
    sftp = null;
    return { success: false, error: err.message };
  }
});

ipcMain.handle('sftp:disconnect', async () => {
  try {
    if (sftp) {
      await sftp.end();
      sftp = null;
    }
    return { success: true };
  } catch (err) {
    sftp = null;
    return { success: false, error: err.message };
  }
});

ipcMain.handle('sftp:list', async (_event, remotePath) => {
  try {
    const list = await sftp.list(remotePath);
    return {
      success: true,
      files: list.map((item) => ({
        name: item.name,
        type: item.type === 'd' ? 'directory' : 'file',
        size: item.size,
        modifyTime: item.modifyTime,
      })),
    };
  } catch (err) {
    return { success: false, error: err.message, files: [] };
  }
});

ipcMain.handle('sftp:download', async (_event, remotePath, fileName) => {
  try {
    const { filePath, canceled } = await dialog.showSaveDialog(mainWindow, {
      defaultPath: fileName,
    });
    if (canceled || !filePath) return { cancelled: true };
    await sftp.fastGet(remotePath, filePath);
    return { success: true, localPath: filePath };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('sftp:downloadMultiple', async (_event, files) => {
  try {
    const { filePaths, canceled } = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory', 'createDirectory'],
      title: 'Select download folder',
    });
    if (canceled || !filePaths || filePaths.length === 0) return { cancelled: true };

    const destDir = filePaths[0];
    const results = [];
    for (const file of files) {
      const localPath = path.join(destDir, file.name);
      await sftp.fastGet(file.remotePath, localPath);
      results.push({ fileName: file.name, success: true });
    }
    return { success: true, downloaded: results };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('sftp:upload', async (_event, remoteDir) => {
  try {
    const { filePaths, canceled } = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile', 'multiSelections'],
      title: 'Select files to upload',
    });
    if (canceled || !filePaths || filePaths.length === 0) return { cancelled: true };

    const results = [];
    for (const localPath of filePaths) {
      const fileName = path.basename(localPath);
      const remotePath =
        remoteDir === '/' ? `/${fileName}` : `${remoteDir}/${fileName}`;
      await sftp.fastPut(localPath, remotePath);
      results.push({ fileName, success: true });
    }
    return { success: true, uploaded: results };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('sftp:delete', async (_event, remotePath) => {
  try {
    await sftp.delete(remotePath);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('sftp:mkdir', async (_event, remotePath) => {
  try {
    await sftp.mkdir(remotePath, true);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});
