import {Button, Modal} from "@jannes64/ui";
import {useState} from "react";
import WarningPopup from "../../../components/WarningPopup.tsx";
import type {Mailbox} from "../../../models/mailbox.model.ts";

export default function MailboxDetailModal({onClose, mailbox}: {onClose: () => void, mailbox: Mailbox | null}) {

  if(mailbox === null) {
    onClose();
    return;
  }

  const [error, setError] = useState("")
  const [response, setResponse] = useState("")

  const [pending, setPending] = useState<{
    message: string;
    run: () => void;
  } | null>(null);


  async function updateUser() {
    setError("")
    setResponse("")
    // const res = await api.patch("/admin/users/" + user!.id, {username, role})
    // if(res.status === 200) {
    //   setResponse("User has been updated.")
    //   onSave()
    // } else {
    //   const json = await res.json();
    //   setError(json.message)
    // }
  }

  function askPasswordReset() {
    setResponse("")
    setPending({
      message: "Are you sure you want to send a password reset?",
      run: sendPasswordReset
    })
    setError("")
  }

  async function sendPasswordReset() {
    setPending(null)
    setResponse("Password reset has not been implemented")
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

    // const res = await api.delete("/admin/users/" + user!.id)
    //
    // if(res.status === 200) {
    //   onSave()
    //   onClose()
    // } else {
    //   const json = await res.json()
    //   setError(json.message)
    // }
    setPending(null)

  }

  if(pending) {
    return (
      <WarningPopup onClose={() => setPending(null)} next={pending.run} message={pending.message} />
    )
  }

  return (
    <Modal onDismiss={onClose}>
      {/*<Field label="Username">*/}
      {/*  <input*/}
      {/*  value={username}*/}
      {/*  onChange={(e) => setUsername(e.target.value)}*/}
      {/*  style={{ width: "100%" }}*/}
      {/*  />*/}
      {/*</Field>*/}
      {/*<Field label="Role">*/}
      {/*  <Select*/}
      {/*  value={role}*/}
      {/*  onChange={(e) => setRole(e.target.value as Role)}*/}
      {/*  style={{ width: "100%" }}*/}
      {/*  >*/}
      {/*    <option value={Role.USER}>User</option>*/}
      {/*    <option value={Role.ADMIN}>Admin</option>*/}
      {/*  </Select>*/}
      {/*</Field>*/}
      <div className="page-actions" style={{ marginTop: 16 }}>
        <Button
          variant="danger"
          onClick={askPasswordReset}
        >Send password reset</Button>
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
          onClick={() => updateUser}
        >Save User</Button>
        <Button
          variant="default"
          onClick={onClose}
        >Close</Button>
      </div>
    </Modal>
  )
}