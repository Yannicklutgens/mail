import {Button, PageHeader, TableWrap} from "@jannes64/ui";
import {useEffect, useState} from "react";
import type {UserMailbox} from "../../models/mailbox.model.ts";
import {getMailboxes} from "../../services/mailboxUserService.ts";
import AddMailboxModal from "./AddMailboxModal.tsx";

export default function SettingsPage() {

  const [userMailboxes, setUserMailboxes] = useState<UserMailbox[]>([])
  const [showAddMailboxModal, setShowAddMailboxModal] = useState(false)

  async function load() {
    const mailboxes = await getMailboxes()
    if(mailboxes) {
      setUserMailboxes(mailboxes)
    }
  }

  useEffect(() => {
    load()
  }, [])

  return (<div>
    <PageHeader
      title="Settings"
    />
    <PageHeader
      title="Mailboxes"
      actions={
        <Button
        variant="primary"
        onClick={() => setShowAddMailboxModal(true)}
        >Add mailbox</Button>
      }
    />
    <TableWrap>
      <table>
        <thead>
        <tr>
          <th>Email</th>
        </tr>
        </thead>
        <tbody>
        {userMailboxes.map((m) => (
        <tr key={m.email}>
          <td>
            {m.email}
          </td>
        </tr>
        ))}
        </tbody>
      </table>
    </TableWrap>
    {showAddMailboxModal && (
      <AddMailboxModal onSave={() => load()} onClose={() => setShowAddMailboxModal(false)} />
    )}
  </div>)
}
