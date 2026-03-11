// app/api/requisitions/[id]/reject/route.ts
// PATCH /api/requisitions/:id/reject
// Allowed roles:
//   assistant_manager → only when status is pending_am
//   manager           → only when status is pending_manager
//   admin             → either open stage

import { NextResponse }             from 'next/server'
import { auth }                     from '@clerk/nextjs/server'
import { checkAnyRole, checkRole }  from '@/utils/roles'
import {
  dbGetRequisitionStatus,
  dbRejectRequisition,
} from '@/lib/requisition-queries'

interface Params {
  params: Promise<{ id: string }>
}

export async function PATCH(request: Request, { params }: Params): Promise<NextResponse> {
  const { userId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })
  }

  const canReject = await checkAnyRole(['assistant_manager', 'manager', 'admin'])
  if (!canReject) {
    return NextResponse.json(
      { error: 'You do not have permission to reject requisitions.' },
      { status: 403 }
    )
  }

  // Parse body — note is required for rejections
  let note: string
  try {
    const body = await request.json() as Record<string, unknown>
    if (typeof body.note !== 'string' || !body.note.trim()) {
      return NextResponse.json(
        { error: 'A rejection reason is required.' },
        { status: 422 }
      )
    }
    note = body.note.trim()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 })
  }

  const { id } = await params

  const current = await dbGetRequisitionStatus(id)
  if (!current) {
    return NextResponse.json({ error: 'Requisition not found.' }, { status: 404 })
  }

  const { status } = current

  if (status === 'approved' || status === 'rejected') {
    return NextResponse.json(
      { error: 'This requisition has already been finalised.' },
      { status: 409 }
    )
  }

  // Stage-gating: non-admin roles can only reject at their own stage
  const isAdmin   = await checkRole('admin')

  if (!isAdmin) {
    const isAM      = await checkAnyRole(['assistant_manager'])
    const isManager = await checkAnyRole(['manager'])

    if (isAM && status !== 'pending_am') {
      return NextResponse.json(
        { error: 'You can only reject requisitions pending your approval.' },
        { status: 403 }
      )
    }
    if (isManager && status !== 'pending_manager') {
      return NextResponse.json(
        { error: 'You can only reject requisitions pending your approval.' },
        { status: 403 }
      )
    }
  }

  const { error } = await dbRejectRequisition({ id, rejectedBy: userId, note })

  if (error) {
    return NextResponse.json({ error }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}