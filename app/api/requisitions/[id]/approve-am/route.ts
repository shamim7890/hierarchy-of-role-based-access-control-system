// app/api/requisitions/[id]/approve-am/route.ts
// PATCH /api/requisitions/:id/approve-am
// Moves status: pending_am → pending_manager
// Allowed roles: assistant_manager, admin

import { NextResponse }             from 'next/server'
import { auth }                     from '@clerk/nextjs/server'
import { checkAnyRole }             from '@/utils/roles'
import {
  dbGetRequisitionStatus,
  dbApproveAsAM,
} from '@/lib/requisition-queries'

interface Params {
  params: Promise<{ id: string }>
}

export async function PATCH(request: Request, { params }: Params): Promise<NextResponse> {
  const { userId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })
  }

  const isAM = await checkAnyRole(['assistant_manager', 'admin'])
  if (!isAM) {
    return NextResponse.json(
      { error: 'Only an Assistant Manager can approve at this stage.' },
      { status: 403 }
    )
  }

  const { id } = await params

  const current = await dbGetRequisitionStatus(id)
  if (!current) {
    return NextResponse.json({ error: 'Requisition not found.' }, { status: 404 })
  }
  if (current.status !== 'pending_am') {
    return NextResponse.json(
      { error: 'This requisition is not awaiting AM approval.' },
      { status: 409 }
    )
  }

  let note: string | null = null
  try {
    const body = await request.json() as Record<string, unknown>
    note = typeof body.note === 'string' && body.note.trim()
      ? body.note.trim()
      : null
  } catch {
    // note is optional — a missing/empty body is fine
  }

  const { error } = await dbApproveAsAM({ id, approvedBy: userId, note })

  if (error) {
    return NextResponse.json({ error }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}