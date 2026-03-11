// app/page.tsx
// ─────────────────────────────────────────────────────────────
// Root landing page. Two modes:
//   Signed out → editorial marketing hero
//   Signed in  → personalised home: role context, live stats,
//                recent requisitions, smart quick actions
// ─────────────────────────────────────────────────────────────

import { auth, currentUser }   from '@clerk/nextjs/server'
import Link                    from 'next/link'
import { getRole }             from '@/utils/roles'
import { apiFetchCounts, apiFetchRequisitions } from '@/lib/api'
import { Roles }               from '@/types/globals'
import {
  STATUS_CONFIG,
  RequisitionWithCreator,
  computeTotal,
} from '@/types/requisition'
import { DashboardCounts }     from '@/lib/requisition-queries'

// ── Helpers ───────────────────────────────────────────────────
function formatCurrency(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)
}
function formatDate(iso: string) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(iso))
}
function totalAmount(list: RequisitionWithCreator[]) {
  return list.reduce((s, r) => s + computeTotal(r.items), 0)
}

// ── Role config ────────────────────────────────────────────────
const ROLE_CONFIG: Record<Roles, {
  label:       string
  description: string
  accent:      string
  accentBg:    string
  accentBorder:string
  dot:         string
}> = {
  user: {
    label:        'User',
    description:  'Submit purchase requests and track their progress through the approval pipeline.',
    accent:       'text-slate-300',
    accentBg:     'bg-slate-500/10',
    accentBorder: 'border-slate-500/20',
    dot:          'bg-slate-400',
  },
  assistant_manager: {
    label:        'Assistant Manager',
    description:  'You are the first line of approval. Review pending requisitions and forward approved ones to the Manager.',
    accent:       'text-amber-300',
    accentBg:     'bg-amber-500/10',
    accentBorder: 'border-amber-500/20',
    dot:          'bg-amber-400',
  },
  manager: {
    label:        'Manager',
    description:  'You provide the final sign-off. Requisitions that reach you have already been reviewed by an Assistant Manager.',
    accent:       'text-blue-300',
    accentBg:     'bg-blue-500/10',
    accentBorder: 'border-blue-500/20',
    dot:          'bg-blue-400',
  },
  admin: {
    label:        'Administrator',
    description:  'Full access across all stages. You can approve, reject, and oversee the entire pipeline.',
    accent:       'text-violet-300',
    accentBg:     'bg-violet-500/10',
    accentBorder: 'border-violet-500/20',
    dot:          'bg-violet-400',
  },
}

// ── Signed-in home ─────────────────────────────────────────────
async function SignedInHome() {
  const [user, role, counts, allReqs] = await Promise.all([
    currentUser(),
    getRole(),
    apiFetchCounts(),
    apiFetchRequisitions(),
  ])

  const firstName  = user?.firstName ?? 'there'
  const lastName   = user?.lastName  ?? ''
  const email      = user?.emailAddresses[0]?.emailAddress ?? ''
  const roleCfg    = role ? ROLE_CONFIG[role] : null

  const initials =
    user?.firstName && user?.lastName
      ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase()
      : email[0]?.toUpperCase() ?? '?'

  // Role-specific pending count
  const myPending =
    role === 'assistant_manager' ? counts.pending_am
    : role === 'manager'         ? counts.pending_manager
    : role === 'admin'           ? counts.pending_am + counts.pending_manager
    : 0

  // Recent 4 requisitions
  const recent = allReqs.slice(0, 4)

  // Smart insight text
  function getInsight(r: Roles | null, c: DashboardCounts): string {
    if (!r) return ''
    if (r === 'user') {
      if (c.approved > 0) return `${c.approved} of your requisition${c.approved !== 1 ? 's' : ''} ${c.approved !== 1 ? 'are' : 'is'} approved and ready to purchase.`
      if (c.pending_am > 0 || c.pending_manager > 0) return `You have ${c.pending_am + c.pending_manager} requisition${c.pending_am + c.pending_manager !== 1 ? 's' : ''} moving through approvals.`
      return 'Submit a new requisition to get started.'
    }
    if (r === 'assistant_manager') {
      if (c.pending_am > 0) return `${c.pending_am} requisition${c.pending_am !== 1 ? 's' : ''} need${c.pending_am === 1 ? 's' : ''} your review before they can proceed.`
      return 'You\'re all caught up — no pending reviews right now.'
    }
    if (r === 'manager') {
      if (c.pending_manager > 0) return `${c.pending_manager} requisition${c.pending_manager !== 1 ? 's' : ''} ${c.pending_manager !== 1 ? 'are' : 'is'} awaiting your final sign-off.`
      return 'Nothing pending for your approval right now.'
    }
    if (r === 'admin') {
      const total = c.pending_am + c.pending_manager
      if (total > 0) return `${total} requisition${total !== 1 ? 's' : ''} ${total !== 1 ? 'are' : 'is'} open across both approval stages.`
      return 'The pipeline is clear — no open approvals.'
    }
    return ''
  }

  const insight = getInsight(role, counts)

  // Quick actions based on role
  type QuickAction = { label: string; href: string; description: string; icon: React.ReactNode; highlight?: boolean }
  
  const quickActions: QuickAction[] = [
    ...(role === 'user' || role === 'admin' ? [{
      label:       'New Requisition',
      href:        '/requisitions/new',
      description: 'Submit a new office purchase request',
      highlight:   true,
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
        </svg>
      ),
    }] : []),
    ...(myPending > 0 ? [{
      label:       'Review Pending',
      href:        '/requisitions',
      description: `${myPending} item${myPending !== 1 ? 's' : ''} waiting for your approval`,
      highlight:   role !== 'user',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
        </svg>
      ),
    }] : []),
    {
      label:       'All Requisitions',
      href:        '/requisitions',
      description: `${counts.total} total across all statuses`,
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
        </svg>
      ),
    },
    {
      label:       'Dashboard',
      href:        '/dashboard',
      description: 'View the full pipeline overview',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      ),
    },
  ]

  const hour = new Date().getHours()
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <div className="min-h-screen bg-[#0a0a0f]">
      {/* Background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-60 left-1/2 -translate-x-1/2 w-[900px] h-[600px] rounded-full bg-[#6c47ff]/[0.04] blur-[160px]" />
        <div className="absolute bottom-0 right-0 w-[400px] h-[400px] rounded-full bg-[#6c47ff]/[0.03] blur-[120px]" />
        {/* Subtle grid */}
        <div className="absolute inset-0 opacity-[0.015]"
          style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '60px 60px' }} />
      </div>

      <div className="relative max-w-5xl mx-auto px-6 py-14">

        {/* ── Top: user card ───────────────────────────────── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-12">
          <div className="flex items-center gap-4">
            {/* Avatar */}
            <div className="relative">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#6c47ff]/40 to-[#6c47ff]/10 border border-[#6c47ff]/30 flex items-center justify-center shadow-lg shadow-[#6c47ff]/10">
                <span className="text-lg font-bold text-[#a78bff]">{initials}</span>
              </div>
              {roleCfg && (
                <span className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-[#0a0a0f] ${roleCfg.dot}`} />
              )}
            </div>
            <div>
              <p className="text-xs text-white/30 mb-0.5">{greeting}</p>
              <h1 className="text-xl font-semibold text-white tracking-tight">
                {firstName} {lastName}
              </h1>
              <p className="text-xs text-white/30 mt-0.5">{email}</p>
            </div>
          </div>

          {/* Role badge */}
          {roleCfg && (
            <div className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border ${roleCfg.accentBg} ${roleCfg.accentBorder} self-start sm:self-auto`}>
              <span className={`w-2 h-2 rounded-full ${roleCfg.dot}`} />
              <div>
                <p className={`text-xs font-semibold ${roleCfg.accent}`}>{roleCfg.label}</p>
                <p className="text-[10px] text-white/25 mt-0.5 max-w-[200px] leading-snug">{roleCfg.description}</p>
              </div>
            </div>
          )}
        </div>

        {/* ── Insight banner ───────────────────────────────── */}
        {insight && (
          <div className="mb-8 flex items-center gap-3 px-5 py-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07]">
            <div className="w-1.5 h-1.5 rounded-full bg-[#6c47ff] shrink-0" />
            <p className="text-sm text-white/60">{insight}</p>
            {myPending > 0 && (
              <Link href="/requisitions" className="ml-auto text-xs font-medium text-[#6c47ff] hover:text-[#8b6bff] transition-colors shrink-0">
                Review now →
              </Link>
            )}
          </div>
        )}

        {/* ── Stats row ────────────────────────────────────── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-10">
          {[
            { label: 'Total',           value: counts.total,           sub: 'all time',         colour: 'text-white' },
            { label: 'Pending',         value: counts.pending_am + counts.pending_manager, sub: 'in pipeline', colour: 'text-amber-400' },
            { label: 'Approved',        value: counts.approved,        sub: 'ready to purchase', colour: 'text-emerald-400' },
            { label: 'Total Value',     value: formatCurrency(totalAmount(allReqs)), sub: 'requested', colour: 'text-[#a78bff]', isString: true },
          ].map((s) => (
            <div key={s.label} className="bg-[#111118] border border-white/[0.07] rounded-2xl px-5 py-4">
              <p className="text-[10px] text-white/30 uppercase tracking-widest mb-2">{s.label}</p>
              <p className={`text-2xl font-bold tabular-nums tracking-tight ${s.colour}`}>
                {s.value}
              </p>
              <p className="text-[10px] text-white/20 mt-1">{s.sub}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">

          {/* ── Recent requisitions ──────────────────────── */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs font-semibold text-white/40 uppercase tracking-widest">Recent Activity</h2>
              <Link href="/requisitions" className="text-xs text-[#6c47ff] hover:text-[#8b6bff] transition-colors font-medium">
                View all →
              </Link>
            </div>

            {recent.length === 0 ? (
              <div className="bg-[#111118] border border-white/[0.07] rounded-2xl p-10 text-center">
                <p className="text-sm text-white/30">No requisitions yet.</p>
                {(role === 'user' || role === 'admin') && (
                  <Link href="/requisitions/new" className="inline-block mt-3 text-sm text-[#6c47ff] hover:text-[#8b6bff] font-medium transition-colors">
                    Create your first →
                  </Link>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {recent.map((r) => {
                  const cfg = STATUS_CONFIG[r.status]
                  return (
                    <Link
                      key={r.id}
                      href={`/requisitions/${r.id}`}
                      className="flex items-center justify-between gap-4 bg-[#111118] hover:bg-white/[0.04] border border-white/[0.07] hover:border-white/[0.12] rounded-2xl px-5 py-4 transition-all group"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            r.status === 'approved'       ? 'bg-emerald-400'
                            : r.status === 'rejected'     ? 'bg-red-400'
                            : r.status === 'pending_am'   ? 'bg-amber-400'
                            : 'bg-blue-400'
                          }`} />
                          <p className="text-sm font-medium text-white/80 group-hover:text-white transition-colors truncate">
                            {r.title}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 pl-3.5">
                          <span className={`text-[10px] font-medium ${cfg.colour}`}>{cfg.label}</span>
                          <span className="text-[10px] text-white/20">{formatDate(r.created_at)}</span>
                          {role !== 'user' && r.creator?.first_name && (
                            <span className="text-[10px] text-white/20 truncate">
                              {r.creator.first_name} {r.creator.last_name}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-semibold text-white/70 tabular-nums">
                          {formatCurrency(computeTotal(r.items))}
                        </p>
                        <svg className="w-3.5 h-3.5 text-white/20 group-hover:text-white/40 transition-colors ml-auto mt-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                        </svg>
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>

          {/* ── Quick actions + pipeline ──────────────────── */}
          <div className="space-y-6">
            {/* Quick actions */}
            <div>
              <h2 className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-4">Quick Actions</h2>
              <div className="space-y-2">
                {quickActions.map((action) => (
                  <Link
                    key={action.label}
                    href={action.href}
                    className={`flex items-center gap-4 px-4 py-3.5 rounded-xl border transition-all group ${
                      action.highlight
                        ? 'bg-[#6c47ff]/10 border-[#6c47ff]/25 hover:bg-[#6c47ff]/15'
                        : 'bg-[#111118] border-white/[0.07] hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      action.highlight
                        ? 'bg-[#6c47ff]/20 text-[#6c47ff]'
                        : 'bg-white/[0.05] text-white/40 group-hover:text-white/60'
                    }`}>
                      {action.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-medium ${action.highlight ? 'text-white' : 'text-white/70 group-hover:text-white'} transition-colors`}>
                        {action.label}
                      </p>
                      <p className="text-[10px] text-white/30 truncate mt-0.5">{action.description}</p>
                    </div>
                    <svg className="w-4 h-4 text-white/20 group-hover:text-white/40 shrink-0 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                ))}
              </div>
            </div>

            {/* Pipeline mini-view */}
            <div className="bg-[#111118] border border-white/[0.07] rounded-2xl p-5">
              <h2 className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-4">Pipeline Status</h2>
              <div className="space-y-3">
                {[
                  { label: 'Pending AM Review',      count: counts.pending_am,      colour: 'bg-amber-400',   bar: 'bg-amber-400/20 border-amber-400/10' },
                  { label: 'Pending Mgr Approval',   count: counts.pending_manager, colour: 'bg-blue-400',    bar: 'bg-blue-400/20 border-blue-400/10' },
                  { label: 'Approved',               count: counts.approved,        colour: 'bg-emerald-400', bar: 'bg-emerald-400/20 border-emerald-400/10' },
                  { label: 'Rejected',               count: counts.rejected,        colour: 'bg-red-400',     bar: 'bg-red-400/20 border-red-400/10' },
                ].map((s) => (
                  <div key={s.label} className="flex items-center gap-3">
                    <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${s.colour}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] text-white/40 truncate">{s.label}</span>
                        <span className="text-xs font-semibold text-white/60 tabular-nums">{s.count}</span>
                      </div>
                      <div className="h-1 bg-white/[0.04] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${s.colour}`}
                          style={{ width: counts.total > 0 ? `${Math.round((s.count / counts.total) * 100)}%` : '0%' }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Signed-out landing page ────────────────────────────────────
function SignedOutLanding() {
  const steps = [
    { n: '01', actor: 'User',              colour: 'text-white/60',    bg: 'bg-white/[0.04]',    border: 'border-white/[0.08]',    action: 'Submits a purchase request with title, description, and amount' },
    { n: '02', actor: 'Asst. Manager',     colour: 'text-amber-400',   bg: 'bg-amber-400/[0.06]', border: 'border-amber-400/15',   action: 'Reviews and approves — or rejects with a mandatory reason' },
    { n: '03', actor: 'Manager',           colour: 'text-blue-400',    bg: 'bg-blue-400/[0.06]',  border: 'border-blue-400/15',    action: 'Provides final sign-off — fully approving the request' },
    { n: '04', actor: 'User',              colour: 'text-emerald-400', bg: 'bg-emerald-400/[0.06]', border: 'border-emerald-400/15', action: 'Notified of approval and authorised to make the purchase' },
  ]

  const features = [
    {
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
        </svg>
      ),
      title:    'Role-gated Access',
      body:     'Every action is enforced server-side. Users, Assistant Managers, Managers, and Admins each see and can do exactly what their role permits — nothing more.',
    },
    {
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
      ),
      title:    'Two-Stage Pipeline',
      body:     'Every request is reviewed at two independent levels before approval, with optional notes at each stage and a mandatory reason on any rejection.',
    },
    {
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
      title:    'Live Dashboard',
      body:     'Approvers see their personal queue with pending counts. Admins get a full-pipeline overview. Everyone sees exactly what needs attention.',
    },
    {
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
        </svg>
      ),
      title:    'Clerk + Supabase',
      body:     'Authentication via Clerk with JWT-embedded roles. All data in Supabase, synced automatically via webhooks whenever user profiles change in Clerk.',
    },
  ]

  return (
    <div className="min-h-screen bg-[#0a0a0f] overflow-x-hidden">
      {/* Background atmosphere */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-80 left-1/2 -translate-x-1/2 w-[1000px] h-[700px] rounded-full bg-[#6c47ff]/[0.07] blur-[180px]" />
        <div className="absolute top-1/2 -right-40 w-[500px] h-[500px] rounded-full bg-[#4c2aff]/[0.04] blur-[120px]" />
        <div className="absolute inset-0 opacity-[0.018]"
          style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '80px 80px' }} />
      </div>

      {/* Nav bar */}
      <header className="relative border-b border-white/[0.05] px-6 py-4 flex items-center justify-between max-w-6xl mx-auto">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#6c47ff] flex items-center justify-center shadow-lg shadow-[#6c47ff]/40">
            <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M6 2a2 2 0 00-2 2v12a2 2 0 002 2h8a2 2 0 002-2V7.414A2 2 0 0015.414 6L12 2.586A2 2 0 0010.586 2H6zm5 6a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V8z" clipRule="evenodd" />
            </svg>
          </div>
          <span className="text-sm font-semibold text-white tracking-tight">ReqFlow</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/sign-in" className="text-sm text-white/50 hover:text-white transition-colors font-medium px-4 py-2">
            Sign In
          </Link>
          <Link href="/sign-up" className="text-sm font-semibold text-white bg-[#6c47ff] hover:bg-[#5a3ad9] px-5 py-2 rounded-xl transition-all shadow-lg shadow-[#6c47ff]/20">
            Get Started
          </Link>
        </div>
      </header>

      <div className="relative max-w-5xl mx-auto px-6">

        {/* ── Hero ─────────────────────────────────────────── */}
        <div className="pt-24 pb-20 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#6c47ff]/10 border border-[#6c47ff]/20 text-xs font-medium text-[#a78bff] mb-8">
            <span className="w-1.5 h-1.5 rounded-full bg-[#6c47ff] animate-pulse" />
            Office Procurement Workflow
          </div>

          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-white tracking-tight leading-[1.05] mb-6">
            From request<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#6c47ff] via-[#8b6bff] to-[#a78bff]">
              to approved.
            </span>
          </h1>

          <p className="text-lg text-white/40 max-w-xl mx-auto mb-10 leading-relaxed">
            ReqFlow replaces approval email chains with a structured two-stage pipeline.
            Submit a requisition, get it reviewed, get it approved — no chasing required.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/sign-up"
              className="w-full sm:w-auto flex items-center justify-center gap-2 bg-[#6c47ff] hover:bg-[#5a3ad9] text-white font-semibold px-8 py-3.5 rounded-xl transition-all shadow-xl shadow-[#6c47ff]/25 text-sm"
            >
              Get started free
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Link>
            <Link
              href="/sign-in"
              className="w-full sm:w-auto flex items-center justify-center gap-2 bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.08] text-white/70 hover:text-white font-medium px-8 py-3.5 rounded-xl transition-all text-sm"
            >
              Sign in
            </Link>
          </div>
        </div>

        {/* ── Pipeline flow ─────────────────────────────────── */}
        <div className="mb-24">
          <p className="text-xs text-white/30 uppercase tracking-widest text-center mb-8">How it works</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {steps.map((s, i) => (
              <div key={s.n} className={`relative rounded-2xl border p-5 ${s.bg} ${s.border}`}>
                {/* Connector line */}
                {i < steps.length - 1 && (
                  <div className="hidden lg:block absolute top-8 -right-1.5 w-3 h-px bg-white/[0.08]" />
                )}
                <div className={`text-xs font-mono font-bold mb-3 ${s.colour}`}>{s.n}</div>
                <p className={`text-sm font-semibold mb-2 ${s.colour}`}>{s.actor}</p>
                <p className="text-xs text-white/35 leading-relaxed">{s.action}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── Features ─────────────────────────────────────── */}
        <div className="mb-24">
          <p className="text-xs text-white/30 uppercase tracking-widest text-center mb-8">Built for real workflows</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {features.map((f) => (
              <div key={f.title} className="bg-[#111118] border border-white/[0.07] rounded-2xl p-6 hover:border-white/[0.12] transition-colors">
                <div className="w-9 h-9 rounded-xl bg-[#6c47ff]/15 border border-[#6c47ff]/25 flex items-center justify-center text-[#6c47ff] mb-4">
                  {f.icon}
                </div>
                <h3 className="text-sm font-semibold text-white mb-2">{f.title}</h3>
                <p className="text-xs text-white/40 leading-relaxed">{f.body}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── CTA ──────────────────────────────────────────── */}
        <div className="mb-20 bg-[#111118] border border-[#6c47ff]/20 rounded-3xl p-12 text-center relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-[#6c47ff]/[0.06] to-transparent" />
          <div className="relative">
            <h2 className="text-2xl font-bold text-white mb-3 tracking-tight">Ready to streamline procurement?</h2>
            <p className="text-sm text-white/40 mb-8 max-w-sm mx-auto">
              Set up your team, assign roles, and start routing purchase requests through a proper approval flow today.
            </p>
            <Link
              href="/sign-up"
              className="inline-flex items-center gap-2 bg-[#6c47ff] hover:bg-[#5a3ad9] text-white font-semibold px-8 py-3.5 rounded-xl transition-all shadow-xl shadow-[#6c47ff]/25 text-sm"
            >
              Create an account
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>
        </div>

        {/* Footer */}
        <footer className="border-t border-white/[0.05] py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/20">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-md bg-[#6c47ff]/60 flex items-center justify-center">
              <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M6 2a2 2 0 00-2 2v12a2 2 0 002 2h8a2 2 0 002-2V7.414A2 2 0 0015.414 6L12 2.586A2 2 0 0010.586 2H6zm5 6a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V8z" clipRule="evenodd" />
              </svg>
            </div>
            <span>ReqFlow — Office Requisition System</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/sign-in"  className="hover:text-white/50 transition-colors">Sign In</Link>
            <Link href="/sign-up"  className="hover:text-white/50 transition-colors">Sign Up</Link>
            <Link href="/dashboard" className="hover:text-white/50 transition-colors">Dashboard</Link>
          </div>
        </footer>
      </div>
    </div>
  )
}

// ── Root export ────────────────────────────────────────────────
export default async function HomePage() {
  const { userId } = await auth()
  return userId ? <SignedInHome /> : <SignedOutLanding />
}