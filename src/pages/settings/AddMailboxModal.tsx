import {useState} from "react";
import {Button, Field, Modal} from "@jannes64/ui";
import {addMailbox} from "../../services/mailboxUserService.ts";

export default function AddMailboxModal({onSave, onClose}: {onSave: () => void, onClose: () => void}) {

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function sendAddMailbox() {
    setError("")
    if(await addMailbox(email, password)) {
      onSave()
      onClose()
    } else {
      setError("Email password combination not correct")
    }
  }

  return (
  <Modal onDismiss={onClose}>
    <h3>Add Mailbox</h3>
    <div>
      <Field label="Email">
        <input
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        style={{ width: "100%" }}
        />
      </Field>
      <Field label="Password">
        <input
        value={password}
        type="password"
        onChange={(e) => setPassword(e.target.value)}
        style={{ width: "100%" }}
        />
      </Field>
      {error && <p className="error-text">{error}</p>}
      <div className="page-actions">
        <Button variant="primary" onClick={sendAddMailbox}>
          Add Mailbox
        </Button>
        <Button onClick={onClose}>
          Cancel
        </Button>
      </div>
    </div>
  </Modal>
  )
}