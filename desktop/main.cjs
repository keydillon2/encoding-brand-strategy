'use strict'

const { app, BrowserWindow, dialog, ipcMain, nativeImage, session } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const { buildMenu } = require('./menu.cjs')
const { ensureServer } = require('./server.cjs')
const { checkForUpdates, iconPath } = require('./updater.cjs')

/** Keep the product name in the macOS app menu / About panel. */
app.setName('Brand Kit')

let mainWindow = null
let nextChild = null
let booting = false
let ipcRegistered = false

function logPath() {
  try {
    const dir = path.join(app.getPath('logs'))
    fs.mkdirSync(dir, { recursive: true })
    return path.join(dir, 'boot.log')
  } catch {
    return null
  }
}

function bootLog(message) {
  const line = `[${new Date().toISOString()}] ${message}\n`
  process.stdout.write(line)
  const file = logPath()
  if (file) {
    try {
      fs.appendFileSync(file, line)
    } catch {
      /* ignore */
    }
  }
}

function createWindow() {
  const icon = nativeImage.createFromPath(iconPath())

  mainWindow = new BrowserWindow({
    width: 1180,
    height: 820,
    minWidth: 880,
    minHeight: 640,
    title: 'Brand Kit',
    backgroundColor: '#10241c',
    show: false,
    autoHideMenuBar: true,
    icon: icon.isEmpty() ? undefined : icon,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  if (process.platform === 'darwin' && !icon.isEmpty()) {
    app.dock?.setIcon(icon)
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
    mainWindow?.focus()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  // Show something immediately so Dock launches never look "dead".
  void mainWindow.loadURL(
    'data:text/html;charset=utf-8,' +
      encodeURIComponent(`<!doctype html>
<html><head><title>Brand Kit</title>
<style>
  html,body{margin:0;height:100%;background:#10241c;color:#d8f3dc;
  font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
  display:grid;place-items:center}
  main{max-width:28rem;padding:2rem;text-align:center}
  h1{font-size:1.25rem;font-weight:600;margin:0 0 .5rem}
  p{margin:0;opacity:.8}
</style></head>
<body><main>
  <h1>Brand Kit</h1>
  <p>Starting the local Brand Kit engine…</p>
</main></body></html>`),
  )
}

function brandKitsDir() {
  const dir = app.isPackaged
    ? path.join(app.getPath('documents'), 'Brand Kit')
    : path.join(__dirname, '..', 'brand-kits')
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

function configureDownloads() {
  const kitsDir = brandKitsDir()
  try {
    session.defaultSession.setDownloadPath(kitsDir)
  } catch (err) {
    bootLog(`setDownloadPath failed: ${err?.message || err}`)
  }

  session.defaultSession.on('will-download', (_event, item) => {
    const name = item.getFilename() || 'brand-kit.zip'
    const target = path.join(kitsDir, name)
    item.setSavePath(target)
    item.once('done', (_e, state) => {
      bootLog(`download ${state}: ${target}`)
    })
  })
}

async function showBootError(err) {
  bootLog(`boot failed: ${err?.stack || err}`)
  try {
    await dialog.showMessageBox(mainWindow || undefined, {
      type: 'error',
      title: 'Brand Kit Failed to Start',
      message: 'Could not open Brand Kit.',
      detail:
        `${err?.message || String(err)}\n\n` +
        'Log: ~/Library/Logs/Brand Kit/boot.log\n' +
        'Rebuild with npm run desktop:dir and reinstall to /Applications, ' +
        'or run from source with npm run desktop.',
      buttons: ['OK'],
    })
  } catch {
    /* ignore dialog failures */
  }
}

function registerIpc() {
  // boot() can run more than once on macOS (whenReady + activate); handlers are once-only.
  if (ipcRegistered) return
  ipcRegistered = true
  ipcMain.handle('app:get-version', () => app.getVersion())
  ipcMain.handle('updater:check', () => checkForUpdates({ silent: false }))
}

async function boot() {
  if (booting) return
  booting = true
  try {
    registerIpc()
    buildMenu()
    configureDownloads()

    const smokeUpdate = process.argv.includes('--smoke-update')
    if (!mainWindow) createWindow()

    // Honest boot: this is a desktop shell around a bundled local Node engine
    // (Next standalone) so PDF → zip can run offline. Not a remote Vercel tab.
    bootLog(
      `starting local Brand Kit engine (packaged=${app.isPackaged}) resources=${process.resourcesPath}`,
    )
    const { url, child } = await ensureServer()
    nextChild = child
    bootLog(`engine ready → ${url}`)
    await mainWindow.loadURL(url)
    mainWindow.show()
    mainWindow.focus()

    if (smokeUpdate) {
      setTimeout(() => {
        void (async () => {
          const result = await checkForUpdates({ silent: false })
          console.log('[smoke-update]', JSON.stringify(result))
          try {
            const img = await mainWindow.webContents.capturePage()
            const out = path.join(
              __dirname,
              '..',
              '.artifacts',
              'brand-kit-desktop-window.png',
            )
            fs.mkdirSync(path.dirname(out), { recursive: true })
            fs.writeFileSync(out, img.toPNG())
            console.log('[smoke-update] wrote screenshot', out)
          } catch (err) {
            console.warn('[smoke-update] screenshot failed:', err?.message || err)
          }
          app.quit()
        })()
      }, 2_000)
      return
    }

    if (app.isPackaged) {
      setTimeout(() => {
        void checkForUpdates({ silent: true })
      }, 8_000)
    }
  } finally {
    booting = false
  }
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
      return
    }
    boot().catch((err) => {
      void showBootError(err).then(() => app.quit())
    })
  })

  app.whenReady().then(() => {
    boot().catch(async (err) => {
      await showBootError(err)
      app.quit()
    })
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      boot().catch(async (err) => {
        await showBootError(err)
      })
    } else if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
    }
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  app.on('before-quit', () => {
    if (nextChild && !nextChild.killed) {
      nextChild.kill()
      nextChild = null
    }
  })
}
