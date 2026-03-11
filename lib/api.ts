// lib/api.ts
// Server-side fetch helpers for Server Components.

import { headers }               from 'next/headers'
import { RequisitionWithCreator, RequisitionWithItems } from '@/types/requisition'
import { DashboardCounts }        from '@/lib/requisition-queries'

function baseUrl(): string {
  return process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'
}

async function authHeaders(): Promise<HeadersInit> {
  const incoming = await headers()
  const cookie   = incoming.get('cookie') ?? ''
  return { cookie, 'Content-Type': 'application/json' }
}

export async function apiFetchRequisitions(): Promise<RequisitionWithCreator[]> {
  try {
    const res = await fetch(`${baseUrl()}/api/requisitions`, {
      headers: await authHeaders(),
      cache:   'no-store',
    })
    if (!res.ok) return []
    return res.json() as Promise<RequisitionWithCreator[]>
  } catch (err) {
    console.error('apiFetchRequisitions:', err)
    return []
  }
}

// Returns the full requisition including items array
export async function apiFetchRequisitionById(
  id: string
): Promise<RequisitionWithItems | null> {
  try {
    const res = await fetch(`${baseUrl()}/api/requisitions/${id}`, {
      headers: await authHeaders(),
      cache:   'no-store',
    })
    if (!res.ok) return null
    return res.json() as Promise<RequisitionWithItems>
  } catch (err) {
    console.error('apiFetchRequisitionById:', err)
    return null
  }
}

export async function apiFetchCounts(): Promise<DashboardCounts> {
  const empty: DashboardCounts = {
    total: 0, pending_am: 0, pending_manager: 0, approved: 0, rejected: 0,
  }
  try {
    const res = await fetch(`${baseUrl()}/api/requisitions/counts`, {
      headers: await authHeaders(),
      cache:   'no-store',
    })
    if (!res.ok) return empty
    return res.json() as Promise<DashboardCounts>
  } catch (err) {
    console.error('apiFetchCounts:', err)
    return empty
  }
}