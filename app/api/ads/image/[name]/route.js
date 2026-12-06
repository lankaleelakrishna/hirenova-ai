import { readLocalImage } from '@/lib/server/adStore'

export const dynamic = 'force-dynamic'

const TYPES = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' }

// Serves ad images saved in local test mode (npm run dev without a Blob token).
export async function GET(_request, { params }) {
  const { name } = await params // a Promise in Next 15+, a plain object in 14
  const data = await readLocalImage(name)
  if (!data) return new Response('Not found', { status: 404 })
  const ext = name.split('.').pop().toLowerCase()
  return new Response(data, { headers: { 'Content-Type': TYPES[ext], 'Cache-Control': 'no-store' } })
}
