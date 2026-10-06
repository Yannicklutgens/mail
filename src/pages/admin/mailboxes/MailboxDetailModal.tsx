import {Button, Field, Modal} from "@jannes64/ui";
import {useState} from "react";
import WarningPopup from "../../../components/WarningPopup.tsx";
import type {Mailbox} from "../../../models/mailbox.model.ts";
import {deleteMailbox, updateMailbox} from "../../../services/mailboxAdminService.ts";

export default function MailboxDetailModal({onSave, onClose, mailbox}: {onSave: () => void, onClose: () => void, mailbox: Mailbox | null}) {

  if(mailbox === null) {
    onClose();
    return;
  }
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [response, setResponse] = useState("")

  const [pending, setPending] = useState<{
    message: string;
    run: () => void;
  } | null>(null);


  async function updateUser() {
    setError("")
    setResponse("")

    const res = await updateMailbox(mailbox!.email, password)

    if(res === true) {
      setResponse("Mailbox has been updated.")
      setPassword("")
    } else {
      setError(res)
    }
  }

  function askDeleteUser() {
    setResponse("")
    setError("")
    setPending({
      message: "Are you sure you want to delete this user?",
      run: deleteUser
    })
  }
  async function deleteUser() {

    const res = await deleteMailbox(mailbox!.email)

    if(res === true) {
      onSave()
      onClose()
    } else {
      setError(res)
    }
    setPending(null)

  }

  if(pending) {
    return (
      <WarningPopup onClose={() => setPending(null)} next={pending.run} message={pending.message} />
    )
  }

  return (
    <Modal onDismiss={onClose}>
      <h3>{mailbox.email}</h3>
      <Field label="Username">
        <input
        value={mailbox.username}
        style={{ width: "100%" }}
        disabled
        />
      </Field>
      <Field label="Domain">
        <input
        value={mailbox.domain}
        style={{ width: "100%" }}
        disabled
        />
      </Field>
      <Field label="New Password">
        <input
        value={password}
        type="password"
        onChange={(e) => setPassword(e.target.value)}
        style={{ width: "100%" }}
        />
      </Field>
      <div className="page-actions" style={{ marginTop: 16 }}>
        <Button
          variant="danger"
          onClick={askDeleteUser}
        >Delete User</Button>
      </div>
      {response && <p>{response}</p>}
      {error && <p className="error-text">{error}</p>}
      <div className="page-actions" style={{ marginTop: 16 }}>
        <Button
          variant="primary"
          onClick={updateUser}
        >Save User</Button>
        <Button
          variant="default"
          onClick={onClose}
        >Close</Button>
      </div>
    </Modal>
  )
}