// app/api/requisitions/[id]/route.ts
// GET /api/requisitions/:id → single requisition with items

import { NextResponse }         from 'next/server'
import { auth }                 from '@clerk/nextjs/server'
import { checkAnyRole }         from '@/utils/roles'
import { dbGetRequisitionById } from '@/lib/requisition-queries'

interface Params {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, { params }: Params): Promise<NextResponse> {
  const { userId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })
  }

  const { id } = await params

  const isPrivileged = await checkAnyRole(['assistant_manager', 'manager', 'admin'])

  const requisition = await dbGetRequisitionById(
    id,
    isPrivileged ? undefined : userId
  )

  if (!requisition) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 })
  }

  return NextResponse.json(requisition)
}