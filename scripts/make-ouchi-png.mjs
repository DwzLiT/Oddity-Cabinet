// Draws our own Ouchi illusion picture as a PNG (no downloads, no extra packages):
//   node scripts/make-ouchi-png.mjs
// Writes public/illusions/ouchi.png. Same bricks as src/illusions/Ouchi.jsx.
// Used as the card picture and as image_url when the illusion is saved to a hall
// (Wikimedia Commons has no Ouchi picture with a license we may use; e-mails can't show SVG).
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'

const W = 560
const H = 380
const BW = 24
const BH = 6
const R = 110

// One byte per pixel (greyscale): 0 = black, 255 = white. Each row starts with filter byte 0.
const raw = Buffer.alloc((W + 1) * H)
for (let y = 0; y < H; y++) {
  raw[y * (W + 1)] = 0
  for (let x = 0; x < W; x++) {
    const inDisc = (x + 0.5 - W / 2) ** 2 + (y + 0.5 - H / 2) ** 2 <= R * R
    const black = inDisc
      ? Math.floor(x / BH) % 2 === Math.floor(y / BW) % 2 // standing bricks
      : Math.floor(x / BW) % 2 === Math.floor(y / BH) % 2 // lying bricks
    raw[y * (W + 1) + 1 + x] = black ? 0 : 255
  }
}

// PNG chunks need a CRC-32 checksum.
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

const header = Buffer.alloc(13)
header.writeUInt32BE(W, 0)
header.writeUInt32BE(H, 4)
header[8] = 8 // bits per pixel
header[9] = 0 // greyscale
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', header),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
])

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'illusions', 'ouchi.png')
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, png)
console.log(`Wrote ${out} (${png.length} bytes)`)
