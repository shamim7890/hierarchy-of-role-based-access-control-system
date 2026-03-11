// app/requisitions/[id]/page.tsx
import { auth }                    from '@clerk/nextjs/server'
import { redirect, notFound }      from 'next/navigation'
import Link                        from 'next/link'
import { getRole }                 from '@/utils/roles'
import { apiFetchRequisitionById } from '@/lib/api'
import { STATUS_CONFIG, computeTotal } from '@/types/requisition'
import ApprovalActions             from './approval-actions'

function formatCurrency(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)
}

function formatDateTime(iso: string | null) {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  }).format(new Date(iso))
}

interface PipelineStepProps {
  step:       number
  label:      string
  approvedBy: string | null
  note:       string | null
  at:         string | null
  isActive:   boolean
  isDone:     boolean
  isLast?:    boolean
}

function PipelineStep({ step, label, approvedBy, note, at, isActive, isDone, isLast = false }: PipelineStepProps) {
  return (
    <div className={`flex gap-4 pb-6 relative ${!isLast ? "after:content-[''] after:absolute after:left-[15px] after:top-8 after:w-px after:h-full after:bg-white/[0.06]" : ''}`}>
      <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-xs font-bold z-10 ${
        isDone    ? 'bg-emerald-400 text-emerald-900'
        : isActive ? 'bg-[#6c47ff] text-white ring-4 ring-[#6c47ff]/20'
        : 'bg-white/[0.06] text-white/20'
      }`}>
        {isDone ? '✓' : step}
      </div>
      <div className="flex-1 pt-0.5">
        <p className={`text-sm font-medium ${isDone ? 'text-emerald-400' : isActive ? 'text-white' : 'text-white/30'}`}>
          {label}
        </p>
        {isDone && approvedBy && (
          <p className="text-xs text-white/40 mt-0.5">{formatDateTime(at)}</p>
        )}
        {isDone && note && (
          <p className="text-xs text-white/50 mt-1 italic">&ldquo;{note}&rdquo;</p>
        )}
        {isActive && (
          <p className="text-xs text-[#6c47ff]/80 mt-0.5">Awaiting review…</p>
        )}
      </div>
    </div>
  )
}

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function RequisitionDetailPage({ params }: PageProps) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const { id } = await params
  const [role, requisition] = await Promise.all([
    getRole(),
    apiFetchRequisitionById(id),
  ])

  if (!requisition) notFound()

  const statusCfg   = STATUS_CONFIG[requisition.status]
  const creatorName = requisition.creator
    ? `${requisition.creator.first_name ?? ''} ${requisition.creator.last_name ?? ''}`.trim() || requisition.creator.email
    : 'Unknown'

  const items      = requisition.items ?? []
  const grandTotal = computeTotal(items)

  const amDone    = requisition.status === 'pending_manager' || requisition.status === 'approved'
  const amActive  = requisition.status === 'pending_am'
  const mgDone    = requisition.status === 'approved'
  const mgActive  = requisition.status === 'pending_manager'
  const finalDone = requisition.status === 'approved'

  return (
    <main className="min-h-screen bg-[#0a0a0f] px-4 py-12">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[700px] h-[700px] rounded-full bg-[#6c47ff]/[0.05] blur-[140px]" />
      </div>

      <div className="max-w-4xl mx-auto relative">
        <div className="mb-6">
          <Link href="/requisitions" className="text-sm text-white/40 hover:text-white/70 transition-colors">← All Requisitions</Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6">

          {/* ── Left column ─────────────────────────────────── */}
          <div className="space-y-5">

            {/* Header */}
            <div className="bg-[#111118] border border-white/[0.07] rounded-2xl p-6">
              <div className="flex items-start justify-between gap-4 mb-2">
                <div>
                  <h1 className="text-xl font-semibold text-white tracking-tight leading-snug">{requisition.title}</h1>
                  <p className="text-sm text-white/40 mt-1">
                    Submitted by <span className="text-white/60">{creatorName}</span>
                    {' · '}
                    {new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(requisition.created_at))}
                  </p>
                </div>
                <span className={`shrink-0 inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${statusCfg.colour} ${statusCfg.bg} ${statusCfg.border}`}>
                  {statusCfg.label}
                </span>
              </div>

              {/* Total amount banner */}
              <div className="flex items-center gap-3 p-4 rounded-xl bg-white/[0.03] border border-white/[0.06] mt-4">
                <div className="w-9 h-9 rounded-lg bg-[#6c47ff]/15 border border-[#6c47ff]/30 flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4 text-[#6c47ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <p className="text-xs text-white/40">Total Request Value</p>
                  <p className="text-lg font-semibold text-white tabular-nums">{formatCurrency(grandTotal)}</p>
                </div>
                <div className="ml-auto text-right">
                  <p className="text-xs text-white/30">{items.length} item{items.length !== 1 ? 's' : ''}</p>
                </div>
              </div>

              {/* Rejection note */}
              {requisition.status === 'rejected' && requisition.rejection_note && (
                <div className="mt-4 p-4 rounded-xl bg-red-500/10 border border-red-500/20">
                  <p className="text-xs font-medium text-red-400 uppercase tracking-widest mb-1">Rejection Reason</p>
                  <p className="text-sm text-red-300/80">{requisition.rejection_note}</p>
                </div>
              )}

              {/* Approved notice */}
              {requisition.status === 'approved' && (
                <div className="mt-4 p-4 rounded-xl bg-emerald-400/10 border border-emerald-400/20">
                  <p className="text-xs font-medium text-emerald-400 uppercase tracking-widest mb-1">Fully Approved</p>
                  <p className="text-sm text-emerald-300/80">All items have been approved. The requester may proceed with the purchase.</p>
                </div>
              )}
            </div>

            {/* ── Items table ──────────────────────────────── */}
            <div className="bg-[#111118] border border-white/[0.07] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-white/[0.06]">
                <h2 className="text-xs font-semibold text-white/50 uppercase tracking-widest">Line Items</h2>
              </div>

              {/* Table header */}
              <div className="hidden sm:grid grid-cols-[1fr_80px_100px_100px] gap-x-4 px-5 py-2.5 border-b border-white/[0.04]">
                <span className="text-[10px] font-medium text-white/25 uppercase tracking-widest">Product</span>
                <span className="text-[10px] font-medium text-white/25 uppercase tracking-widest text-center">Qty</span>
                <span className="text-[10px] font-medium text-white/25 uppercase tracking-widest text-right">Unit Price</span>
                <span className="text-[10px] font-medium text-white/25 uppercase tracking-widest text-right">Total</span>
              </div>

              {/* Rows */}
              <div className="divide-y divide-white/[0.04]">
                {items.map((item, i) => (
                  <div
                    key={item.id}
                    className="px-5 py-4 grid grid-cols-1 sm:grid-cols-[1fr_80px_100px_100px] gap-x-4 gap-y-1 items-start"
                  >
                    <div>
                      <p className="text-sm font-medium text-white/80">{item.name}</p>
                      {item.description && (
                        <p className="text-xs text-white/35 mt-0.5 leading-relaxed">{item.description}</p>
                      )}
                      {/* Mobile-only price display */}
                      <div className="flex items-center gap-3 mt-1 sm:hidden">
                        <span className="text-xs text-white/30">Qty: {item.quantity}</span>
                        <span className="text-xs text-white/30">@ {formatCurrency(item.unit_price)}</span>
                        <span className="text-xs font-semibold text-white/60 ml-auto">{formatCurrency(item.total_price)}</span>
                      </div>
                    </div>
                    <p className="hidden sm:block text-sm text-white/50 text-center tabular-nums">{item.quantity}</p>
                    <p className="hidden sm:block text-sm text-white/50 text-right tabular-nums">{formatCurrency(item.unit_price)}</p>
                    <p className="hidden sm:block text-sm font-semibold text-white/70 text-right tabular-nums">{formatCurrency(item.total_price)}</p>
                  </div>
                ))}
              </div>

              {/* Grand total footer */}
              <div className="border-t border-white/[0.08] px-5 py-4 flex items-center justify-between">
                <span className="text-xs font-semibold text-white/40 uppercase tracking-widest">Grand Total</span>
                <span className="text-lg font-bold text-white tabular-nums tracking-tight">{formatCurrency(grandTotal)}</span>
              </div>
            </div>

            {/* ── Approval actions ─────────────────────────── */}
            {(requisition.status === 'pending_am' || requisition.status === 'pending_manager') && (
              <div className="bg-[#111118] border border-white/[0.07] rounded-2xl p-6">
                <h2 className="text-sm font-semibold text-white/80 uppercase tracking-widest mb-5">Your Decision</h2>
                <ApprovalActions
                  requisitionId={requisition.id}
                  status={requisition.status}
                  role={role}
                />
              </div>
            )}
          </div>

          {/* ── Right column: pipeline ───────────────────── */}
          <div className="bg-[#111118] border border-white/[0.07] rounded-2xl p-6 h-fit">
            <h2 className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-6">Approval Pipeline</h2>

            <PipelineStep
              step={1}
              label="Assistant Manager"
              approvedBy={requisition.am_approved_by}
              note={requisition.am_note}
              at={requisition.am_approved_at}
              isDone={amDone}
              isActive={amActive}
            />

            <PipelineStep
              step={2}
              label="Manager"
              approvedBy={requisition.manager_approved_by}
              note={requisition.manager_note}
              at={requisition.manager_approved_at}
              isDone={mgDone}
              isActive={mgActive}
            />

            <div className="flex gap-4">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${finalDone ? 'bg-emerald-400 text-emerald-900' : 'bg-white/[0.06] text-white/20'}`}>
                {finalDone ? '✓' : '3'}
              </div>
              <div className="pt-0.5">
                <p className={`text-sm font-medium ${finalDone ? 'text-emerald-400' : 'text-white/30'}`}>
                  Ready to Purchase
                </p>
                {finalDone && <p className="text-xs text-white/40 mt-0.5">Proceed with procurement</p>}
              </div>
            </div>
          </div>

        </div>
      </div>
    </main>
  )
}