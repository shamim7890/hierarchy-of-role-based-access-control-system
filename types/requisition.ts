// types/requisition.ts

export type RequisitionStatus =
  | 'pending_am'
  | 'pending_manager'
  | 'approved'
  | 'rejected'

// ── Requisition row (no amount/description — those live on items) ──
export interface Requisition {
  id:                   string
  created_by:           string
  title:                string
  status:               RequisitionStatus

  am_approved_by:       string | null
  am_approved_at:       string | null
  am_note:              string | null

  manager_approved_by:  string | null
  manager_approved_at:  string | null
  manager_note:         string | null

  rejected_by:          string | null
  rejected_at:          string | null
  rejection_note:       string | null

  created_at:           string
  updated_at:           string
}

// ── Line item row ──────────────────────────────────────────────
export interface RequisitionItem {
  id:              string
  requisition_id:  string
  name:            string
  description:     string | null
  quantity:        number
  unit_price:      number
  total_price:     number   // generated column: quantity * unit_price
  sort_order:      number
  created_at:      string
}

// ── Input shape for creating items (no generated fields) ───────
export interface RequisitionItemInput {
  name:        string
  description: string | null
  quantity:    number
  unit_price:  number
  sort_order:  number
}

// ── Creator profile joined onto a requisition ──────────────────
export interface RequisitionCreator {
  first_name: string | null
  last_name:  string | null
  email:      string
}

// ── Full requisition with items + creator ──────────────────────
// items is always fetched — even on list queries we select total_price
// so we can display the grand total without a separate detail fetch.
export interface RequisitionWithCreator extends Requisition {
  creator: RequisitionCreator | null
  items:   Pick<RequisitionItem, 'total_price'>[]
}

export interface RequisitionWithItems extends RequisitionWithCreator {
  items: RequisitionItem[]   // full items on the detail view
}

// ── Computed total across all items ───────────────────────────
export function computeTotal(items: Pick<RequisitionItem, 'total_price'>[]): number {
  return items.reduce((sum, item) => sum + item.total_price, 0)
}

// ─────────────────────────────────────────────────────────────
// Status config
// ─────────────────────────────────────────────────────────────
export const STATUS_CONFIG: Record<
  RequisitionStatus,
  { label: string; colour: string; bg: string; border: string }
> = {
  pending_am: {
    label:  'Pending AM Approval',
    colour: 'text-amber-400',
    bg:     'bg-amber-400/10',
    border: 'border-amber-400/20',
  },
  pending_manager: {
    label:  'Pending Manager Approval',
    colour: 'text-blue-400',
    bg:     'bg-blue-400/10',
    border: 'border-blue-400/20',
  },
  approved: {
    label:  'Approved — Ready to Purchase',
    colour: 'text-emerald-400',
    bg:     'bg-emerald-400/10',
    border: 'border-emerald-400/20',
  },
  rejected: {
    label:  'Rejected',
    colour: 'text-red-400',
    bg:     'bg-red-400/10',
    border: 'border-red-400/20',
  },
}