'use strict'

const { app, BrowserWindow, ipcMain, nativeImage } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const { buildMenu } = require('./menu.cjs')
const { ensureServer } = require('./server.cjs')
const { checkForUpdates, iconPath } = require('./updater.cjs')

/** Keep the product name in the macOS app menu / About panel. */
app.setName('Brand Kit')

let mainWindow = null
let nextChild = null

function createWindow(url) {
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
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  void mainWindow.loadURL(url)
}

function registerIpc() {
  ipcMain.handle('app:get-version', () => app.getVersion())
  ipcMain.handle('updater:check', () => checkForUpdates({ silent: false }))
}

async function boot() {
  registerIpc()
  buildMenu()

  const smokeUpdate = process.argv.includes('--smoke-update')

  const { url, child } = await ensureServer()
  nextChild = child
  createWindow(url)

  if (smokeUpdate) {
    // Headless-ish verification: exercise the same path as the app menu item,
    // capture the window, then quit so CI/agents can assert without Accessibility.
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

  // Quiet background check only in packaged apps (no dialog on "up to date").
  if (app.isPackaged) {
    setTimeout(() => {
      void checkForUpdates({ silent: true })
    }, 8_000)
  }
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    boot().catch((err) => {
      console.error('[desktop] boot failed:', err)
      app.quit()
    })
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      boot().catch((err) => console.error('[desktop] reactivate failed:', err))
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
