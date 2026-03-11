'use client'

// components/SidebarNav.tsx
// ─────────────────────────────────────────────────────────────
// Client component — needs usePathname for active link state
// and useState for the mobile drawer toggle.
// Receives role + user data as props from the server Sidebar.
// ─────────────────────────────────────────────────────────────

import React               from 'react'
import Link                from 'next/link'
import { usePathname }     from 'next/navigation'
import { useClerk }        from '@clerk/nextjs'
import { useRouter }       from 'next/navigation'
import { Roles }           from '@/types/globals'

interface NavItem {
  href:      string
  label:     string
  icon:      React.ReactNode
  badge?:    number          // optional count badge (pending items)
  roleOnly?: Roles[]         // if set, only show for these roles
}

interface SidebarNavProps {
  role:      Roles | null
  firstName: string | null
  lastName:  string | null
  email:     string | null
  pendingCount: number       // items pending for this role's queue
}

// ── Icons ─────────────────────────────────────────────────────
function IconDashboard() {
  return (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
    </svg>
  )
}

function IconList() {
  return (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
    </svg>
  )
}

function IconPlus() {
  return (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
    </svg>
  )
}

function IconClipboardCheck() {
  return (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
    </svg>
  )
}

function IconMenu() {
  return (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  )
}

function IconClose() {
  return (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  )
}

function IconSignOut() {
  return (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h6a2 2 0 012 2v1" />
    </svg>
  )
}

// ── Role config ────────────────────────────────────────────────
const ROLE_CONFIG: Record<Roles, { label: string; colour: string; bg: string; dot: string }> = {
  admin:             { label: 'Admin',             colour: 'text-violet-300', bg: 'bg-violet-500/15', dot: 'bg-violet-400' },
  manager:           { label: 'Manager',           colour: 'text-blue-300',   bg: 'bg-blue-500/15',   dot: 'bg-blue-400'   },
  assistant_manager: { label: 'Asst. Manager',     colour: 'text-amber-300',  bg: 'bg-amber-500/15',  dot: 'bg-amber-400'  },
  user:              { label: 'User',              colour: 'text-slate-300',  bg: 'bg-slate-500/15',  dot: 'bg-slate-400'  },
}

// ── Sidebar content (shared between desktop + mobile) ──────────
function SidebarContent({
  role,
  firstName,
  lastName,
  email,
  pendingCount,
  onNavigate,
}: SidebarNavProps & { onNavigate?: () => void }) {
  const pathname    = usePathname()
  const { signOut } = useClerk()
  const router      = useRouter()
  const [signingOut, setSigningOut] = React.useState(false)

  const roleCfg = role ? ROLE_CONFIG[role] : null

  // Build nav items based on role
  const navItems: NavItem[] = [
    {
      href:  '/dashboard',
      label: 'Dashboard',
      icon:  <IconDashboard />,
    },
    {
      href:  '/requisitions',
      label: 'Requisitions',
      icon:  <IconList />,
      badge: (role === 'assistant_manager' || role === 'manager') && pendingCount > 0
               ? pendingCount
               : undefined,
    },
    ...(role === 'user' || role === 'admin'
      ? [{
          href:  '/requisitions/new',
          label: 'New Requisition',
          icon:  <IconPlus />,
        }]
      : []
    ),
    ...(role === 'assistant_manager' || role === 'manager' || role === 'admin'
      ? [{
          href:  '/requisitions',
          label: 'Pending Approvals',
          icon:  <IconClipboardCheck />,
          badge: pendingCount > 0 ? pendingCount : undefined,
        }]
      : []
    ),
  ]

  // De-duplicate: if both "Requisitions" and "Pending Approvals" point to same href,
  // drop Requisitions for approver roles and keep Pending Approvals
  const deduped =
    role === 'assistant_manager' || role === 'manager'
      ? navItems.filter((item) => item.label !== 'Requisitions')
      : navItems

  async function handleSignOut() {
    setSigningOut(true)
    try {
      await signOut()
      router.push('/sign-in')
    } finally {
      setSigningOut(false)
    }
  }

  const initials =
    firstName && lastName
      ? `${firstName[0]}${lastName[0]}`.toUpperCase()
      : email
        ? email[0].toUpperCase()
        : '?'

  return (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-white/[0.06]">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-2.5 group"
        >
          <div className="w-8 h-8 rounded-lg bg-[#6c47ff] flex items-center justify-center shadow-lg shadow-[#6c47ff]/30">
            <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M6 2a2 2 0 00-2 2v12a2 2 0 002 2h8a2 2 0 002-2V7.414A2 2 0 0015.414 6L12 2.586A2 2 0 0010.586 2H6zm5 6a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V8z" clipRule="evenodd" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-semibold text-white tracking-tight leading-none">ReqFlow</p>
            <p className="text-[10px] text-white/30 mt-0.5 leading-none">Approval System</p>
          </div>
        </Link>
      </div>

      {/* Role badge */}
      {roleCfg && (
        <div className="px-4 pt-4 pb-2">
          <div className={`flex items-center gap-2 px-3 py-2 rounded-lg ${roleCfg.bg}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${roleCfg.dot} shrink-0`} />
            <span className={`text-xs font-medium ${roleCfg.colour}`}>{roleCfg.label}</span>
          </div>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        {deduped.map((item) => {
          const isActive =
            item.href === '/dashboard'
              ? pathname === '/dashboard'
              : pathname.startsWith(item.href)

          return (
            <Link
              key={item.href + item.label}
              href={item.href}
              onClick={onNavigate}
              className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                isActive
                  ? 'bg-[#6c47ff] text-white shadow-lg shadow-[#6c47ff]/20'
                  : 'text-white/50 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <span className="flex items-center gap-3">
                <span className={isActive ? 'text-white' : 'text-white/40 group-hover:text-white/70 transition-colors'}>
                  {item.icon}
                </span>
                {item.label}
              </span>
              {item.badge !== undefined && (
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center leading-none ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-[#6c47ff]/20 text-[#8b6bff]'
                }`}>
                  {item.badge}
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      {/* Divider */}
      <div className="mx-4 border-t border-white/[0.06]" />

      {/* User + sign out */}
      <div className="px-3 py-4 space-y-1">
        {/* User info */}
        <div className="flex items-center gap-3 px-3 py-2.5">
          <div className="w-7 h-7 rounded-full bg-[#6c47ff]/25 border border-[#6c47ff]/30 flex items-center justify-center shrink-0">
            <span className="text-[10px] font-bold text-[#a78bff]">{initials}</span>
          </div>
          <div className="flex-1 min-w-0">
            {firstName && (
              <p className="text-xs font-medium text-white/80 truncate">
                {firstName} {lastName}
              </p>
            )}
            {email && (
              <p className="text-[10px] text-white/30 truncate">{email}</p>
            )}
          </div>
        </div>

        {/* Sign out */}
        <button
          onClick={handleSignOut}
          disabled={signingOut}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-white/40 hover:text-red-400 hover:bg-red-500/[0.08] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        >
          {signingOut ? (
            <svg className="w-4 h-4 animate-spin shrink-0" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          ) : (
            <IconSignOut />
          )}
          {signingOut ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
    </div>
  )
}

// ── Main export ────────────────────────────────────────────────
export default function SidebarNav(props: SidebarNavProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false)

  return (
    <>
      {/* ── Desktop sidebar (always visible ≥ lg) ── */}
      <aside className="hidden lg:flex flex-col w-60 shrink-0 h-screen sticky top-0 bg-[#0d0d14] border-r border-white/[0.06]">
        <SidebarContent {...props} />
      </aside>

      {/* ── Mobile: hamburger trigger ── */}
      <button
        onClick={() => setMobileOpen(true)}
        className="lg:hidden fixed top-4 left-4 z-40 w-9 h-9 flex items-center justify-center rounded-xl bg-[#111118] border border-white/[0.08] text-white/60 hover:text-white transition-colors shadow-lg"
        aria-label="Open menu"
      >
        <IconMenu />
      </button>

      {/* ── Mobile: backdrop ── */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* ── Mobile: drawer ── */}
      <aside
        className={`lg:hidden fixed inset-y-0 left-0 z-50 w-72 bg-[#0d0d14] border-r border-white/[0.06] transform transition-transform duration-300 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Close button */}
        <button
          onClick={() => setMobileOpen(false)}
          className="absolute top-4 right-4 w-7 h-7 flex items-center justify-center rounded-lg bg-white/[0.05] text-white/50 hover:text-white transition-colors"
          aria-label="Close menu"
        >
          <IconClose />
        </button>

        <SidebarContent {...props} onNavigate={() => setMobileOpen(false)} />
      </aside>
    </>
  )
}