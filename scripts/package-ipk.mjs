#!/usr/bin/env node
/**
 * Packages the built web app into a webOS .ipk file.
 *
 * A webOS .ipk is a Unix `ar` archive (same structure as a Debian .deb) containing:
 *   - debian-binary   (text file containing "2.0")
 *   - control.tar.gz  (package metadata: control file)
 *   - data.tar.gz     (the actual app files)
 *
 * This mirrors what `ares-package` from @webos-tools/cli produces.
 */
import { execSync } from 'child_process'
import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync, rmSync } from 'fs'
import { join } from 'path'

const DIST = 'dist'
const OUT_DIR = 'releases'
const TMP_DIR = '.ipk-tmp'

function run(cmd: string, opts: { cwd?: string } = {}) {
  execSync(cmd, { stdio: 'inherit', cwd: opts.cwd })
}

if (!existsSync(DIST)) {
  console.error('dist/ not found. Run "npm run build" first.')
  process.exit(1)
}

const appinfo = JSON.parse(readFileSync('appinfo.json', 'utf-8'))
const APP_ID = appinfo.id
const VERSION = appinfo.version
const IPK_NAME = `${APP_ID}_${VERSION}_all.ipk`

rmSync(TMP_DIR, { recursive: true, force: true })
mkdirSync(join(TMP_DIR, 'control'), { recursive: true })
mkdirSync(join(TMP_DIR, 'data'), { recursive: true })
mkdirSync(OUT_DIR, { recursive: true })

// Copy app files into data/
function copyDir(src: string, dest: string) {
  mkdirSync(dest, { recursive: true })
  for (const entry of readdirSync(src)) {
    const s = join(src, entry)
    const d = join(dest, entry)
    if (statSync(s).isDirectory()) {
      copyDir(s, d)
    } else {
      execSync(`cp "${s}" "${d}"`)
    }
  }
}
copyDir(DIST, join(TMP_DIR, 'data'))
for (const f of ['appinfo.json', 'icon.png', 'largeIcon.png']) {
  if (existsSync(f)) execSync(`cp "${f}" "${join(TMP_DIR, 'data', f)}"`)
}

// Create control file
const controlContent = [
  `Package: ${APP_ID}`,
  `Version: ${VERSION}`,
  'Section: misc',
  'Priority: optional',
  'Architecture: all',
  'OS: webos',
  `Maintainer: TypeType`,
  `Description: ${appinfo.title || 'TypeType TV'} - webOS TV client for TypeType`,
  '',
].join('\n')
writeFileSync(join(TMP_DIR, 'control', 'control'), controlContent)

// Create debian-binary
writeFileSync(join(TMP_DIR, 'debian-binary'), '2.0\n')

// Create tar.gz files
run(`tar --format=gnu --numeric-owner --sort=name -czf "${join(TMP_DIR, 'control.tar.gz')}" -C "${join(TMP_DIR, 'control')}" .`)
run(`tar --format=gnu --numeric-owner --sort=name -czf "${join(TMP_DIR, 'data.tar.gz')}" -C "${join(TMP_DIR, 'data')}" .`)

// Create ar archive (the .ipk)
const ipkPath = join(OUT_DIR, IPK_NAME)
run(`ar rc "${ipkPath}" "${join(TMP_DIR, 'debian-binary')}" "${join(TMP_DIR, 'control.tar.gz')}" "${join(TMP_DIR, 'data.tar.gz')}"`)

// Clean up
rmSync(TMP_DIR, { recursive: true, force: true })

console.log(`Created ${ipkPath}`)
