// components/Sidebar.tsx
// ─────────────────────────────────────────────────────────────
// Server Component — fetches role, user info, and pending count,
// then passes everything to SidebarNav (client component).
//
// WHY SERVER COMPONENT?
//   auth(), currentUser(), and the Supabase pending count query
//   are all async server-only operations. We do them here so the
//   client component gets ready-made data with no client-side
//   fetching or loading states in the sidebar.
// ─────────────────────────────────────────────────────────────

import { auth, currentUser } from '@clerk/nextjs/server'
import SidebarNav            from '@/components/SidebarNav'
import { getRole }           from '@/utils/roles'
import { apiFetchCounts }    from '@/lib/api'

export default async function Sidebar() {
  const { userId } = await auth()

  // Not signed in — render nothing (middleware handles the redirect)
  if (!userId) return null

  const [user, role, counts] = await Promise.all([
    currentUser(),
    getRole(),
    apiFetchCounts(),
  ])

  // How many items are currently pending for this role's queue
  const pendingCount =
    role === 'assistant_manager' ? counts.pending_am
    : role === 'manager'         ? counts.pending_manager
    : role === 'admin'           ? counts.pending_am + counts.pending_manager
    : 0

  return (
    <SidebarNav
      role={role}
      firstName={user?.firstName ?? null}
      lastName={user?.lastName  ?? null}
      email={user?.emailAddresses[0]?.emailAddress ?? null}
      pendingCount={pendingCount}
    />
  )
}