import {useState} from "react";
import {api} from "../../../api/client.ts";
import {Button, Field, Modal} from "@jannes64/ui";

export default function CreateDomainModal({onClose}: {onClose: () => void}) {

  const [domain, setDomain] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function sendDomainCreation() {
    setError("")
    const res = await api.post("/admin/mailboxes/domains", {
      domain
    })
    if(res.status === 200) {
      setSent(true)

    } else {
      const {message} = await res.json()
      setError(message)
    }
  }

  return (
  <Modal onDismiss={onClose}>
    <h3>Create user</h3>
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
      <Field label="Email">
        <input
        value={domain}
        onChange={(e) => setDomain(e.target.value)}
        style={{ width: "100%" }}
        />
      </Field>
      {error && <p className="error-text">{error}</p>}
      <div className="page-actions">
        <Button variant="primary" onClick={sendDomainCreation}>
          Send registration request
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