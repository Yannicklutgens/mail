import {Button, CopyField, Modal} from "@jannes64/ui";
import {useEffect, useState} from "react";
import WarningPopup from "../../../components/WarningPopup.tsx";
import type {DkimRecord} from "../../../models/dkim-record.model.ts";
import {deleteDomain, getDomainDkim} from "../../../services/mailboxAdminService.ts";

export default function DomainDetailModal({domain, mailboxCount, onSave, onClose}: {
  domain: string,
  mailboxCount: number,
  onSave: () => void,
  onClose: () => void
}) {

  const [dkim, setDkim] = useState<DkimRecord | null>(null)
  const [dkimError, setDkimError] = useState("")
  const [error, setError] = useState("")
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    getDomainDkim(domain).then((res) => {
      if(typeof res === "string") {
        setDkimError(res)
      } else {
        setDkim(res)
      }
    })
  }, [domain])

  async function removeDomain() {
    const res = await deleteDomain(domain)
    if(res === true) {
      onSave()
      onClose()
    } else {
      setError(res)
    }
  }

  if(confirmDelete) {
    return (
      <WarningPopup
      onClose={() => setConfirmDelete(false)}
      next={removeDomain}
      message={`Are you sure you want to delete ${domain}? Its DKIM keys will be removed.`}
      />
    )
  }

  return (
    <Modal onDismiss={onClose}>
      <h3>{domain}</h3>
      <p className="muted">
        {mailboxCount} mailbox{mailboxCount === 1 ? "" : "es"} on this domain
      </p>

      <p className="muted">DKIM TXT record:</p>
      {dkim ? (
      <>
        <CopyField label="Name" value={dkim.name} />
        <CopyField label="Value" value={dkim.value} multiline rows={6} />
      </>
      ) : dkimError ? (
      <p className="error-text">{dkimError}</p>
      ) : (
      <p className="muted">Loading...</p>
      )}

      <div className="page-actions" style={{ marginTop: 16 }}>
        <Button
          variant="danger"
          onClick={() => { setError(""); setConfirmDelete(true) }}
        >Delete Domain</Button>
      </div>
      {error && <p className="error-text">{error}</p>}
      <div className="page-actions" style={{ marginTop: 16 }}>
        <Button
          variant="default"
          onClick={onClose}
        >Close</Button>
      </div>
    </Modal>
  )
}
