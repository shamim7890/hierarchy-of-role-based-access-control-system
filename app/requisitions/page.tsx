// app/requisitions/page.tsx
import { auth }                    from '@clerk/nextjs/server'
import { redirect }                from 'next/navigation'
import Link                        from 'next/link'
import { getRole }                 from '@/utils/roles'
import { apiFetchRequisitions }    from '@/lib/api'
import { STATUS_CONFIG, RequisitionWithCreator, computeTotal } from '@/types/requisition'

function StatusBadge({ status }: { status: RequisitionWithCreator['status'] }) {
  const cfg = STATUS_CONFIG[status]
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cfg.colour} ${cfg.bg} ${cfg.border}`}>
      {cfg.label}
    </span>
  )
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(iso))
}

export default async function RequisitionsPage() {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const [role, requisitions] = await Promise.all([
    getRole(),
    apiFetchRequisitions(),
  ])

  const canCreate = role === 'user' || role === 'admin'

  const pendingForMe = requisitions.filter((r) =>
    (role === 'assistant_manager' && r.status === 'pending_am') ||
    (role === 'manager'           && r.status === 'pending_manager')
  )

  return (
    <main className="min-h-screen bg-[#0a0a0f] px-4 py-12">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[700px] h-[700px] rounded-full bg-[#6c47ff]/[0.05] blur-[140px]" />
      </div>

      <div className="max-w-4xl mx-auto relative">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-white tracking-tight">Requisitions</h1>
            <p className="text-sm text-white/40 mt-1">
              {role === 'user' ? 'Your submitted requisitions' : 'All requisitions across the organisation'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="text-sm text-white/40 hover:text-white/70 transition-colors">← Dashboard</Link>
            {canCreate && (
              <Link
                href="/requisitions/new"
                className="flex items-center gap-2 bg-[#6c47ff] hover:bg-[#5a3ad9] text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-all shadow-lg shadow-[#6c47ff]/20"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
                New
              </Link>
            )}
          </div>
        </div>

        {/* Approver action queue */}
        {pendingForMe.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xs font-semibold text-[#6c47ff] uppercase tracking-widest mb-3">
              Awaiting Your Approval ({pendingForMe.length})
            </h2>
            <div className="space-y-2">
              {pendingForMe.map((r) => (
                <Link
                  key={r.id}
                  href={`/requisitions/${r.id}`}
                  className="flex items-center justify-between bg-[#6c47ff]/10 border border-[#6c47ff]/25 rounded-xl px-5 py-3.5 hover:bg-[#6c47ff]/15 transition-all group"
                >
                  <div>
                    <p className="text-sm font-medium text-white">{r.title}</p>
                    <p className="text-xs text-white/40 mt-0.5">
                      {r.creator?.first_name} {r.creator?.last_name} · {formatDate(r.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-white">{formatCurrency(computeTotal(r.items))}</span>
                    <svg className="w-4 h-4 text-[#6c47ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Full list */}
        {requisitions.length === 0 ? (
          <div className="bg-[#111118] border border-white/[0.07] rounded-2xl p-16 text-center">
            <div className="w-12 h-12 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto mb-4">
              <svg className="w-5 h-5 text-white/30" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <p className="text-white/50 text-sm">No requisitions yet.</p>
            {canCreate && (
              <Link href="/requisitions/new" className="inline-block mt-4 text-sm text-[#6c47ff] hover:text-[#8b6bff] font-medium transition-colors">
                Create your first →
              </Link>
            )}
          </div>
        ) : (
          <div className="bg-[#111118] border border-white/[0.07] rounded-2xl overflow-hidden">
            <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-6 px-5 py-3 border-b border-white/[0.06]">
              <span className="text-xs font-medium text-white/30 uppercase tracking-widest">Title</span>
              <span className="text-xs font-medium text-white/30 uppercase tracking-widest">Amount</span>
              <span className="text-xs font-medium text-white/30 uppercase tracking-widest">Status</span>
              <span className="text-xs font-medium text-white/30 uppercase tracking-widest">Date</span>
            </div>
            <div className="divide-y divide-white/[0.04]">
              {requisitions.map((r) => (
                <Link
                  key={r.id}
                  href={`/requisitions/${r.id}`}
                  className="grid grid-cols-[1fr_auto_auto_auto] gap-x-6 px-5 py-4 items-center hover:bg-white/[0.02] transition-colors group"
                >
                  <div>
                    <p className="text-sm font-medium text-white/90 group-hover:text-white transition-colors">{r.title}</p>
                    {role !== 'user' && r.creator && (
                      <p className="text-xs text-white/30 mt-0.5">{r.creator.first_name} {r.creator.last_name}</p>
                    )}
                  </div>
                  <span className="text-sm font-medium text-white/70 tabular-nums">{formatCurrency(computeTotal(r.items))}</span>
                  <StatusBadge status={r.status} />
                  <span className="text-xs text-white/30">{formatDate(r.created_at)}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  )
}