import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { Modal, errorClass, inputClass, labelClass, smallButtonClass } from '../ui'
import { addConsultant, consultantErrorMessage, listConsultants, retireConsultant, updateConsultant, type Consultant, type ConsultantInput } from './api'

// Consultants page (CLAUDE.md section 6a). The list everyone picks names from on the sale form.
// Each consultant has a name and a code; one who has left is marked as left and keeps their sales.
// Deleting a consultant who has left moves their history onto "Others", which is listed last.

const byName = (a: Consultant, b: Consultant) => Number(a.is_others) - Number(b.is_others) || a.name.localeCompare(b.name)

type Draft = { name: string; code: string }

// Checks a name and code typed on this page. Returns the cleaned values, or an error to show.
function checkDraft(draft: Draft): ConsultantInput | string {
  const name = draft.name.trim()
  const code = draft.code.trim()
  if (!name) return 'Enter a name.'
  if (!code) return 'Enter a code.'
  return { name, code }
}

export default function Consultants() {
  const [consultants, setConsultants] = useState<Consultant[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [newDraft, setNewDraft] = useState<Draft>({ name: '', code: '' })
  const [adding, setAdding] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)

  const [editing, setEditing] = useState<(Draft & { id: number; error: string | null; saving: boolean }) | null>(null)
  const [deleting, setDeleting] = useState<Consultant | null>(null)
  const [statusError, setStatusError] = useState<{ id: number; message: string } | null>(null)

  useEffect(() => {
    listConsultants()
      .then(setConsultants)
      .catch((err) => setLoadError(consultantErrorMessage(err)))
      .finally(() => setLoading(false))
  }, [])

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault()
    const input = checkDraft(newDraft)
    if (typeof input === 'string') {
      setAddError(input)
      return
    }
    setAdding(true)
    setAddError(null)
    try {
      const added = await addConsultant(input)
      setConsultants((list) => [...list, added].sort(byName))
      setNewDraft({ name: '', code: '' })
    } catch (err) {
      setAddError(consultantErrorMessage(err))
    } finally {
      setAdding(false)
    }
  }

  const replace = (saved: Consultant) => setConsultants((list) => list.map((c) => (c.id === saved.id ? saved : c)).sort(byName))

  const handleEdit = async (e: FormEvent) => {
    e.preventDefault()
    if (!editing) return
    const input = checkDraft(editing)
    if (typeof input === 'string') {
      setEditing({ ...editing, error: input })
      return
    }
    setEditing({ ...editing, saving: true, error: null })
    try {
      replace(await updateConsultant(editing.id, input))
      setEditing(null)
    } catch (err) {
      setEditing({ ...editing, saving: false, error: consultantErrorMessage(err) })
    }
  }

  const toggleActive = async (c: Consultant) => {
    setStatusError(null)
    try {
      replace(await updateConsultant(c.id, { active: !c.active }))
    } catch (err) {
      setStatusError({ id: c.id, message: consultantErrorMessage(err) })
    }
  }

  return (
    <div className="w-full max-w-3xl text-left text-sm">
      <form onSubmit={handleAdd} noValidate className="mb-6">
        <div className={labelClass}>Add consultant</div>
        <div className="flex gap-3">
          <input
            className={inputClass}
            value={newDraft.name}
            onChange={(e) => setNewDraft({ ...newDraft, name: e.target.value })}
            placeholder="Name"
            aria-label="Name"
          />
          <input
            className={`${inputClass} max-w-32`}
            value={newDraft.code}
            onChange={(e) => setNewDraft({ ...newDraft, code: e.target.value })}
            placeholder="Code"
            aria-label="Code"
          />
          <button type="submit" className="btn gap-2 shrink-0" disabled={adding}>
            <Plus size={18} />
            {adding ? 'Adding...' : 'Add'}
          </button>
        </div>
        {addError && <div className={errorClass}>{addError}</div>}
      </form>

      {loading ? (
        <p className="py-12 text-center text-[var(--text)]/70">Loading consultants...</p>
      ) : loadError ? (
        <p className="py-12 text-center text-red-400">Could not load consultants: {loadError}</p>
      ) : consultants.length === 0 ? (
        <p className="py-12 text-center text-[var(--text)]/70">No consultants yet. Add the first one above.</p>
      ) : (
        <ul className="rounded-xl border border-[var(--border)]">
          {consultants.map((c) => (
            <li key={c.id} className="border-b border-[var(--border)] last:border-0 px-4 py-3">
              {editing?.id === c.id ? (
                <form onSubmit={handleEdit} noValidate>
                  <div className="flex items-center gap-2">
                    <input
                      className={inputClass}
                      value={editing.name}
                      onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                      aria-label={`Name for ${c.name}`}
                      autoFocus
                    />
                    <input
                      className={`${inputClass} max-w-32`}
                      value={editing.code}
                      onChange={(e) => setEditing({ ...editing, code: e.target.value })}
                      placeholder="Code"
                      aria-label={`Code for ${c.name}`}
                    />
                    <button type="submit" className={smallButtonClass} disabled={editing.saving}>
                      {editing.saving ? 'Saving...' : 'Save'}
                    </button>
                    <button type="button" className={smallButtonClass} onClick={() => setEditing(null)}>
                      Cancel
                    </button>
                  </div>
                  {editing.error && <div className={errorClass}>{editing.error}</div>}
                </form>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Link
                        to={`/sales/consultants/${c.id}`}
                        className={`font-semibold hover:text-[var(--accent)] ${c.active ? 'text-[var(--text-h)]' : 'text-[var(--text)]/60'}`}
                      >
                        {c.name}
                      </Link>
                      {c.is_others ? (
                        <span className="text-xs text-[var(--text)]/60">Sales of consultants who have left</span>
                      ) : c.code ? (
                        <span className="tabular-nums text-[var(--text)]/70">{c.code}</span>
                      ) : (
                        <span className="text-xs font-semibold text-orange-400">No code</span>
                      )}
                      {!c.active && !c.is_others && <span className="rounded px-2 py-0.5 text-xs font-semibold bg-[var(--border)]">Left</span>}
                    </div>
                    <div className="flex gap-2">
                      <Link to={`/sales/consultants/${c.id}`} className={smallButtonClass}>
                        View
                      </Link>
                      {!c.is_others && (
                        <>
                          <button
                            className={smallButtonClass}
                            onClick={() => setEditing({ id: c.id, name: c.name, code: c.code ?? '', error: null, saving: false })}
                          >
                            Edit
                          </button>
                          <button className={smallButtonClass} onClick={() => toggleActive(c)}>
                            {c.active ? 'Mark as left' : 'Mark as active'}
                          </button>
                        </>
                      )}
                      {!c.active && !c.is_others && (
                        <button className={smallButtonClass} onClick={() => setDeleting(c)}>
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                  {statusError?.id === c.id && <div className={errorClass}>{statusError.message}</div>}
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {deleting && (
        <DeleteConsultantDialog
          consultant={deleting}
          onDeleted={() => {
            // Others' totals changed too, so reload the list.
            listConsultants()
              .then(setConsultants)
              .catch((err) => setLoadError(consultantErrorMessage(err)))
            setDeleting(null)
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  )
}

function DeleteConsultantDialog({
  consultant,
  onDeleted,
  onClose,
}: {
  consultant: Consultant
  onDeleted: () => void
  onClose: () => void
}) {
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [confirmed, setConfirmed] = useState(false)

  const handleDelete = async () => {
    setDeleting(true)
    setError(null)
    try {
      await retireConsultant(consultant.id)
      onDeleted()
    } catch (err) {
      setError(consultantErrorMessage(err))
      setDeleting(false)
    }
  }

  return (
    <Modal title={`Delete ${consultant.name}?`} onClose={onClose}>
      <div className="space-y-2 text-sm text-[var(--text)]/80 mb-4">
        <div>Everything {consultant.name} has moves to Others first, so the store keeps it:</div>
        <ul className="list-disc pl-5 space-y-1">
          <li>their sales (and any sale they entered, audited or checked payment on)</li>
          <li>their opening balance, added onto Others'</li>
          <li>their shifts, added onto Others' for the same months, so everyone else's past targets stay the same</li>
        </ul>
        <div>Then {consultant.name} is removed permanently. This cannot be undone and they cannot be brought back.</div>
      </div>
      <label className="flex items-start gap-3 mb-4 cursor-pointer">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        <span className="text-sm text-[var(--text-h)]">I understand {consultant.name} cannot be brought back.</span>
      </label>
      {error && <div className={`${errorClass} mb-4`}>{error}</div>}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onClose} className="px-4 text-sm font-semibold text-[var(--text)]/80 hover:text-[var(--text-h)] cursor-pointer">
          Cancel
        </button>
        <button type="button" className="btn" onClick={handleDelete} disabled={deleting || !confirmed}>
          {deleting ? 'Moving to Others...' : 'Move to Others and delete'}
        </button>
      </div>
    </Modal>
  )
}
