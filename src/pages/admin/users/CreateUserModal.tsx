import {useState} from "react";
import {Button, Field, Modal, Select} from "@jannes64/ui";
import {Role} from "../../../models/user.model.ts";
import {createUser} from "../../../services/userService.ts";

export default function CreateUserModal({onClose}: {onClose: () => void}) {

  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");

  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function sendRegistration() {
    setError("")
    const res = await createUser(email, role)
    if(res === true) {
      setSent(true)

    } else {
      setError(res)
    }
  }

  return (
  <Modal onDismiss={onClose}>
    <h3>Create user</h3>
    {sent ? (
    <div>
      <p>Registration request has been sent</p>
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
        value={email}
        onChange={(e) => setEmail(e.target.value)}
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
      {error && <p className="error-text">{error}</p>}
      <div className="page-actions">
        <Button variant="primary" onClick={sendRegistration}>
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