import { NextResponse } from 'next/server'
import { isAdmin } from '@/lib/server/adminAuth'
import { storageConfigured, uploadAdImage } from '@/lib/server/adStore'

export const dynamic = 'force-dynamic'

// POST multipart/form-data { file, placement } → { url }
export async function POST(request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Please log in again.' }, { status: 401 })
  if (!storageConfigured()) {
    return NextResponse.json({ error: 'Storage is not connected. Connect a Vercel Blob store (BLOB_READ_WRITE_TOKEN).' }, { status: 503 })
  }
  const form = await request.formData().catch(() => null)
  const file = form?.get('file')
  if (!file || typeof file === 'string') return NextResponse.json({ error: 'No image received.' }, { status: 400 })
  try {
    const url = await uploadAdImage(file, form.get('placement'))
    return NextResponse.json({ url })
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Upload failed.' }, { status: 400 })
  }
}
