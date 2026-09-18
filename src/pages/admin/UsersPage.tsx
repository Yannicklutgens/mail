import {Button, Field, Modal, PageHeader, Select} from "@jannes64/ui";
import {useState} from "react";
import {api} from "../../api/client.ts";
import {Role} from "../../models/user.model.ts";

export default function DashboardPage() {

  const [showUserModal, setShowUserModal] = useState(false);

  return (
  <div>
    <PageHeader
      title="Users"
      actions={
        <Button variant="primary" onClick={() => setShowUserModal(true)}>
          Create User
        </Button>
      }
    />
    {showUserModal && (
      <CreateUserModal onClose={() => setShowUserModal(false)}/>
    )}
  </div>
  )
}

function CreateUserModal({onClose}: {onClose: () => void}) {

  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");

  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function sendRegistration() {
    setError("")
    const res = await api.post("/admin/users", {
      email,
      role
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