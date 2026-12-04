'use strict'

/**
 * electron-builder often omits nested node_modules from extraResources.
 * After pack, ensure the Next standalone runtime is complete; copy it in if not.
 */

const fs = require('node:fs')
const path = require('node:path')

exports.default = async function afterPack(context) {
  const packNext = path.join(context.packager.projectDir, 'desktop-pack', 'next')
  const resourcesNext =
    context.electronPlatformName === 'darwin'
      ? path.join(
          context.appOutDir,
          `${context.packager.appInfo.productFilename}.app`,
          'Contents',
          'Resources',
          'next',
        )
      : path.join(context.appOutDir, 'resources', 'next')

  const needed = path.join(resourcesNext, 'node_modules', 'next')
  if (fs.existsSync(needed)) {
    console.log('[after-pack] Next runtime OK:', needed)
    return
  }

  const sourceModules = path.join(packNext, 'node_modules')
  if (!fs.existsSync(sourceModules)) {
    throw new Error(
      `[after-pack] Missing ${sourceModules}. Run npm run desktop:prepare first.`,
    )
  }

  console.warn(
    '[after-pack] electron-builder omitted next/node_modules — copying from desktop-pack/next',
  )
  fs.cpSync(sourceModules, path.join(resourcesNext, 'node_modules'), {
    recursive: true,
  })

  if (!fs.existsSync(needed)) {
    throw new Error(`[after-pack] Still missing ${needed} after copy`)
  }
  console.log('[after-pack] Restored Next runtime at', needed)
}
