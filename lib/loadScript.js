// Load a <script> from a CDN once and resolve when it is ready.
const cache = {}

export function loadScript(src) {
  if (typeof window === 'undefined') return Promise.reject(new Error('Browser only'))
  if (cache[src]) return cache[src]
  cache[src] = new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = src
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => {
      delete cache[src]
      reject(new Error('Could not load ' + src + '. Check your internet connection.'))
    }
    document.body.appendChild(s)
  })
  return cache[src]
}

export const CDN = {
  pdfjs: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  pdfjsWorker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
  mammoth: 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js',
  jspdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  razorpay: 'https://checkout.razorpay.com/v1/checkout.js',
}
