import 'server-only'
import fs from 'fs/promises'
import path from 'path'
import crypto from 'crypto'
import { put, get, del } from '@vercel/blob'
import { ADS, sanitizeAds } from '@/lib/ads'
import { sniffImageType } from '@/lib/fileSignature'

// Ads are stored as one JSON file in Vercel Blob; uploaded images live
// next to it under ads/images/. Needs BLOB_READ_WRITE_TOKEN, which Vercel adds
// automatically when a Blob store is connected to the project.
//
// Local test mode: when running `npm run dev` without a Blob token, ads and
// images are saved in the .local-ads/ folder instead (never used in production).

const ADS_FILE = 'ads/ads.json'
export const LOCAL_DIR = path.join(process.cwd(), '.local-ads')
const LOCAL_IMAGES = path.join(LOCAL_DIR, 'images')
const LOCAL_ADS_FILE = path.join(LOCAL_DIR, 'ads.json')

/** 'blob' | 'local' | 'none' */
export function storageMode() {
  if (process.env.BLOB_READ_WRITE_TOKEN) return 'blob'
  if (process.env.NODE_ENV !== 'production') return 'local'
  return 'none'
}

export function storageConfigured() {
  return storageMode() !== 'none'
}

export async function readAds() {
  const mode = storageMode()
  if (mode === 'none') return sanitizeAds(ADS)
  if (mode === 'local') {
    try {
      return sanitizeAds(JSON.parse(await fs.readFile(LOCAL_ADS_FILE, 'utf8')))
    } catch {
      return sanitizeAds(ADS)
    }
  }
  try {
    const res = await get(ADS_FILE, { access: 'public', useCache: false })
    if (!res || res.statusCode !== 200) return sanitizeAds(ADS)
    const json = JSON.parse(await new Response(res.stream).text())
    return sanitizeAds(json)
  } catch (err) {
    console.error('readAds failed:', err)
    return sanitizeAds(ADS)
  }
}

export async function saveAds(input) {
  const previous = await readAds()
  const ads = sanitizeAds(input)
  const inUse = new Set(Object.values(ads).map(a => a.image))

  if (storageMode() === 'local') {
    await fs.mkdir(LOCAL_DIR, { recursive: true })
    await fs.writeFile(LOCAL_ADS_FILE, JSON.stringify(ads, null, 2))
    for (const a of Object.values(previous)) {
      if (a.image?.startsWith('/api/ads/image/') && !inUse.has(a.image)) {
        await fs.unlink(path.join(LOCAL_IMAGES, path.basename(a.image))).catch(() => {})
      }
    }
    return ads
  }

  await put(ADS_FILE, JSON.stringify(ads, null, 2), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60,
  })

  // Remove uploaded images that are no longer used by any ad.
  const unused = Object.values(previous)
    .map(a => a.image)
    .filter(url => url && !inUse.has(url) && url.includes('.blob.vercel-storage.com/ads/images/'))
  if (unused.length) await del(unused).catch(err => console.error('cleanup failed:', err))

  return ads
}

export const IMAGE_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024 // Vercel limits request bodies to 4.5 MB

export async function uploadAdImage(file, placement) {
  if (!IMAGE_TYPES[file.type]) throw new Error('Use a PNG, JPG, WEBP or GIF image.')
  if (file.size > MAX_IMAGE_BYTES) throw new Error('Image must be 4 MB or smaller.')
  // Trust the file's bytes, not the type the browser reported.
  const bytes = Buffer.from(await file.arrayBuffer())
  const type = sniffImageType(new Uint8Array(bytes))
  if (!type) throw new Error('This file is not a valid PNG, JPG, WEBP or GIF image.')
  const ext = IMAGE_TYPES[type]
  const safePlacement = String(placement || 'ad').replace(/[^a-z0-9-]/gi, '').slice(0, 30) || 'ad'
  if (storageMode() === 'local') {
    const name = `${safePlacement}-${crypto.randomBytes(6).toString('hex')}.${ext}`
    await fs.mkdir(LOCAL_IMAGES, { recursive: true })
    await fs.writeFile(path.join(LOCAL_IMAGES, name), bytes)
    return `/api/ads/image/${name}`
  }
  const blob = await put(`ads/images/${safePlacement}.${ext}`, bytes, {
    access: 'public',
    contentType: type,
    addRandomSuffix: true,
  })
  return blob.url
}

/** Reads a locally saved image (local test mode only). */
export async function readLocalImage(name) {
  if (storageMode() !== 'local' || !/^[a-z0-9-]+\.(png|jpg|webp|gif)$/i.test(name)) return null
  try {
    return await fs.readFile(path.join(LOCAL_IMAGES, name))
  } catch {
    return null
  }
}
