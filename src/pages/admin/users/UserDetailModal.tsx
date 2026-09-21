import {Button, Field, Modal, Select} from "@jannes64/ui";
import {Role, type User} from "../../../models/user.model.ts";
import {useState} from "react";

export default function UserDefaultModal({onClose, user}: {onClose: () => void, user: User}) {

  const [username, setUsername] = useState(user.username)
  const [role, setRole] = useState(user.role)
  const [error, setError] = useState("")

  async function updateUser() {
    setError("")
  }

  async function sendPasswordReset() {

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
        variant="primary"
        onClick={sendPasswordReset}
      >Send password reset</Button>
      {error && <p className="error-text">{error}</p>}
      <div className="page-actions">
        <div className="page-actions">
          <Button
          variant="primary"
          onClick={onClose}
          >Close</Button>
          <Button
          variant="primary"
          onClick={updateUser}
          >Save User</Button>
        </div>
      </div>
    </Modal>
  )
}