// Prepares owner-supplied photos for the public website.
//
//   node scripts/site-photos.mjs
//
// Reads every image in site-photos/inbox/ and writes a web copy to
// public/site/photos/<name>.jpg: at most 2000 px wide, JPEG, with ALL
// metadata removed. Phone photos carry GPS coordinates, and a job photo
// published with them would give away a client's address. The originals stay
// in the inbox, which is git-ignored, and never enter public/.
//
// After running it, point a photo slot at the file in src/content/site/*.ts:
//   photo: { file: 'club-ceiling.jpg', alt: '...' }
//
// HEIC files from iPhones are not supported by the bundled image library:
// export them as JPEG first (the script lists any it had to skip).
import { mkdir, readdir } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const inbox = path.resolve('site-photos/inbox')
const out = path.resolve('public/site/photos')
const SUPPORTED = /\.(jpe?g|png|webp|tiff?)$/i

/** "IMG 0412 (Club ceiling).JPG" becomes "img-0412-club-ceiling". */
const slug = (name) =>
  path
    .parse(name)
    .name.toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

let entries
try {
  entries = await readdir(inbox)
} catch {
  console.error(`No inbox folder. Create ${inbox} and put the photos in it.`)
  process.exit(1)
}

const files = entries.filter((f) => SUPPORTED.test(f))
const skipped = entries.filter((f) => !SUPPORTED.test(f) && !f.startsWith('.'))

await mkdir(out, { recursive: true })

for (const file of files) {
  const target = path.join(out, `${slug(file)}.jpg`)
  // rotate() with no argument applies the camera's orientation before the
  // metadata is dropped, so portrait photos stay upright. sharp writes no
  // metadata unless asked to.
  const info = await sharp(path.join(inbox, file))
    .rotate()
    .resize({ width: 2000, withoutEnlargement: true })
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(target)

  // Belt and braces: refuse to leave a file behind that still carries any.
  const meta = await sharp(target).metadata()
  if (meta.exif || meta.xmp || meta.iptc) {
    throw new Error(`${target} still carries metadata. Do not publish it.`)
  }
  console.log(
    `${file} -> ${path.relative('.', target)} (${info.width}x${info.height}, ${Math.round(info.size / 1024)} KB)`
  )
}

console.log(`${files.length} photo(s) prepared.`)
if (skipped.length > 0) {
  console.log(`Skipped (unsupported type): ${skipped.join(', ')}`)
}
