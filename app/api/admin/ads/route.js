import { NextResponse } from 'next/server'
import { isAdmin } from '@/lib/server/adminAuth'
import { readAds, saveAds, storageConfigured } from '@/lib/server/adStore'

export const dynamic = 'force-dynamic'

const unauthorized = () => NextResponse.json({ error: 'Please log in again.' }, { status: 401 })

export async function GET() {
  if (!(await isAdmin())) return unauthorized()
  return NextResponse.json(await readAds(), { headers: { 'Cache-Control': 'no-store' } })
}

export async function PUT(request) {
  if (!(await isAdmin())) return unauthorized()
  if (!storageConfigured()) {
    return NextResponse.json({ error: 'Storage is not connected. Connect a Vercel Blob store (BLOB_READ_WRITE_TOKEN).' }, { status: 503 })
  }
  const body = await request.json().catch(() => null)
  if (!body) return NextResponse.json({ error: 'Invalid data.' }, { status: 400 })
  try {
    return NextResponse.json(await saveAds(body))
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Could not save. Please try again.' }, { status: 500 })
  }
}
