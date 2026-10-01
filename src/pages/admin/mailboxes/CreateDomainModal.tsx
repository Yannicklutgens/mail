import {useState} from "react";
import {Button, Field, Modal} from "@jannes64/ui";
import {createDomain} from "../../../services/mailboxService.ts";

export default function CreateDomainModal({onClose}: {onClose: () => void}) {

  const [domain, setDomain] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function sendDomainCreation() {
    setError("")
    const res = await createDomain(domain)
    if(res === true) {
      setSent(true)

    } else {
      setError(res)
    }
  }

  return (
  <Modal onDismiss={onClose}>
    <h3>Onboard domain</h3>
    {sent ? (
    <div>
      <p>Domain has been created</p>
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