// app/api/requisitions/[id]/approve-manager/route.ts
// PATCH /api/requisitions/:id/approve-manager
// Moves status: pending_manager → approved
// Allowed roles: manager, admin

import { NextResponse }             from 'next/server'
import { auth }                     from '@clerk/nextjs/server'
import { checkAnyRole }             from '@/utils/roles'
import {
  dbGetRequisitionStatus,
  dbApproveAsManager,
} from '@/lib/requisition-queries'

interface Params {
  params: Promise<{ id: string }>
}

export async function PATCH(request: Request, { params }: Params): Promise<NextResponse> {
  const { userId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })
  }

  const isManager = await checkAnyRole(['manager', 'admin'])
  if (!isManager) {
    return NextResponse.json(
      { error: 'Only a Manager can approve at this stage.' },
      { status: 403 }
    )
  }

  const { id } = await params

  const current = await dbGetRequisitionStatus(id)
  if (!current) {
    return NextResponse.json({ error: 'Requisition not found.' }, { status: 404 })
  }
  if (current.status !== 'pending_manager') {
    return NextResponse.json(
      { error: 'This requisition is not awaiting Manager approval.' },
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
    // note is optional
  }

  const { error } = await dbApproveAsManager({ id, approvedBy: userId, note })

  if (error) {
    return NextResponse.json({ error }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}