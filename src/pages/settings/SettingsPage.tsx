import {Button, PageHeader, Panel} from "@jannes64/ui";
import {useState} from "react";
import AddMailboxModal from "./AddMailboxModal.tsx";
import EditMailboxModal from "./EditMailboxModal.tsx";
import {loadMailboxes, useUserMailboxes} from "../../stores/UserMailbox.store.ts";
import {OFFLINE_LABEL, useOnline} from "../../stores/Network.store.ts";

export default function SettingsPage() {

  const [showAddMailboxModal, setShowAddMailboxModal] = useState(false)
  // id of the mailbox open in the edit modal
  const [editing, setEditing] = useState<string | null>(null)

  const {mailboxes} = useUserMailboxes()
  const editingMailbox = mailboxes.find(m => m.id === editing)
  // Android app offline: mailboxes can't be added, changed or removed
  const online = useOnline()

  return (<div>
    <PageHeader
      title="Settings"
      actions={
        <Button variant="primary" disabled={!online} label={online ? undefined : OFFLINE_LABEL} onClick={() => setShowAddMailboxModal(true)}>
          Add mailbox
        </Button>
      }
    />
    <Panel>
      {mailboxes.length === 0 ? (
        <p className="muted" style={{padding: "20px"}}>No mailboxes yet</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Email</th>
              <th>Display name</th>
              <th>Server</th>
            </tr>
          </thead>
          <tbody>
          {mailboxes.map(m => (
            <tr key={m.id}>
              <td>
                <Button onClick={() => setEditing(m.id)} variant="link">{m.email}</Button>
              </td>
              <td>{m.username || <span className="muted">—</span>}</td>
              <td>{m.server ?? "This server"}</td>
            </tr>
          ))}
          </tbody>
        </table>
      )}
    </Panel>
    {showAddMailboxModal && (
      <AddMailboxModal onSave={() => loadMailboxes()} onClose={() => setShowAddMailboxModal(false)} />
    )}
    {editingMailbox && (
      <EditMailboxModal mailbox={editingMailbox} onSave={() => loadMailboxes()} onClose={() => setEditing(null)} />
    )}
  </div>)
}
