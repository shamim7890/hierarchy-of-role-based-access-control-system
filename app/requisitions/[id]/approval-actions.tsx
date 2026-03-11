'use client'

// app/requisitions/[id]/approval-actions.tsx
// Client component — calls the PATCH API routes for approve/reject.

import * as React        from 'react'
import { useRouter }     from 'next/navigation'
import { Roles }         from '@/types/globals'
import { RequisitionStatus } from '@/types/requisition'

interface ApiResponse {
  success?: boolean
  error?:   string
}

interface ApprovalActionsProps {
  requisitionId: string
  status:        RequisitionStatus
  role:          Roles | null
}

export default function ApprovalActions({
  requisitionId,
  status,
  role,
}: ApprovalActionsProps) {
  const router = useRouter()

  const [note,        setNote]        = React.useState<string>('')
  const [rejectNote,  setRejectNote]  = React.useState<string>('')
  const [showReject,  setShowReject]  = React.useState<boolean>(false)
  const [isApproving, setIsApproving] = React.useState<boolean>(false)
  const [isRejecting, setIsRejecting] = React.useState<boolean>(false)
  const [error,       setError]       = React.useState<string>('')
  const [success,     setSuccess]     = React.useState<string>('')

  const canApprove =
    (role === 'assistant_manager' && status === 'pending_am') ||
    (role === 'manager'           && status === 'pending_manager') ||
    (role === 'admin'             && (status === 'pending_am' || status === 'pending_manager'))

  const canReject =
    (role === 'assistant_manager' && status === 'pending_am') ||
    (role === 'manager'           && status === 'pending_manager') ||
    (role === 'admin'             && (status === 'pending_am' || status === 'pending_manager'))

  if (!canApprove && !canReject) return null

  const approveEndpoint =
    status === 'pending_am'
      ? `/api/requisitions/${requisitionId}/approve-am`
      : `/api/requisitions/${requisitionId}/approve-manager`

  async function handleApprove() {
    setIsApproving(true)
    setError('')
    setSuccess('')

    try {
      const res  = await fetch(approveEndpoint, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ note: note.trim() || null }),
      })
      const data = await res.json() as ApiResponse

      if (!res.ok) {
        setError(data.error ?? 'Failed to approve. Please try again.')
        return
      }

      setSuccess(
        status === 'pending_am'
          ? 'Approved ✓ — forwarded to Manager for final sign-off.'
          : 'Fully approved ✓ — the requester may now proceed with the purchase.'
      )
      router.refresh()
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setIsApproving(false)
    }
  }

  async function handleReject() {
    if (!rejectNote.trim()) {
      setError('Please provide a reason for rejection.')
      return
    }
    setIsRejecting(true)
    setError('')
    setSuccess('')

    try {
      const res  = await fetch(`/api/requisitions/${requisitionId}/reject`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ note: rejectNote.trim() }),
      })
      const data = await res.json() as ApiResponse

      if (!res.ok) {
        setError(data.error ?? 'Failed to reject. Please try again.')
        return
      }

      setSuccess('Requisition rejected.')
      setShowReject(false)
      router.refresh()
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setIsRejecting(false)
    }
  }

  if (success) {
    return (
      <div className="px-5 py-4 rounded-xl bg-emerald-400/10 border border-emerald-400/20 text-emerald-400 text-sm">
        {success}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}

      <div className="space-y-2">
        <label className="block text-xs font-medium text-white/50 uppercase tracking-widest">
          Approval Note <span className="text-white/20 normal-case">(optional)</span>
        </label>
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add a note for the record…"
          className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-4 py-3 text-sm placeholder:text-white/20 focus:outline-none focus:border-[#6c47ff]/60 transition-all resize-none"
        />
      </div>

      <div className="flex gap-3">
        {canApprove && (
          <button
            onClick={handleApprove}
            disabled={isApproving}
            className="flex-1 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium rounded-xl py-3 text-sm transition-all"
          >
            {isApproving ? 'Approving…' : (
              status === 'pending_am'
                ? '✓ Approve & Forward to Manager'
                : '✓ Final Approve'
            )}
          </button>
        )}

        {canReject && !showReject && (
          <button
            onClick={() => setShowReject(true)}
            className="px-5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 font-medium rounded-xl py-3 text-sm transition-all"
          >
            Reject
          </button>
        )}
      </div>

      {showReject && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 space-y-3">
          <p className="text-xs font-medium text-red-400 uppercase tracking-widest">Rejection Reason</p>
          <textarea
            rows={3}
            value={rejectNote}
            onChange={(e) => setRejectNote(e.target.value)}
            placeholder="Explain why this requisition is being rejected…"
            className="w-full bg-white/[0.03] border border-red-500/20 text-white rounded-xl px-4 py-3 text-sm placeholder:text-white/20 focus:outline-none focus:border-red-500/40 transition-all resize-none"
          />
          <div className="flex gap-2">
            <button
              onClick={handleReject}
              disabled={isRejecting || !rejectNote.trim()}
              className="flex-1 bg-red-500 hover:bg-red-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium rounded-xl py-2.5 text-sm transition-all"
            >
              {isRejecting ? 'Rejecting…' : 'Confirm Reject'}
            </button>
            <button
              onClick={() => { setShowReject(false); setRejectNote('') }}
              className="px-4 bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.08] text-white/60 rounded-xl py-2.5 text-sm transition-all"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}