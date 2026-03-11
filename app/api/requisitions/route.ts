// app/api/requisitions/route.ts
// GET  /api/requisitions  → list
// POST /api/requisitions  → create with multiple items

import { NextResponse }   from 'next/server'
import { auth }           from '@clerk/nextjs/server'
import { checkAnyRole }   from '@/utils/roles'
import {
  dbGetRequisitions,
  dbCreateRequisition,
} from '@/lib/requisition-queries'
import { RequisitionItemInput } from '@/types/requisition'

// ─── GET ─────────────────────────────────────────────────────
export async function GET(): Promise<NextResponse> {
  const { userId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })
  }

  const isPrivileged = await checkAnyRole(['assistant_manager', 'manager', 'admin'])
  const requisitions = await dbGetRequisitions(isPrivileged ? undefined : userId)

  return NextResponse.json(requisitions)
}

// ─── POST ────────────────────────────────────────────────────
// Expected body:
// {
//   title: string
//   items: Array<{
//     name:        string
//     description: string | null
//     quantity:    number      (positive integer)
//     unit_price:  number      (>= 0)
//   }>
// }
export async function POST(request: Request): Promise<NextResponse> {
  const { userId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 })
  }

  if (typeof body !== 'object' || body === null) {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  const { title, items } = body as Record<string, unknown>

  // ── Validate title ────────────────────────────────────────
  if (typeof title !== 'string' || !title.trim()) {
    return NextResponse.json({ error: 'Requisition title is required.' }, { status: 422 })
  }

  // ── Validate items ────────────────────────────────────────
  if (!Array.isArray(items) || items.length === 0) {
    return NextResponse.json(
      { error: 'At least one item is required.' },
      { status: 422 }
    )
  }

  const validatedItems: RequisitionItemInput[] = []

  for (let i = 0; i < items.length; i++) {
    const item = items[i]

    if (typeof item !== 'object' || item === null) {
      return NextResponse.json({ error: `Item ${i + 1} is invalid.` }, { status: 422 })
    }

    const { name, description, quantity, unit_price } = item as Record<string, unknown>

    if (typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: `Item ${i + 1}: name is required.` }, { status: 422 })
    }

    const qty = typeof quantity === 'number' ? quantity : parseInt(String(quantity ?? ''), 10)
    if (isNaN(qty) || qty < 1) {
      return NextResponse.json(
        { error: `Item ${i + 1}: quantity must be at least 1.` },
        { status: 422 }
      )
    }

    const price = typeof unit_price === 'number' ? unit_price : parseFloat(String(unit_price ?? ''))
    if (isNaN(price) || price < 0) {
      return NextResponse.json(
        { error: `Item ${i + 1}: unit price must be 0 or more.` },
        { status: 422 }
      )
    }

    validatedItems.push({
      name:        name.trim(),
      description: typeof description === 'string' && description.trim() ? description.trim() : null,
      quantity:    qty,
      unit_price:  price,
      sort_order:  i,
    })
  }

  // ── Persist ────────────────────────────────────────────────
  const { id, error } = await dbCreateRequisition({
    createdBy: userId,
    title:     title.trim(),
    items:     validatedItems,
  })

  if (error || !id) {
    return NextResponse.json({ error: error ?? 'Unknown error.' }, { status: 500 })
  }

  return NextResponse.json({ success: true, id }, { status: 201 })
}