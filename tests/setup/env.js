// Makes the browser-only parts of lib/ run in Node without changing them.
//
// lib/loadScript.js normally injects <script> tags for CDN libraries; here it
// is replaced by a no-op, and the same libraries (same versions) are put on
// `window` the way the CDN scripts would.
import { vi } from 'vitest'
import { createRequire } from 'module'
// jsPDF (used by tests/fixtures/render.js to build input PDFs) must be loaded
// before `window` exists below, or it picks its browser build and fails in Node.
import 'jspdf'
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.js'
import mammoth from 'mammoth'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const require = createRequire(import.meta.url)

vi.mock('../../lib/loadScript.js', () => ({
  loadScript: async () => {},
  CDN: {
    pdfjs: 'pdfjs-dist (devDependency)',
    pdfjsWorker: require.resolve('pdfjs-dist/legacy/build/pdf.worker.js'),
    mammoth: 'mammoth (devDependency)',
    razorpay: 'not used in tests',
  },
}))

globalThis.window = globalThis.window || {}
window.pdfjsLib = pdfjsLib
// Browser build of mammoth accepts { arrayBuffer }; the Node build wants { buffer }.
// Same parsing code underneath — this only adapts the input argument.
window.mammoth = {
  extractRawText: ({ arrayBuffer }) => mammoth.extractRawText({ buffer: Buffer.from(arrayBuffer) }),
  convertToHtml: ({ arrayBuffer }, options) => mammoth.convertToHtml({ buffer: Buffer.from(arrayBuffer) }, options),
}

// The site loads its PDF fonts from /fonts/* (public/fonts). Serve those from
// disk; every other request goes to the real fetch.
const realFetch = globalThis.fetch
const fontsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public/fonts')
globalThis.fetch = async (url, init) => {
  if (typeof url === 'string' && url.startsWith('/fonts/')) {
    const file = path.join(fontsDir, path.basename(url))
    if (!fs.existsSync(file)) return new Response('not found', { status: 404 })
    return new Response(fs.readFileSync(file), { status: 200 })
  }
  return realFetch(url, init)
}
