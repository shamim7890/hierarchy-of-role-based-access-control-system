'use client'

// app/requisitions/new/page.tsx
// Multi-item requisition form.
// Users can add as many line items as they need before submitting.

import * as React    from 'react'
import { useRouter } from 'next/navigation'
import Link          from 'next/link'

interface ItemRow {
  id:          string   // client-only key
  name:        string
  description: string
  quantity:    string   // kept as string so the input stays controlled
  unit_price:  string
}

interface ApiResponse {
  success?: boolean
  id?:      string
  error?:   string
}

function generateId() {
  return Math.random().toString(36).slice(2, 9)
}

function emptyItem(): ItemRow {
  return { id: generateId(), name: '', description: '', quantity: '1', unit_price: '' }
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat('en-US', {
    style:                'currency',
    currency:             'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)
}

// ── Item row component ─────────────────────────────────────────
function ItemRowInput({
  item,
  index,
  total,
  onChange,
  onRemove,
}: {
  item:     ItemRow
  index:    number
  total:    number
  onChange: (id: string, field: keyof ItemRow, value: string) => void
  onRemove: (id: string) => void
}) {
  const qty   = parseFloat(item.quantity)  || 0
  const price = parseFloat(item.unit_price) || 0
  const rowTotal = qty * price

  return (
    <div className="group relative bg-white/[0.02] hover:bg-white/[0.035] border border-white/[0.07] hover:border-white/[0.12] rounded-2xl p-5 transition-all">
      {/* Row header */}
      <div className="flex items-center justify-between mb-4">
        <span className="text-[10px] font-bold text-white/20 uppercase tracking-widest">
          Item {index + 1}
        </span>
        <div className="flex items-center gap-3">
          {rowTotal > 0 && (
            <span className="text-xs font-semibold text-[#a78bff] tabular-nums">
              {formatCurrency(rowTotal)}
            </span>
          )}
          {total > 1 && (
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              className="w-6 h-6 flex items-center justify-center rounded-lg text-white/20 hover:text-red-400 hover:bg-red-500/10 transition-all opacity-0 group-hover:opacity-100"
              aria-label="Remove item"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Item name */}
        <div className="sm:col-span-2 space-y-1.5">
          <label className="block text-[10px] font-medium text-white/40 uppercase tracking-widest">
            Product / Item Name <span className="text-red-400">*</span>
          </label>
          <input
            type="text"
            value={item.name}
            onChange={(e) => onChange(item.id, 'name', e.target.value)}
            placeholder="e.g. Ergonomic office chair"
            required
            className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-4 py-3 text-sm placeholder:text-white/20 focus:outline-none focus:border-[#6c47ff]/60 focus:bg-white/[0.06] transition-all"
          />
        </div>

        {/* Quantity */}
        <div className="space-y-1.5">
          <label className="block text-[10px] font-medium text-white/40 uppercase tracking-widest">
            Quantity <span className="text-red-400">*</span>
          </label>
          <input
            type="number"
            min="1"
            step="1"
            value={item.quantity}
            onChange={(e) => onChange(item.id, 'quantity', e.target.value)}
            placeholder="1"
            required
            className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-4 py-3 text-sm placeholder:text-white/20 focus:outline-none focus:border-[#6c47ff]/60 focus:bg-white/[0.06] transition-all"
          />
        </div>

        {/* Unit price */}
        <div className="space-y-1.5">
          <label className="block text-[10px] font-medium text-white/40 uppercase tracking-widest">
            Unit Price (USD) <span className="text-red-400">*</span>
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 text-sm pointer-events-none">$</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={item.unit_price}
              onChange={(e) => onChange(item.id, 'unit_price', e.target.value)}
              placeholder="0.00"
              required
              className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl pl-8 pr-4 py-3 text-sm placeholder:text-white/20 focus:outline-none focus:border-[#6c47ff]/60 focus:bg-white/[0.06] transition-all"
            />
          </div>
        </div>

        {/* Description */}
        <div className="sm:col-span-2 space-y-1.5">
          <label className="block text-[10px] font-medium text-white/40 uppercase tracking-widest">
            Description / Justification <span className="text-white/20 normal-case text-[9px]">(optional)</span>
          </label>
          <input
            type="text"
            value={item.description}
            onChange={(e) => onChange(item.id, 'description', e.target.value)}
            placeholder="Why is this needed? Any specs or links?"
            className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-4 py-3 text-sm placeholder:text-white/20 focus:outline-none focus:border-[#6c47ff]/60 focus:bg-white/[0.06] transition-all"
          />
        </div>
      </div>
    </div>
  )
}

// ── Page ───────────────────────────────────────────────────────
export default function NewRequisitionPage() {
  const router = useRouter()

  const [title,        setTitle]        = React.useState<string>('')
  const [items,        setItems]        = React.useState<ItemRow[]>([emptyItem()])
  const [error,        setError]        = React.useState<string>('')
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false)

  // ── Item helpers ──────────────────────────────────────────
  function handleItemChange(id: string, field: keyof ItemRow, value: string) {
    setItems((prev) =>
      prev.map((item) => item.id === id ? { ...item, [field]: value } : item)
    )
  }

  function addItem() {
    setItems((prev) => [...prev, emptyItem()])
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((item) => item.id !== id))
  }

  // ── Totals ────────────────────────────────────────────────
  const grandTotal = items.reduce((sum, item) => {
    const qty   = parseFloat(item.quantity)   || 0
    const price = parseFloat(item.unit_price) || 0
    return sum + qty * price
  }, 0)

  // ── Submit ────────────────────────────────────────────────
  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')

    // Client-side validation
    if (!title.trim()) {
      setError('Requisition title is required.')
      return
    }

    for (let i = 0; i < items.length; i++) {
      const item = items[i]
      if (!item.name.trim()) {
        setError(`Item ${i + 1}: product name is required.`)
        return
      }
      const qty = parseFloat(item.quantity)
      if (isNaN(qty) || qty < 1 || !Number.isInteger(qty)) {
        setError(`Item ${i + 1}: quantity must be a whole number of at least 1.`)
        return
      }
      const price = parseFloat(item.unit_price)
      if (isNaN(price) || price < 0) {
        setError(`Item ${i + 1}: unit price must be 0 or more.`)
        return
      }
    }

    setIsSubmitting(true)

    try {
      const res = await fetch('/api/requisitions', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          items: items.map((item, i) => ({
            name:        item.name.trim(),
            description: item.description.trim() || null,
            quantity:    parseInt(item.quantity, 10),
            unit_price:  parseFloat(item.unit_price),
            sort_order:  i,
          })),
        }),
      })

      const data = await res.json() as ApiResponse

      if (!res.ok) {
        setError(data.error ?? 'Something went wrong. Please try again.')
        return
      }

      router.push('/requisitions')
      router.refresh()
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // ── Render ────────────────────────────────────────────────
  return (
    <main className="min-h-screen bg-[#0a0a0f] px-4 py-12">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[700px] h-[700px] rounded-full bg-[#6c47ff]/[0.05] blur-[140px]" />
      </div>

      <div className="relative max-w-2xl mx-auto">
        {/* Back */}
        <div className="mb-6">
          <Link href="/requisitions" className="text-sm text-white/40 hover:text-white/70 transition-colors">
            ← Back to Requisitions
          </Link>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Header card */}
          <div className="bg-[#111118] border border-white/[0.07] rounded-2xl p-6 mb-4">
            <div className="flex items-start gap-4 mb-6">
              <div className="w-10 h-10 rounded-xl bg-[#6c47ff]/15 border border-[#6c47ff]/30 flex items-center justify-center shrink-0">
                <svg className="w-5 h-5 text-[#6c47ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-semibold text-white tracking-tight">New Requisition</h1>
                <p className="text-sm text-white/40 mt-0.5">Add one or more items to your purchase request.</p>
              </div>
            </div>

            {/* Approval flow reminder */}
            <div className="flex items-center gap-2 text-xs text-white/25 flex-wrap mb-6">
              <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.07]">You</span>
              <span>→</span>
              <span className="px-2 py-0.5 rounded-md bg-amber-400/10 border border-amber-400/20 text-amber-400/60">Asst. Manager</span>
              <span>→</span>
              <span className="px-2 py-0.5 rounded-md bg-blue-400/10 border border-blue-400/20 text-blue-400/60">Manager</span>
              <span>→</span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-400/10 border border-emerald-400/20 text-emerald-400/60">Approved</span>
            </div>

            {/* Requisition title */}
            <div className="space-y-1.5">
              <label htmlFor="title" className="block text-xs font-medium text-white/50 uppercase tracking-widest">
                Requisition Title <span className="text-red-400">*</span>
              </label>
              <input
                id="title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Q3 Office Furniture, IT Equipment Upgrade"
                required
                className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-4 py-3.5 text-sm placeholder:text-white/20 focus:outline-none focus:border-[#6c47ff]/60 focus:bg-white/[0.06] transition-all"
              />
              <p className="text-[10px] text-white/25 pl-1">A name for this whole purchase request</p>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              {error}
            </div>
          )}

          {/* Items */}
          <div className="space-y-3 mb-4">
            {items.map((item, i) => (
              <ItemRowInput
                key={item.id}
                item={item}
                index={i}
                total={items.length}
                onChange={handleItemChange}
                onRemove={removeItem}
              />
            ))}
          </div>

          {/* Add item button */}
          <button
            type="button"
            onClick={addItem}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-dashed border-white/[0.12] text-white/40 hover:text-white/70 hover:border-white/20 hover:bg-white/[0.02] transition-all text-sm font-medium mb-6"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            Add another item
          </button>

          {/* Summary + submit */}
          <div className="bg-[#111118] border border-white/[0.07] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-xs text-white/40 uppercase tracking-widest mb-1">Order Summary</p>
                <p className="text-xs text-white/25">
                  {items.length} item{items.length !== 1 ? 's' : ''}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-white/40 mb-1">Total</p>
                <p className="text-2xl font-bold text-white tabular-nums tracking-tight">
                  {formatCurrency(grandTotal)}
                </p>
              </div>
            </div>

            {/* Line items summary */}
            {items.some((i) => i.name.trim()) && (
              <div className="mb-5 space-y-1.5 border-t border-white/[0.05] pt-4">
                {items.map((item, i) => {
                  const qty   = parseFloat(item.quantity)   || 0
                  const price = parseFloat(item.unit_price) || 0
                  const rowTotal = qty * price
                  if (!item.name.trim()) return null
                  return (
                    <div key={item.id} className="flex items-center justify-between text-xs">
                      <span className="text-white/50 truncate max-w-[60%]">
                        {item.name || `Item ${i + 1}`}
                        {qty > 1 && <span className="text-white/25 ml-1">×{qty}</span>}
                      </span>
                      <span className="text-white/40 tabular-nums">
                        {rowTotal > 0 ? formatCurrency(rowTotal) : '—'}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-[#6c47ff] hover:bg-[#5a3ad9] disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold rounded-xl py-3.5 transition-all duration-150 text-sm shadow-lg shadow-[#6c47ff]/20"
            >
              {isSubmitting ? 'Submitting…' : 'Submit Requisition'}
            </button>
          </div>
        </form>
      </div>
    </main>
  )
}