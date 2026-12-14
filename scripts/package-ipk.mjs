#!/usr/bin/env node
/**
 * Packages the built web app into a webOS .ipk file.
 * Falls back to a plain zip if ares-cli is not available.
 */
import { execSync } from 'child_process'
import { existsSync, mkdirSync, copyFileSync, readdirSync, statSync } from 'fs'
import { join } from 'path'

const DIST = 'dist'
const PKG_DIR = 'dist-package'
const OUT_DIR = 'releases'
const APP_ID = 'video.typetype.tv.webos'

function copyDir(src: string, dest: string) {
  mkdirSync(dest, { recursive: true })
  for (const entry of readdirSync(src)) {
    const s = join(src, entry)
    const d = join(dest, entry)
    if (statSync(s).isDirectory()) {
      copyDir(s, d)
    } else {
      copyFileSync(s, d)
    }
  }
}

if (!existsSync(DIST)) {
  console.error('dist/ not found. Run "npm run build" first.')
  process.exit(1)
}

mkdirSync(PKG_DIR, { recursive: true })
copyDir(DIST, PKG_DIR)
copyFileSync('appinfo.json', join(PKG_DIR, 'appinfo.json'))
for (const icon of ['icon.png', 'largeIcon.png']) {
  if (existsSync(icon)) copyFileSync(icon, join(PKG_DIR, icon))
}

mkdirSync(OUT_DIR, { recursive: true })

try {
  execSync(`ares-package ${PKG_DIR} -o ${OUT_DIR}`, { stdio: 'inherit' })
  console.log('IPK packaged with ares-package')
} catch {
  const ipkPath = join(OUT_DIR, `${APP_ID}_0.10.0_all.ipk`)
  execSync(`cd ${PKG_DIR} && zip -r ../${ipkPath} .`, { stdio: 'inherit' })
  console.log(`IPK packaged as ${ipkPath}`)
}
