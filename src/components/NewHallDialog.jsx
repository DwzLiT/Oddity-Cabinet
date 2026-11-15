import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'

// "Nauja salė" form in a pop-up window. Built on the browser's <dialog> like the Lightbox:
// Esc closes it, keyboard focus stays inside and the page behind can't be clicked.
// A click on the dark background closes it too.
// onCreated(hall) gets the new row (user_id is set by the database default, never by us).
export default function NewHallDialog({ open, onClose, onCreated }) {
  const dialog = useRef(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  function close() {
    if (saving) return
    setError('')
    onClose()
  }

  async function submit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const { data, error: dbError } = await supabase
      .from('collections')
      .insert({ name: name.trim(), description: description.trim() || null })
      .select('id, name, description, created_at')
      .single()
    setSaving(false)
    if (dbError) return setError('Nepavyko sukurti salės. ' + dbError.message)

    setName('')
    setDescription('')
    onCreated(data)
  }

  return (
    // onClose fires for Esc too, so the parent's state always matches the dialog.
    // onCancel: while saving, Esc must not close it halfway through.
    <dialog ref={dialog} className="modal" aria-labelledby="new-hall-title"
      onClose={close} onCancel={(e) => { if (saving) e.preventDefault() }}
      onClick={(e) => { if (e.target === dialog.current) close() }}>
      <form className="form modal-form" onSubmit={submit}>
        <p className="form-title" id="new-hall-title">Nauja salė</p>
        <label>
          Pavadinimas
          {/* autoFocus: the dialog opens with the cursor already in the name field. */}
          <input required autoFocus maxLength={80} placeholder="pvz. Keista gamta" value={name}
            onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Aprašymas (nebūtina)
          <input maxLength={500} placeholder="Kas bus šioje salėje?" value={description}
            onChange={(e) => setDescription(e.target.value)} />
        </label>
        {error && <p className="msg msg-error" role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={close} disabled={saving}>Atšaukti</button>
          <button className="btn" type="submit" disabled={saving || !name.trim()}>
            {saving ? 'Kuriama…' : 'Sukurti salę'}
          </button>
        </div>
      </form>
      <button type="button" className="lightbox-close" onClick={close} aria-label="Uždaryti">×</button>
    </dialog>
  )
}
