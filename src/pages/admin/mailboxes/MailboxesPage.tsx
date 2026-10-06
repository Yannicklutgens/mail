import {Button, PageHeader, TableWrap} from "@jannes64/ui";
import {useEffect, useState} from "react";
import {getMailbox, getMailboxes} from "../../../services/mailboxAdminService.ts";
import type {Mailbox} from "../../../models/mailbox.model.ts";
import CreateMailboxModal from "./CreateMailboxModal.tsx";
import MailboxDetailModal from "./MailboxDetailModal.tsx";
import CreateDomainModal from "./CreateDomainModal.tsx";

export default function MailboxesPage() {

  const [showCreateMailboxModal, setShowCreateMailboxModal] = useState(false);
  const [showCreateDomainModal, setShowCreateDomainModal] = useState(false);
  const [showMailboxDetailModal, setShowMailboxDetailModal] = useState(false);

  const [mailboxes, setMailboxes] = useState<Mailbox[] | null>(null)
  const [selectedMailbox, setSelectedMailbox] = useState<Mailbox | null>(null)

  async function loadMailboxes() {
    const mailboxes = await getMailboxes();
    if(mailboxes === null) {
      // handle error
    } else {
      setMailboxes(mailboxes)
    }
  }

  async function openMailboxDetails(email: string) {
    setSelectedMailbox(getMailbox(email));
    setShowMailboxDetailModal(true)
  }

  useEffect(() => {
    loadMailboxes()
  }, [])

  return (
  <div>
    <PageHeader
    title="Mailboxes"
    actions={
      <div className="page-actions">
        <Button variant="primary" onClick={() => setShowCreateDomainModal(true)}>
          Onboard Domain
        </Button>
        <Button variant="primary" onClick={() => setShowCreateMailboxModal(true)}>
          Create Mailbox
        </Button>
      </div>
    }
    />
    <TableWrap>
      { mailboxes === null ? (
      <p className="muted" style={{ padding: "20px" }}>Loading...</p>
      ) : mailboxes.length === 0 ? (
      <p className="muted" style={{ padding: "20px" }}>No mailboxes found</p>
      ) : (
      <table>
        <thead>
        <tr>
          <th>Email</th>
          <th>Username</th>
          <th>Domain</th>
        </tr>
        </thead>
        <tbody>
        {mailboxes.map((m) => (
        <tr key={m.email}>
          <td>
            <Button onClick={() => openMailboxDetails(m.email)} variant="link">{m.email}</Button>
          </td>
          <td>
            {m.username}
          </td>
          <td>
            {m.domain}
          </td>
        </tr>
        ))}
        </tbody>
      </table>
      )}
    </TableWrap>
    {showCreateMailboxModal && (
    <CreateMailboxModal onSave={loadMailboxes} onClose={() => setShowCreateMailboxModal(false)}/>
    )}

    {showMailboxDetailModal && (
    <MailboxDetailModal onSave={loadMailboxes} mailbox={selectedMailbox} onClose={() => setShowMailboxDetailModal(false)}/>
    )}

    {showCreateDomainModal && (
    <CreateDomainModal onClose={() => setShowCreateDomainModal(false)}/>
    )}
  </div>
  )
}