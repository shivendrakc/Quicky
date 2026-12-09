import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { Modal, errorClass, inputClass, labelClass, smallButtonClass } from '../ui'
import { addConsultant, consultantErrorMessage, deleteConsultant, listConsultants, renameConsultant, type Consultant } from './api'

// Consultants page (CLAUDE.md section 6a). The list everyone picks names from on the sale form.
// Personal profiles come later.

const byName = (a: Consultant, b: Consultant) => a.name.localeCompare(b.name)

export default function Consultants() {
  const [consultants, setConsultants] = useState<Consultant[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [newName, setNewName] = useState('')
  const [adding, setAdding] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)

  const [renaming, setRenaming] = useState<{ id: number; name: string; error: string | null; saving: boolean } | null>(null)
  const [deleting, setDeleting] = useState<Consultant | null>(null)

  useEffect(() => {
    listConsultants()
      .then(setConsultants)
      .catch((err) => setLoadError(consultantErrorMessage(err)))
      .finally(() => setLoading(false))
  }, [])

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault()
    const name = newName.trim()
    if (!name) {
      setAddError('Enter a name.')
      return
    }
    setAdding(true)
    setAddError(null)
    try {
      const added = await addConsultant(name)
      setConsultants((list) => [...list, added].sort(byName))
      setNewName('')
    } catch (err) {
      setAddError(consultantErrorMessage(err))
    } finally {
      setAdding(false)
    }
  }

  const handleRename = async (e: FormEvent) => {
    e.preventDefault()
    if (!renaming) return
    const name = renaming.name.trim()
    if (!name) {
      setRenaming({ ...renaming, error: 'Enter a name.' })
      return
    }
    setRenaming({ ...renaming, saving: true, error: null })
    try {
      const saved = await renameConsultant(renaming.id, name)
      setConsultants((list) => list.map((c) => (c.id === saved.id ? saved : c)).sort(byName))
      setRenaming(null)
    } catch (err) {
      setRenaming({ ...renaming, saving: false, error: consultantErrorMessage(err) })
    }
  }

  return (
    <div className="w-full max-w-2xl text-left text-sm">
      <form onSubmit={handleAdd} noValidate className="mb-6">
        <label className={labelClass} htmlFor="new-consultant">
          Add consultant
        </label>
        <div className="flex gap-3">
          <input
            id="new-consultant"
            className={inputClass}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Full name"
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
              {renaming?.id === c.id ? (
                <form onSubmit={handleRename} noValidate>
                  <div className="flex items-center gap-2">
                    <input
                      className={inputClass}
                      value={renaming.name}
                      onChange={(e) => setRenaming({ ...renaming, name: e.target.value })}
                      aria-label={`New name for ${c.name}`}
                      autoFocus
                    />
                    <button type="submit" className={smallButtonClass} disabled={renaming.saving}>
                      {renaming.saving ? 'Saving...' : 'Save'}
                    </button>
                    <button type="button" className={smallButtonClass} onClick={() => setRenaming(null)}>
                      Cancel
                    </button>
                  </div>
                  {renaming.error && <div className={errorClass}>{renaming.error}</div>}
                </form>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <Link to={`/sales/consultants/${c.id}`} className="font-semibold text-[var(--text-h)] hover:text-[var(--accent)]">
                    {c.name}
                  </Link>
                  <div className="flex gap-2">
                    <Link to={`/sales/consultants/${c.id}`} className={smallButtonClass}>
                      View
                    </Link>
                    <button
                      className={smallButtonClass}
                      onClick={() => setRenaming({ id: c.id, name: c.name, error: null, saving: false })}
                    >
                      Rename
                    </button>
                    <button className={smallButtonClass} onClick={() => setDeleting(c)}>
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {deleting && (
        <DeleteConsultantDialog
          consultant={deleting}
          onDeleted={(id) => {
            setConsultants((list) => list.filter((c) => c.id !== id))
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
  onDeleted: (id: number) => void
  onClose: () => void
}) {
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const handleDelete = async () => {
    setDeleting(true)
    setError(null)
    try {
      await deleteConsultant(consultant.id)
      onDeleted(consultant.id)
    } catch (err) {
      setError(consultantErrorMessage(err))
      setDeleting(false)
    }
  }

  return (
    <Modal title={`Delete ${consultant.name}?`} onClose={onClose}>
      <div className="text-sm text-[var(--text)]/80 mb-4">
        {consultant.name} will be removed from the list permanently. Consultants linked to any sale cannot be deleted.
      </div>
      {error && <div className={`${errorClass} mb-4`}>{error}</div>}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onClose} className="px-4 text-sm font-semibold text-[var(--text)]/80 hover:text-[var(--text-h)] cursor-pointer">
          Cancel
        </button>
        <button type="button" className="btn" onClick={handleDelete} disabled={deleting}>
          {deleting ? 'Deleting...' : 'Delete permanently'}
        </button>
      </div>
    </Modal>
  )
}
