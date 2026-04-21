import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import { registerFragmentIpc } from './ipc/fragmentIpc';
import { createRuntimeDir } from './pathUtils';

const runtimeDir = createRuntimeDir(import.meta.url);

function createWindow() {
  const win = new BrowserWindow({
    width: 1500,
    height: 960,
    minWidth: 1200,
    minHeight: 760,
    title: 'Fragment OS',
    webPreferences: {
      preload: path.join(runtimeDir, 'preload.mjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    win.loadURL(devServerUrl);
  } else {
    win.loadFile(path.join(runtimeDir, '../index.html'));
  }
}

app.whenReady().then(() => {
  registerFragmentIpc();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
