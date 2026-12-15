#!/usr/bin/env node
/**
 * Generates the Homebrew Channel manifest for a .ipk file.
 * Usage: node scripts/gen-manifest.mjs <path-to-ipk>
 * Output: writes <app-id>.manifest.json next to the .ipk
 */
import { createHash } from 'crypto'
import { readFileSync, writeFileSync, statSync } from 'fs'
import { basename, dirname, join } from 'path'

const ipkPath = process.argv[2]
if (!ipkPath) {
  console.error('Usage: node scripts/gen-manifest.mjs <ipk-path>')
  process.exit(1)
}

const appinfo = JSON.parse(readFileSync('appinfo.json', 'utf-8'))
const ipkData = readFileSync(ipkPath)
const sha256 = createHash('sha256').update(ipkData).digest('hex')
const size = statSync(ipkPath).size
const ipkFileName = basename(ipkPath)

const manifest = {
  id: appinfo.id,
  version: appinfo.version,
  type: appinfo.type || 'web',
  title: appinfo.title,
  appDescription: appinfo.appDescription || 'TypeType TV client for webOS',
  iconUri: `https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY || 'imclanker/typetype-webos'}/main/icon-256.png`,
  sourceUrl: `https://github.com/${process.env.GITHUB_REPOSITORY || 'imclanker/typetype-webos'}`,
  rootRequired: false,
  ipkUrl: ipkFileName,
  ipkHash: { sha256 },
  ipkSize: size,
}

const outPath = join(dirname(ipkPath), `${appinfo.id}.manifest.json`)
writeFileSync(outPath, JSON.stringify(manifest, null, 2) + '\n')
console.log(`Manifest written to ${outPath}`)
console.log(`SHA-256: ${sha256}`)
console.log(`Size: ${size} bytes`)
