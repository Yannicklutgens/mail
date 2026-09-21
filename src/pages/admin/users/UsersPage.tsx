import {Button, PageHeader, TableWrap} from "@jannes64/ui";
import {useEffect, useState} from "react";
import {type User} from "../../../models/user.model.ts";
import {getUsers} from "../../../services/userService.ts";
import CreateUserModal from "./CreateUserModal.tsx";

export default function UsersPage() {

  const [showUserModal, setShowUserModal] = useState(false);

  const [users, setUsers] = useState<User[] | null>(null)

  async function loadUsers() {
    const users = await getUsers();
    if(users === null) {
      // handle error
    } else {
      setUsers(users)
    }
  }

  useEffect(() => {
    loadUsers()
  }, [])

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
    <TableWrap>
      { users === null ? (
        <p className="muted" style={{ padding: "20px" }}>Loading...</p>
      ) : users.length === 0 ? (
        <p className="muted" style={{ padding: "20px" }}>No users found</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Username</th>
              <th>Role</th>
              <th>Registered at</th>
            </tr>
          </thead>
          <tbody>
          {users.map((u) => (
            <tr>
              <td><Button variant="link">{u.username}</Button></td>
              <td>{u.role}</td>
              <td>{new Date(u.created_at).toLocaleDateString()}</td>
            </tr>
          ))}
          </tbody>
        </table>
      )}
    </TableWrap>
    {showUserModal && (
      <CreateUserModal onClose={() => setShowUserModal(false)}/>
    )}
  </div>
  )
}