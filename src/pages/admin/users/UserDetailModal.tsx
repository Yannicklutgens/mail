import {Button, Field, Modal, Select} from "@jannes64/ui";
import {Role, type User} from "../../../models/user.model.ts";
import {useState} from "react";
import {api} from "../../../api/client.ts";

export default function UserDetailModal({onSave, onClose, user}: {onSave: () => void, onClose: () => void, user: User | null}) {

  if(user === null) {
    onClose();
    return;
  }

  const [username, setUsername] = useState(user.username)
  const [role, setRole] = useState(user.role)
  const [error, setError] = useState("")
  const [response, setResponse] = useState("")

  async function updateUser(id: string) {
    setError("")
    setResponse("")
    const res = await api.patch("/admin/users/" + id, {username, role})
    if(res.status === 200) {
      setResponse("User has been updated.")
      onSave()
    } else {
      const json = await res.json();
      setError(json.message)
    }
  }

  async function sendPasswordReset() {
    setResponse("Password reset has been sent")
  }

  return (
    <Modal onDismiss={onClose}>
      <Field label="Username">
        <input
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        style={{ width: "100%" }}
        />
      </Field>
      <Field label="Role">
        <Select
        value={role}
        onChange={(e) => setRole(e.target.value as Role)}
        style={{ width: "100%" }}
        >
          <option value={Role.USER}>User</option>
          <option value={Role.ADMIN}>Admin</option>
        </Select>
      </Field>
      <Button
        variant="danger"
        onClick={sendPasswordReset}
      >Send password reset</Button>
      {response && <p>{response}</p>}
      {error && <p className="error-text">{error}</p>}
      <div className="page-actions" style={{ marginTop: 16 }}>
        <Button
          variant="primary"
          onClick={() => updateUser(user.id)}
        >Save User</Button>
        <Button
          variant="default"
          onClick={onClose}
        >Close</Button>
      </div>
    </Modal>
  )
}