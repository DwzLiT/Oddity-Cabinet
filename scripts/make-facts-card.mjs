// Lays the exact text of the "Oddity Cabinet skaičiais" card (scripts/facts-card.html) over a background
// picture and saves a PNG with the Edge browser that comes with Windows (no extra packages):
//   node scripts/make-facts-card.mjs "C:\…\fonas.png" ["C:\…\faktu-kortele.png"]
// The card gets the background's size. Without an output path it is saved next to the background as
// faktu-kortele.png. Nothing is downloaded to disk: Edge opens only these local files and loads the same
// Google Fonts the site uses into a throw-away browser profile, which is deleted at the end.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const [bgArg, outArg] = process.argv.slice(2)
if (!bgArg) {
  console.error('Usage: node scripts/make-facts-card.mjs <background.png|.jpg> [output.png]')
  process.exit(1)
}
const background = resolve(bgArg)
const output = resolve(outArg || join(dirname(background), 'faktu-kortele.png'))
if (!existsSync(background)) throw new Error(`Background not found: ${background}`)
if (extname(output).toLowerCase() !== '.png') throw new Error('The output must be a .png file')
if (output === background) throw new Error('The output would overwrite the background')

// Width and height straight from the file header (PNG or JPEG), so the card matches the picture.
function imageSize(file) {
  const b = readFileSync(file)
  if (b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) { i++; continue }
      const marker = b[i + 1]
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) }
      }
      i += 2 + b.readUInt16BE(i + 2)
    }
  }
  throw new Error('The background must be a PNG or JPEG picture')
}
const { w, h } = imageSize(background)
if (!(w >= 300 && w <= 4096 && h >= 300 && h <= 4096)) throw new Error(`Unexpected picture size ${w}×${h}`)

const edge = [
  process.env.EDGE_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].find((p) => p && existsSync(p))
if (!edge) throw new Error('Microsoft Edge not found: set EDGE_PATH to the full path of msedge.exe')

// A fresh, empty browser profile, so this never touches your own Edge profile, cookies or logins.
const profile = mkdtempSync(join(tmpdir(), 'oddity-card-edge-'))
try {
  rmSync(output, { force: true }) // so an old card can't pass the check below
  const page = `${pathToFileURL(join(root, 'scripts', 'facts-card.html')).href}#bg=${pathToFileURL(background).href}`
  execFileSync(edge, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--disable-extensions',
    `--user-data-dir=${profile}`,
    `--window-size=${w},${h}`,
    '--virtual-time-budget=10000', // gives the web fonts and the picture time to load
    `--screenshot=${output}`,
    page,
  ], { stdio: 'ignore', timeout: 60_000 })
  if (!existsSync(output) || statSync(output).size === 0) throw new Error(`Edge wrote no picture: ${output}`)
  console.log(`Wrote ${output} (${w}×${h})`)
} finally {
  rmSync(profile, { recursive: true, force: true })
}
