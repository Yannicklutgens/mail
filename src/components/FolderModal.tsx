import {useState} from "react";
import {Button, Field, Modal} from "@jannes64/ui";
import {createFolder} from "../services/mailboxUserService.ts";
import type {Folder} from "../models/mailbox.model.ts";

// new folder, top level or inside `parent`
export default function FolderModal({mailbox, parent, onSave, onClose}: {
  mailbox: string,
  parent?: Folder,
  onSave: () => void,
  onClose: () => void
}) {

  const [name, setName] = useState("")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

  async function sendCreateFolder() {
    if (saving || !name.trim()) return
    setError("")
    setSaving(true)
    const result = await createFolder(mailbox, name.trim(), parent?.path)
    setSaving(false)
    if (result.ok) {
      onSave()
      onClose()
    } else {
      setError(result.message ?? "Could not create the folder")
    }
  }

  return (
  <Modal onDismiss={onClose}>
    <h3>{parent ? "New subfolder" : "New folder"}</h3>
    <form onSubmit={e => { e.preventDefault(); sendCreateFolder() }}>
      {parent && <p className="muted">Inside: {parent.name}</p>}
      <Field label="Name">
        <input
          value={name}
          autoFocus
          maxLength={100}
          onChange={e => setName(e.target.value)}
          style={{width: "100%"}}
        />
      </Field>
      {error && <p className="error-text">{error}</p>}
      <div className="page-actions">
        <Button type="submit" variant="primary" disabled={saving || !name.trim()}>
          {saving ? "Creating…" : "Create"}
        </Button>
        <Button type="button" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  </Modal>
  )
}
