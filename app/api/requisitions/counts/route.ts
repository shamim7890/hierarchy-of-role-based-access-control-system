// app/api/requisitions/counts/route.ts
// GET /api/requisitions/counts → status counts for the dashboard

import { NextResponse } from 'next/server'
import { auth }         from '@clerk/nextjs/server'
import { checkAnyRole } from '@/utils/roles'
import { dbGetCounts }  from '@/lib/requisition-queries'

export async function GET(): Promise<NextResponse> {
  const { userId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })
  }

  const isPrivileged = await checkAnyRole(['assistant_manager', 'manager', 'admin'])

  const counts = await dbGetCounts(isPrivileged ? undefined : userId)

  return NextResponse.json(counts)
}