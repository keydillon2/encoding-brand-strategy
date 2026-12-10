import fs from 'node:fs'
import path from 'node:path'

/** Project folder where Brand Kit writes export zips. Gitignored. */
export function brandKitsDir(): string {
  const dir = path.join(process.cwd(), 'brand-kits')
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

export function writeBrandKitZip(filename: string, bytes: Uint8Array): string {
  const dest = path.join(brandKitsDir(), filename)
  fs.writeFileSync(dest, bytes)
  return dest
}
