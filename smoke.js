// Test run only (WS_SMOKE=<folder>): starts the app, checks the bridge, saves a world through it, reopens it, and quits.
module.exports = function (win, app) {
  const js = (c) => win.webContents.executeJavaScript(c, true);
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) console.log('PAGE ERROR', e.message); });
  win.webContents.once('did-finish-load', async () => {
    try {
      for (let i = 0; i < 200; i++) { if (/generated/.test(await js("document.getElementById('status').textContent"))) break; await wait(500); }
      console.log('status:', await js("document.getElementById('status').textContent"));
      console.log('bridge:', await js("(async()=>typeof window.wsDesktop + ' v' + (await window.wsDesktop.version()))()"));
      await js("document.getElementById('saveH').click()");
      for (let i = 0; i < 60; i++) { if (/Saved/.test(await js("document.getElementById('status').textContent"))) break; await wait(500); }
      console.log('after save:', await js("document.getElementById('status').textContent"));
      const fs = require('fs'), path = require('path'), f = fs.readdirSync(process.env.WS_SMOKE).filter(n => /\.worldsphere$/.test(n))[0];
      console.log('file:', f, f ? fs.statSync(path.join(process.env.WS_SMOKE, f)).size : 0);
      if (f) { const b = fs.readFileSync(path.join(process.env.WS_SMOKE, f)); win.webContents.send('ws-open-file', { name: f, bytes: new Uint8Array(b) });
        for (let i = 0; i < 60; i++) { if (/World loaded/.test(await js("document.getElementById('status').textContent"))) break; await wait(500); }
        console.log('after open:', await js("document.getElementById('status').textContent")); }
    } catch (e) { console.log('SMOKE FAILED', e.message); }
    app.quit();
  });
};
