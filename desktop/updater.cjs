'use strict'

const { dialog, app, BrowserWindow } = require('electron')
const path = require('node:path')

/**
 * Auto-update story (intentional, not magical):
 *
 * - Packaged builds use electron-updater against GitHub Releases
 *   (owner keydillon2 / repo encoding-brand-strategy).
 * - "Check for Updates…" always does something visible: either runs a
 *   real check, or explains why updates are unavailable (dev build /
 *   unsigned local pack).
 * - Signed + notarized macOS builds require an Apple Developer ID
 *   certificate. Until those secrets exist in CI, releases may still
 *   publish but Gatekeeper will warn on first open (right-click → Open).
 */

let autoUpdater = null
let eventsWired = false
/** When true, "up to date" / errors surface dialogs (menu-driven checks). */
let interactive = false

function loadUpdater() {
  if (autoUpdater) return autoUpdater
  try {
    ;({ autoUpdater } = require('electron-updater'))
    autoUpdater.autoDownload = false
    autoUpdater.autoInstallOnAppQuit = true
    return autoUpdater
  } catch (err) {
    console.warn('[updater] electron-updater unavailable:', err.message)
    return null
  }
}

function parentWindow() {
  return BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0] || null
}

function wireEvents(updater) {
  if (eventsWired) return
  eventsWired = true

  updater.on('error', (err) => {
    if (!interactive) {
      console.warn('[updater]', err?.message || err)
      return
    }
    dialog.showMessageBox(parentWindow(), {
      type: 'error',
      title: 'Update Error',
      message: 'Could not check for updates.',
      detail: err?.message || String(err),
      buttons: ['OK'],
    })
  })

  updater.on('update-available', async (info) => {
    const { response } = await dialog.showMessageBox(parentWindow(), {
      type: 'info',
      title: 'Update Available',
      message: `Brand Kit ${info.version} is available.`,
      detail: 'Download and install this update now? The app will relaunch when ready.',
      buttons: ['Download', 'Later'],
      defaultId: 0,
      cancelId: 1,
    })
    if (response === 0) {
      try {
        await updater.downloadUpdate()
      } catch (err) {
        dialog.showMessageBox(parentWindow(), {
          type: 'error',
          title: 'Download Failed',
          message: 'Could not download the update.',
          detail: err?.message || String(err),
          buttons: ['OK'],
        })
      }
    }
  })

  updater.on('update-not-available', (info) => {
    if (!interactive) return
    dialog.showMessageBox(parentWindow(), {
      type: 'info',
      title: 'You’re Up to Date',
      message: `Brand Kit ${info.version} is the latest version.`,
      buttons: ['OK'],
    })
  })

  updater.on('update-downloaded', async (info) => {
    const { response } = await dialog.showMessageBox(parentWindow(), {
      type: 'info',
      title: 'Update Ready',
      message: `Brand Kit ${info.version} downloaded.`,
      detail: 'Relaunch now to install?',
      buttons: ['Relaunch', 'Later'],
      defaultId: 0,
      cancelId: 1,
    })
    if (response === 0) {
      updater.quitAndInstall()
    }
  })
}

async function checkForUpdates({ silent = false } = {}) {
  const version = app.getVersion()
  interactive = !silent

  if (!app.isPackaged) {
    if (!silent) {
      await dialog.showMessageBox(parentWindow(), {
        type: 'info',
        title: 'Check for Updates',
        message: 'Development build — app updates are not published from this mode.',
        detail:
          `Running Brand Kit ${version} from source.\n\n` +
          'What Check for Updates covers:\n' +
          '• Desktop shell (.app) → GitHub Releases via electron-updater (after you install a packaged build).\n' +
          '• Catalog/CMS content → Sanity (zpznp62m), not this menu.\n' +
          '• Vercel hosts the web preview/site only — it does not ship the Mac binary.\n\n' +
          'Signing / notarization: Apple Developer ID needed for Gatekeeper-clean installs. ' +
          'Until then, first open may need right-click → Open.',
        buttons: ['OK'],
      })
    }
    return { status: 'dev', version }
  }

  const updater = loadUpdater()
  if (!updater) {
    if (!silent) {
      await dialog.showMessageBox(parentWindow(), {
        type: 'warning',
        title: 'Updates Unavailable',
        message: 'The updater module failed to load.',
        detail:
          'Reinstall Brand Kit from a GitHub Release, or run from source with npm run desktop.',
        buttons: ['OK'],
      })
    }
    return { status: 'unavailable', version }
  }

  wireEvents(updater)

  try {
    const result = await updater.checkForUpdates()
    return { status: 'checked', version, updateInfo: result?.updateInfo?.version }
  } catch (err) {
    if (!silent) {
      await dialog.showMessageBox(parentWindow(), {
        type: 'error',
        title: 'Update Check Failed',
        message: 'Could not reach update servers.',
        detail:
          `${err?.message || String(err)}\n\n` +
          'Packaged builds look for GitHub Releases on keydillon2/encoding-brand-strategy. ' +
          'If no release artifacts exist yet, this is expected.',
        buttons: ['OK'],
      })
    }
    return { status: 'error', version, error: err?.message || String(err) }
  }
}

function iconPath() {
  return path.join(__dirname, 'icons', process.platform === 'darwin' ? 'icon.icns' : 'icon.png')
}

module.exports = {
  checkForUpdates,
  iconPath,
  loadUpdater,
}
