// app/dashboard/page.tsx
import React                    from 'react'
import { auth, currentUser } from '@clerk/nextjs/server'
import { redirect }          from 'next/navigation'
import Link                  from 'next/link'
import { getRole }           from '@/utils/roles'
import { apiFetchCounts }    from '@/lib/api'
import { Roles }             from '@/types/globals'
import { DashboardCounts }   from '@/lib/requisition-queries'

const ROLE_LABEL: Record<Roles, string> = {
  admin:             'Administrator',
  manager:           'Manager',
  assistant_manager: 'Assistant Manager',
  user:              'User',
}

export default async function DashboardPage() {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const [user, role, counts] = await Promise.all([
    currentUser(),
    getRole(),
    apiFetchCounts(),
  ])

  const firstName = user?.firstName ?? 'there'
  const roleLabel = role ? ROLE_LABEL[role] : 'Unknown'

  const highlightStatus: keyof DashboardCounts | null =
    role === 'assistant_manager' ? 'pending_am'
    : role === 'manager'         ? 'pending_manager'
    : null

  const statCards: {
    key:    keyof DashboardCounts
    label:  string
    value:  number
    colour: string
    bg:     string
    border: string
  }[] = [
    { key: 'total',           label: 'Total',           value: counts.total,           colour: 'text-white/80',    bg: 'bg-white/[0.04]',   border: 'border-white/[0.08]'   },
    { key: 'pending_am',      label: 'Pending AM',      value: counts.pending_am,      colour: 'text-amber-400',   bg: 'bg-amber-400/10',   border: 'border-amber-400/20'   },
    { key: 'pending_manager', label: 'Pending Manager', value: counts.pending_manager, colour: 'text-blue-400',    bg: 'bg-blue-400/10',    border: 'border-blue-400/20'    },
    { key: 'approved',        label: 'Approved',        value: counts.approved,        colour: 'text-emerald-400', bg: 'bg-emerald-400/10', border: 'border-emerald-400/20' },
    { key: 'rejected',        label: 'Rejected',        value: counts.rejected,        colour: 'text-red-400',     bg: 'bg-red-400/10',     border: 'border-red-400/20'     },
  ]

  return (
    <main className="min-h-screen bg-[#0a0a0f] px-4 py-12">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[700px] h-[700px] rounded-full bg-[#6c47ff]/[0.05] blur-[140px]" />
      </div>

      <div className="max-w-4xl mx-auto relative">
        {/* Header */}
        <div className="mb-10 flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-[#6c47ff] uppercase tracking-widest mb-2">{roleLabel}</p>
            <h1 className="text-3xl font-semibold text-white tracking-tight">Welcome back, {firstName}</h1>
            <p className="text-sm text-white/40 mt-1">Here&apos;s an overview of the requisition pipeline.</p>
          </div>
          {(role === 'user' || role === 'admin') && (
            <Link
              href="/requisitions/new"
              className="flex items-center gap-2 bg-[#6c47ff] hover:bg-[#5a3ad9] text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-all shadow-lg shadow-[#6c47ff]/20"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              New Requisition
            </Link>
          )}
        </div>

        {/* Approver callout */}
        {highlightStatus && counts[highlightStatus] > 0 && (
          <div className="mb-8 px-5 py-4 rounded-xl bg-[#6c47ff]/10 border border-[#6c47ff]/25 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#6c47ff]/20 flex items-center justify-center">
                <svg className="w-4 h-4 text-[#6c47ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
              </div>
              <p className="text-sm text-white/80">
                You have{' '}
                <span className="text-white font-semibold">{counts[highlightStatus]}</span>{' '}
                requisition{counts[highlightStatus] !== 1 ? 's' : ''} awaiting your approval.
              </p>
            </div>
            <Link href="/requisitions" className="text-xs text-[#6c47ff] hover:text-[#8b6bff] font-medium transition-colors">
              Review →
            </Link>
          </div>
        )}

        {/* Stat cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-10">
          {statCards.map((card) => (
            <div
              key={card.key}
              className={`rounded-xl border p-4 ${
                card.key === highlightStatus
                  ? `${card.bg} ${card.border}`
                  : 'bg-[#111118] border-white/[0.07]'
              }`}
            >
              <p className="text-xs text-white/40 mb-2">{card.label}</p>
              <p className={`text-2xl font-semibold ${card.colour}`}>{card.value}</p>
            </div>
          ))}
        </div>

        {/* Pipeline explainer */}
        <div className="bg-[#111118] border border-white/[0.07] rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-white/80 mb-5 uppercase tracking-widest">Approval Pipeline</h2>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            {(
              [
                { actor: 'User',              action: 'Creates requisition',        colour: 'bg-white/10 text-white/70',       highlight: role === 'user' },
                { actor: 'Assistant Manager', action: 'Reviews & approves first',   colour: 'bg-amber-400/10 text-amber-400',  highlight: role === 'assistant_manager' },
                { actor: 'Manager',           action: 'Final approval',             colour: 'bg-blue-400/10 text-blue-400',    highlight: role === 'manager' },
                { actor: 'User',              action: 'Can now purchase',           colour: 'bg-emerald-400/10 text-emerald-400', highlight: false },
              ] as const
            ).map((item, i, arr) => (
              <React.Fragment key={item.actor + i}>
                <div
                  className={`flex-1 rounded-xl px-4 py-3 border ${item.colour} ${item.highlight ? 'border-current/30 ring-1 ring-current/20' : 'border-white/[0.06]'}`}
                >
                  <p className="text-xs font-semibold mb-0.5">{item.actor}</p>
                  <p className="text-xs opacity-70">{item.action}</p>
                </div>
                {i < arr.length - 1 && (
                  <span className="hidden sm:block text-white/20 text-lg">→</span>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        <div className="mt-6">
          <Link
            href="/requisitions"
            className="flex items-center justify-center gap-2 bg-[#111118] hover:bg-white/[0.05] border border-white/[0.07] text-white/70 hover:text-white text-sm font-medium px-4 py-3 rounded-xl transition-all"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            View All Requisitions
          </Link>
        </div>
      </div>
    </main>
  )
}