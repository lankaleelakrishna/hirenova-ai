import { NextResponse } from 'next/server'
import { adminConfigured, isAdmin } from '@/lib/server/adminAuth'
import { storageConfigured, storageMode } from '@/lib/server/adStore'

export const dynamic = 'force-dynamic'

export async function GET() {
  return NextResponse.json(
    { admin: await isAdmin(), adminConfigured: adminConfigured(), storageConfigured: storageConfigured(), storageMode: storageMode() },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
