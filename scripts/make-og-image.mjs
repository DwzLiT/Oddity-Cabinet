// Draws the link-preview picture and the phone home-screen icon with the Edge browser that comes
// with Windows (no extra packages, nothing is downloaded to disk):
//   node scripts/make-og-image.mjs
// Writes public/og-image.png (1200×630, from scripts/og-image.html) and
// public/apple-touch-icon.png (180×180, from public/favicon.svg).
// Only our own local files are opened. Edge loads the same Google Fonts the site uses into a
// throw-away browser profile, which is deleted at the end.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const publicDir = join(root, 'public')

const edge = [
  process.env.EDGE_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].find((p) => p && existsSync(p))
if (!edge) throw new Error('Microsoft Edge not found: set EDGE_PATH to the full path of msedge.exe')

// A fresh, empty browser profile, so this never touches your own Edge profile, cookies or logins.
const profile = mkdtempSync(join(tmpdir(), 'oddity-og-edge-'))

function screenshot(url, outFile, width, height) {
  rmSync(outFile, { force: true }) // so an old picture can't pass the check below
  execFileSync(edge, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--disable-extensions',
    `--user-data-dir=${profile}`,
    `--window-size=${width},${height}`,
    '--virtual-time-budget=10000', // gives the web fonts time to load before the picture is taken
    `--screenshot=${outFile}`,
    url,
  ], { stdio: 'ignore', timeout: 60_000 })
  if (!existsSync(outFile) || statSync(outFile).size === 0) throw new Error(`Edge wrote no picture: ${outFile}`)
  // PNG header: width and height are big-endian numbers at bytes 16 and 20.
  const head = readFileSync(outFile).subarray(0, 24)
  console.log(`Wrote ${outFile} (${head.readUInt32BE(16)}×${head.readUInt32BE(20)})`)
}

try {
  screenshot(pathToFileURL(join(root, 'scripts', 'og-image.html')).href, join(publicDir, 'og-image.png'), 1200, 630)

  // iPhones ignore SVG icons, so the favicon is also drawn as a PNG on a full square
  // (iOS rounds the corners itself).
  const svg = readFileSync(join(publicDir, 'favicon.svg'), 'utf8').replace('<svg ', '<svg width="180" height="180" ')
  const page = `<!doctype html><html><body style="margin:0;background:#13100c">${svg}</body></html>`
  screenshot(`data:text/html;base64,${Buffer.from(page).toString('base64')}`, join(publicDir, 'apple-touch-icon.png'), 180, 180)
} finally {
  rmSync(profile, { recursive: true, force: true })
}
