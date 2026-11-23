import {Button, PageHeader, Panel} from "@jannes64/ui";
import {useEffect, useState} from "react";
import {getDomains, getMailboxes} from "../../../services/mailboxAdminService.ts";
import type {DomainRecord} from "../../../models/domain.model.ts";
import CreateDomainModal from "./CreateDomainModal.tsx";
import DomainDetailModal from "./DomainDetailModal.tsx";

export default function DomainsPage() {

  const [showCreateDomainModal, setShowCreateDomainModal] = useState(false);

  const [domains, setDomains] = useState<DomainRecord[] | null>(null)
  const [mailboxCounts, setMailboxCounts] = useState<Record<string, number>>({})
  const [selectedDomain, setSelectedDomain] = useState<string | null>(null)

  async function loadDomains() {
    const [domains, mailboxes] = await Promise.all([getDomains(), getMailboxes()])

    const counts: Record<string, number> = {}
    for(const m of mailboxes ?? []) {
      counts[m.domain] = (counts[m.domain] ?? 0) + 1
    }

    setMailboxCounts(counts)
    setDomains(domains)
  }

  useEffect(() => {
    loadDomains()
  }, [])

  return (
  <div>
    <PageHeader
    title="Domains"
    actions={
      <Button variant="primary" onClick={() => setShowCreateDomainModal(true)}>
        Onboard Domain
      </Button>
    }
    />
    <Panel>
      { domains === null ? (
      <p className="muted" style={{ padding: "20px" }}>Loading...</p>
      ) : domains.length === 0 ? (
      <p className="muted" style={{ padding: "20px" }}>No domains found</p>
      ) : (
      <table>
        <thead>
        <tr>
          <th>Domain</th>
          <th>Mailboxes</th>
        </tr>
        </thead>
        <tbody>
        {domains.map((d) => (
        <tr key={d.id}>
          <td>
            <Button onClick={() => setSelectedDomain(d.domain)} variant="link">{d.domain}</Button>
          </td>
          <td>
            {mailboxCounts[d.domain] ?? 0}
          </td>
        </tr>
        ))}
        </tbody>
      </table>
      )}
    </Panel>

    {showCreateDomainModal && (
    <CreateDomainModal onSave={loadDomains} onClose={() => setShowCreateDomainModal(false)}/>
    )}

    {selectedDomain !== null && (
    <DomainDetailModal
    domain={selectedDomain}
    mailboxCount={mailboxCounts[selectedDomain] ?? 0}
    onSave={loadDomains}
    onClose={() => setSelectedDomain(null)}
    />
    )}
  </div>
  )
}
