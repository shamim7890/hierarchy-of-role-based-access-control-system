// lib/requisition-queries.ts

import { supabaseAdmin } from '@/lib/supabase'
import {
  Requisition,
  RequisitionItem,
  RequisitionItemInput,
  RequisitionStatus,
  RequisitionWithCreator,
  RequisitionWithItems,
} from '@/types/requisition'

const CREATOR_SELECT     = 'creator:users!created_by(first_name, last_name, email)'
// List queries only need total_price per item to compute the grand total
const ITEMS_TOTAL_SELECT = 'items:requisition_items(total_price)'
// Detail query fetches all item fields
const ITEMS_SELECT       = 'items:requisition_items(id, requisition_id, name, description, quantity, unit_price, total_price, sort_order, created_at)'

// ─────────────────────────────────────────────────────────────
// INSERT — requisition + its items in a transaction-like sequence
// Supabase doesn't expose raw transactions in the JS client, so
// we insert the parent first, then items. If items fail we log
// the orphaned requisition id so it can be cleaned up manually.
// ─────────────────────────────────────────────────────────────
export async function dbCreateRequisition(params: {
  createdBy: string
  title:     string
  items:     RequisitionItemInput[]
}): Promise<{ id: string | null; error: string | null }> {
  // 1. Insert requisition header
  const { data: reqData, error: reqError } = await supabaseAdmin
    .from('requisitions')
    .insert({
      created_by: params.createdBy,
      title:      params.title,
      status:     'pending_am' satisfies RequisitionStatus,
    })
    .select('id')
    .single()

  if (reqError || !reqData) {
    console.error('dbCreateRequisition — header insert:', reqError)
    return { id: null, error: 'Failed to create requisition.' }
  }

  const requisitionId = (reqData as { id: string }).id

  // 2. Insert all items linked to the new requisition
  const itemRows = params.items.map((item, i) => ({
    requisition_id: requisitionId,
    name:           item.name,
    description:    item.description,
    quantity:       item.quantity,
    unit_price:     item.unit_price,
    sort_order:     item.sort_order ?? i,
  }))

  const { error: itemsError } = await supabaseAdmin
    .from('requisition_items')
    .insert(itemRows)

  if (itemsError) {
    console.error('dbCreateRequisition — items insert (orphan id:', requisitionId, '):', itemsError)
    return { id: null, error: 'Failed to save line items.' }
  }

  return { id: requisitionId, error: null }
}

// ─────────────────────────────────────────────────────────────
// SELECT — list with creator (no items — too heavy for lists)
// ─────────────────────────────────────────────────────────────
export async function dbGetRequisitions(
  forUserId?: string
): Promise<RequisitionWithCreator[]> {
  let query = supabaseAdmin
    .from('requisitions')
    .select(`*, ${CREATOR_SELECT}, ${ITEMS_TOTAL_SELECT}`)
    .order('created_at', { ascending: false })

  if (forUserId) {
    query = query.eq('created_by', forUserId)
  }

  const { data, error } = await query

  if (error) {
    console.error('dbGetRequisitions:', error)
    return []
  }

  return (data ?? []) as RequisitionWithCreator[]
}

// ─────────────────────────────────────────────────────────────
// SELECT — single with creator + items
// ─────────────────────────────────────────────────────────────
export async function dbGetRequisitionById(
  id:         string,
  forUserId?: string
): Promise<RequisitionWithItems | null> {
  let query = supabaseAdmin
    .from('requisitions')
    .select(`*, ${CREATOR_SELECT}, ${ITEMS_SELECT}`)
    .eq('id', id)
    .order('sort_order', { referencedTable: 'requisition_items', ascending: true })

  if (forUserId) {
    query = query.eq('created_by', forUserId)
  }

  const { data, error } = await query.single()

  if (error) {
    if (error.code !== 'PGRST116') {
      console.error('dbGetRequisitionById:', error)
    }
    return null
  }

  return data as unknown as RequisitionWithItems
}

// ─────────────────────────────────────────────────────────────
// SELECT — status only (for pre-mutation validation)
// ─────────────────────────────────────────────────────────────
export async function dbGetRequisitionStatus(
  id: string
): Promise<Pick<Requisition, 'id' | 'status'> | null> {
  const { data, error } = await supabaseAdmin
    .from('requisitions')
    .select('id, status')
    .eq('id', id)
    .single()

  if (error) return null

  return data as Pick<Requisition, 'id' | 'status'>
}

// ─────────────────────────────────────────────────────────────
// UPDATE — approve stage 1 (pending_am → pending_manager)
// ─────────────────────────────────────────────────────────────
export async function dbApproveAsAM(params: {
  id:         string
  approvedBy: string
  note:       string | null
}): Promise<{ error: string | null }> {
  const { error } = await supabaseAdmin
    .from('requisitions')
    .update({
      status:         'pending_manager' satisfies RequisitionStatus,
      am_approved_by: params.approvedBy,
      am_approved_at: new Date().toISOString(),
      am_note:        params.note,
    })
    .eq('id', params.id)

  if (error) {
    console.error('dbApproveAsAM:', error)
    return { error: 'Database update failed.' }
  }
  return { error: null }
}

// ─────────────────────────────────────────────────────────────
// UPDATE — approve stage 2 (pending_manager → approved)
// ─────────────────────────────────────────────────────────────
export async function dbApproveAsManager(params: {
  id:         string
  approvedBy: string
  note:       string | null
}): Promise<{ error: string | null }> {
  const { error } = await supabaseAdmin
    .from('requisitions')
    .update({
      status:              'approved' satisfies RequisitionStatus,
      manager_approved_by: params.approvedBy,
      manager_approved_at: new Date().toISOString(),
      manager_note:        params.note,
    })
    .eq('id', params.id)

  if (error) {
    console.error('dbApproveAsManager:', error)
    return { error: 'Database update failed.' }
  }
  return { error: null }
}

// ─────────────────────────────────────────────────────────────
// UPDATE — reject
// ─────────────────────────────────────────────────────────────
export async function dbRejectRequisition(params: {
  id:         string
  rejectedBy: string
  note:       string
}): Promise<{ error: string | null }> {
  const { error } = await supabaseAdmin
    .from('requisitions')
    .update({
      status:         'rejected' satisfies RequisitionStatus,
      rejected_by:    params.rejectedBy,
      rejected_at:    new Date().toISOString(),
      rejection_note: params.note,
    })
    .eq('id', params.id)

  if (error) {
    console.error('dbRejectRequisition:', error)
    return { error: 'Database update failed.' }
  }
  return { error: null }
}

// ─────────────────────────────────────────────────────────────
// SELECT — dashboard counts
// ─────────────────────────────────────────────────────────────
export interface DashboardCounts {
  total:           number
  pending_am:      number
  pending_manager: number
  approved:        number
  rejected:        number
}

export async function dbGetCounts(
  forUserId?: string
): Promise<DashboardCounts> {
  const empty: DashboardCounts = {
    total: 0, pending_am: 0, pending_manager: 0, approved: 0, rejected: 0,
  }

  let query = supabaseAdmin.from('requisitions').select('status')
  if (forUserId) {
    query = query.eq('created_by', forUserId)
  }

  const { data, error } = await query

  if (error || !data) return empty

  return (data as Pick<Requisition, 'status'>[]).reduce<DashboardCounts>(
    (acc, row) => {
      acc.total++
      acc[row.status]++
      return acc
    },
    { total: 0, pending_am: 0, pending_manager: 0, approved: 0, rejected: 0 }
  )
}