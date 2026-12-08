import { useEffect, type ReactNode } from 'react'

// Plain shared styles for Sales Tracker pages until a design is approved (CLAUDE.md section 4).
export const inputClass =
  'w-full bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg px-3 py-2 text-sm text-[var(--text-h)] placeholder-[var(--text)]/40 outline-none'
export const labelClass = 'block text-xs font-bold text-[var(--text)]/80 uppercase tracking-wider mb-1.5'
export const errorClass = 'mt-1 text-xs font-semibold text-red-400'
export const smallButtonClass =
  'inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--text-h)] hover:border-[var(--accent)] disabled:opacity-50 cursor-pointer'

export function Modal({ title, wide, onClose, children }: { title: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${wide ? 'max-w-3xl' : 'max-w-md'} my-8 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-6 text-left`}
      >
        <div className="text-xl font-bold text-[var(--text-h)] mb-5">{title}</div>
        {children}
      </div>
    </div>
  )
}

export function Toggle({ label, pressed, onChange }: { label: string; pressed: boolean; onChange: (pressed: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => onChange(!pressed)}
      className={`rounded-lg border px-3 py-2 text-sm font-semibold cursor-pointer ${
        pressed
          ? 'border-[var(--accent)] bg-[var(--accent-bg)] text-[var(--accent)]'
          : 'border-[var(--border)] text-[var(--text)]/80 hover:border-[var(--accent)]'
      }`}
    >
      {label}
    </button>
  )
}

export function YesNo({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <div role="group" aria-label={label} className="inline-flex gap-2">
      <Toggle label="Yes" pressed={value} onChange={() => onChange(true)} />
      <Toggle label="No" pressed={!value} onChange={() => onChange(false)} />
    </div>
  )
}
