import { NextResponse } from 'next/server'
import { readAds } from '@/lib/server/adStore'

export const dynamic = 'force-dynamic'

// Public: the ad slots on the website read their content from here.
export async function GET() {
  const ads = await readAds()
  return NextResponse.json(ads, {
    headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=300' },
  })
}
