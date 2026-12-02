const { app, BrowserWindow, dialog, ipcMain, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

let win = null, pendingFile = null, pageReady = false, manualCheck = false;
const SMOKE = !!process.env.WS_SMOKE;

function worldFileIn(argv) {
  return argv.find(a => /\.(worldsphere|zip|png)$/i.test(a) && fs.existsSync(a)) || null;
}
function sendFile(f) {
  if (!win || !f) return;
  try {
    const b = fs.readFileSync(f);
    win.webContents.send('ws-open-file', { name: path.basename(f), bytes: new Uint8Array(b) });
  } catch (e) { dialog.showErrorBox('Worldsphere Maker', 'That file could not be opened.\n' + e.message); }
}
function external(url) {
  // Only links to Obsidian and ordinary web pages leave the app.
  if (/^(obsidian:|https:)/i.test(String(url))) shell.openExternal(String(url));
}

function createWindow(page) {
  const w = new BrowserWindow({
    width: 1440, height: 920, minWidth: 720, minHeight: 520, backgroundColor: '#0d0e1a', show: !SMOKE,
    title: page === 'viewer.html' ? 'Worldsphere Viewer' : 'Worldsphere Maker',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  w.loadFile(path.join(__dirname, 'app', page));
  w.webContents.setWindowOpenHandler(({ url }) => { external(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) { e.preventDefault(); external(url); } });
  return w;
}

function buildMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'File', submenu: [
      { label: 'Open Worldsphere Viewer', click: () => createWindow('viewer.html') },
      { type: 'separator' },
      { label: 'Check for updates', click: () => checkForUpdates(true) },
      { type: 'separator' },
      { role: 'quit' } ] },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'togglefullscreen' }, { role: 'toggleDevTools' }] },
    { label: 'Help', submenu: [{ label: 'Version ' + app.getVersion(), enabled: false }] }
  ]));
}

/* Updates come from the GitHub releases of the repository named in package.json. Nothing is downloaded until the person agrees. */
function checkForUpdates(manual) {
  if (!app.isPackaged) { if (manual) dialog.showMessageBox(win, { message: 'Updates are only checked in the installed app.' }); return; }
  let autoUpdater;
  try { autoUpdater = require('electron-updater').autoUpdater; } catch (e) { return; }
  manualCheck = !!manual;
  if (!checkForUpdates.wired) {
    checkForUpdates.wired = true;
    autoUpdater.autoDownload = false;
    autoUpdater.on('update-available', async (info) => {
      const r = await dialog.showMessageBox(win, { type: 'question', buttons: ['Update now', 'Later'], defaultId: 0, cancelId: 1,
        title: 'Update available', message: 'Version ' + info.version + ' of Worldsphere Maker is available.',
        detail: 'You have version ' + app.getVersion() + '. Your worlds are not affected by updating.' });
      if (r.response === 0) autoUpdater.downloadUpdate();
    });
    autoUpdater.on('update-not-available', () => { if (manualCheck) dialog.showMessageBox(win, { message: 'You have the latest version (' + app.getVersion() + ').' }); });
    autoUpdater.on('update-downloaded', async () => {
      const r = await dialog.showMessageBox(win, { type: 'question', buttons: ['Restart now', 'Later'], defaultId: 0, cancelId: 1,
        title: 'Update ready', message: 'The update has been downloaded.', detail: 'Restart to finish installing it. Save your world first.' });
      if (r.response === 0) autoUpdater.quitAndInstall();
    });
    autoUpdater.on('error', (e) => { if (manualCheck) dialog.showMessageBox(win, { type: 'warning', message: 'Could not check for updates.', detail: String(e && e.message || e).slice(0, 300) }); });
  }
  autoUpdater.checkForUpdates().catch(() => {});
}

if (!app.requestSingleInstanceLock()) { app.quit(); }
else {
  app.on('second-instance', (e, argv) => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
    const f = worldFileIn(argv.slice(1));
    if (f) sendFile(f);
  });
  if (SMOKE) { app.commandLine.appendSwitch('use-gl', 'angle'); app.commandLine.appendSwitch('use-angle', 'swiftshader'); app.commandLine.appendSwitch('enable-unsafe-swiftshader'); app.commandLine.appendSwitch('ignore-gpu-blocklist'); }

  ipcMain.handle('ws-save', async (e, name, data) => {
    const ext = (String(name).match(/\.([a-z0-9]+)$/i) || [0, 'bin'])[1].toLowerCase();
    const label = ext === 'worldsphere' ? 'Worldsphere world' : ext === 'png' ? 'PNG image' : ext.toUpperCase() + ' file';
    if (SMOKE) { const out = path.join(process.env.WS_SMOKE, String(name)); fs.writeFileSync(out, Buffer.from(data)); return out; }
    const r = await dialog.showSaveDialog(BrowserWindow.fromWebContents(e.sender), { defaultPath: String(name), filters: [{ name: label, extensions: [ext] }] });
    if (r.canceled || !r.filePath) return null;
    await fs.promises.writeFile(r.filePath, Buffer.from(data));
    return r.filePath;
  });
  ipcMain.handle('ws-open-external', (e, url) => { external(url); return true; });
  ipcMain.handle('ws-version', () => app.getVersion());
  ipcMain.on('ws-ready', () => { pageReady = true; if (pendingFile) { sendFile(pendingFile); pendingFile = null; } });

  app.whenReady().then(() => {
    pendingFile = worldFileIn(process.argv.slice(1));
    buildMenu();
    win = createWindow('index.html');
    win.on('closed', () => { win = null; });
    if (!SMOKE) setTimeout(() => checkForUpdates(false), 4000);
    if (SMOKE) require('./smoke.js')(win, app);
  });
  app.on('window-all-closed', () => app.quit());
}
