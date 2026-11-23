import {Button, PageHeader, Panel, Select} from "@jannes64/ui";
import {useEffect, useState} from "react";
import {getDomains, getMailbox, getMailboxes} from "../../../services/mailboxAdminService.ts";
import type {Mailbox} from "../../../models/mailbox.model.ts";
import type {DomainRecord} from "../../../models/domain.model.ts";
import CreateMailboxModal from "./CreateMailboxModal.tsx";
import MailboxDetailModal from "./MailboxDetailModal.tsx";

export default function MailboxesPage() {

  const [showCreateMailboxModal, setShowCreateMailboxModal] = useState(false);
  const [showMailboxDetailModal, setShowMailboxDetailModal] = useState(false);

  const [mailboxes, setMailboxes] = useState<Mailbox[] | null>(null)
  const [selectedMailbox, setSelectedMailbox] = useState<Mailbox | null>(null)

  const [domains, setDomains] = useState<DomainRecord[]>([])
  const [search, setSearch] = useState("")
  const [domainFilter, setDomainFilter] = useState("")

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
    getDomains().then(setDomains)
  }, [])

  const query = search.trim().toLowerCase()
  const filteredMailboxes = (mailboxes ?? []).filter((m) =>
    (domainFilter === "" || m.domain === domainFilter) &&
    (query === "" || m.email.toLowerCase().includes(query) || m.username.toLowerCase().includes(query))
  )

  return (
  <div>
    <PageHeader
    title="Mailboxes"
    actions={
      <Button variant="primary" onClick={() => setShowCreateMailboxModal(true)}>
        Create Mailbox
      </Button>
    }
    />
    <Panel
    headerStart={
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search email or username"
        style={{ flex: "1 1 200px" }}
      />
    }
    headerEnd={
      <Select
        value={domainFilter}
        onChange={(e) => setDomainFilter(e.target.value)}
        style={{ flex: "0 1 200px" }}
      >
        <option value="">All domains</option>
        {domains.map((d) => (
          <option key={d.id} value={d.domain}>{d.domain}</option>
        ))}
      </Select>
    }>
      { mailboxes === null ? (
      <p className="muted" style={{ padding: "20px" }}>Loading...</p>
      ) : mailboxes.length === 0 ? (
      <p className="muted" style={{ padding: "20px" }}>No mailboxes found</p>
      ) : filteredMailboxes.length === 0 ? (
      <p className="muted" style={{ padding: "20px" }}>No mailboxes match the filter</p>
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
        {filteredMailboxes.map((m) => (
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
    </Panel>
    {showCreateMailboxModal && (
    <CreateMailboxModal onSave={loadMailboxes} onClose={() => setShowCreateMailboxModal(false)}/>
    )}

    {showMailboxDetailModal && (
    <MailboxDetailModal onSave={loadMailboxes} mailbox={selectedMailbox} onClose={() => setShowMailboxDetailModal(false)}/>
    )}
  </div>
  )
}
