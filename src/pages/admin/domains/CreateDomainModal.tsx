import {useState} from "react";
import {Button, CopyField, Field, Modal} from "@jannes64/ui";
import {createDomain} from "../../../services/mailboxAdminService.ts";

export default function CreateDomainModal({onSave, onClose}: {onSave: () => void, onClose: () => void}) {

  const [domain, setDomain] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const [dkim, setDkim] = useState<{name: string, value: string}>({name: "", value: ""})
  async function sendDomainCreation() {
    setError("")
    const res = await createDomain(domain)
    if(res.status) {
      setDkim(res.dkim)
      setSent(true)
      onSave()

    } else {
      setError(res.message)
    }
  }

  return (
  <Modal onDismiss={onClose}>
    <h3>Onboard domain</h3>
    {sent ? (
    <div>
      <p>Domain has been created</p>
      <p className="muted">Add this TXT record to your DNS:</p>
      <CopyField label="Name" value={dkim.name} />
      <CopyField label="Value" value={dkim.value} multiline rows={6} />
      <div className="page-actions">
        <Button
        variant="primary"
        onClick={onClose}
        >Close</Button>
      </div>
    </div>
    ) : (
    <div>
      <Field label="Domain">
        <input
        value={domain}
        onChange={(e) => setDomain(e.target.value)}
        style={{ width: "100%" }}
        />
      </Field>
      {error && <p className="error-text">{error}</p>}
      <div className="page-actions">
        <Button variant="primary" onClick={sendDomainCreation}>
          Create Domain
        </Button>
        <Button onClick={onClose}>
          Cancel
        </Button>
      </div>
    </div>
    )}
  </Modal>
  )
}