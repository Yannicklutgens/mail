import {useEffect, useState} from "react";
import {Button, Field, Modal, Select} from "@jannes64/ui";
import {createMailbox, getDomains} from "../../../services/mailboxAdminService.ts";
import type {DomainRecord} from "../../../models/domain.model.ts";

export default function CreateMailboxModal({onSave, onClose}: {onSave: () => void, onClose: () => void}) {

  const [username, setUsername] = useState("");
  const [domain, setDomain] = useState("");
  const [password, setPassword] = useState("");
  const [domains, setDomains] = useState<DomainRecord[]>([]);

  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    loadMailboxModal()
  }, [])

  async function loadMailboxModal() {
    setDomains(await getDomains())
  }


  async function submitMailbox() {
    setError("")
    const res = await createMailbox(username, password, domain)
    if(res === true) {
      onSave()
      setSent(true)


    } else {
      setError(res)
    }
  }

  return (
  <Modal onDismiss={onClose}>
    <h3>Create mailbox</h3>
    {sent ? (
    <div>
      <p>Mailbox has been created</p>
      <div className="page-actions">
        <Button
        variant="primary"
        onClick={onClose}
        >Close</Button>
      </div>
    </div>
    ) : (
    <div>
      <Field label="Username">
        <input
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        style={{ width: "100%" }}
        />
      </Field>
      <Field label="Domain">

        <Select
        value={domain}
        onChange={(e) => setDomain(e.target.value)}
        style={{ width: "100%" }}
        >
          <option value="" disabled>Select a domain</option>
          {domains.map((d) => (
            <option value={d.domain}>{d.domain}</option>
          ))}

        </Select>
      </Field>
      <Field label="Password">
        <input
        value={password}
        type={password}
        onChange={(e) => setPassword(e.target.value)}
        style={{ width: "100%" }}
        />
      </Field>
      {error && <p className="error-text">{error}</p>}
      <div className="page-actions">
        <Button variant="primary" onClick={submitMailbox}>
          Create mailbox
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