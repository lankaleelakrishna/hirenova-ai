import './globals.css'
import { Toaster } from 'sonner'
import WhatsAppButton from '@/components/WhatsAppButton'

const BASE = process.env.NEXT_PUBLIC_BASE_URL || 'https://gethirenova.com'

export const metadata = {
  title: 'HireNova AI — Free ATS Resume Score & ATS-Friendly Resume',
  description: 'Check your resume ATS score for free. Convert it into an ATS-friendly LaTeX resume and download it instantly for ₹49.',
  metadataBase: new URL(BASE),
  openGraph: {
    title: 'HireNova AI — Free ATS Resume Checker',
    description: 'Free ATS score in seconds. ATS-friendly LaTeX resume download for ₹49.',
    url: BASE,
    siteName: 'HireNova AI',
    type: 'website',
    locale: 'en_IN',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'HireNova AI — Free ATS Resume Checker',
    description: 'Free ATS score + instant ATS-friendly resume download.',
  },
  robots: { index: true, follow: true },
  // 🔍 SEO verification tags — rendered into <head> of every page
  // Google Search Console: supports either HTML-file method (served at /public/google...html)
  // or HTML-tag method (paste the content token from GSC into GOOGLE_SITE_VERIFICATION env var).
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
  },
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{__html:'window.addEventListener("error",function(e){if(e.error instanceof DOMException&&e.error.name==="DataCloneError"&&e.message&&e.message.includes("PerformanceServerTiming")){e.stopImmediatePropagation();e.preventDefault()}},true);'}} />
      </head>
      <body style={{ fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif' }}>
        {children}
        <Toaster position="top-right" richColors closeButton />
        <WhatsAppButton />
      </body>
    </html>
  )
}
