import {Button, PageHeader, TableWrap} from "@jannes64/ui";
import {useEffect, useState} from "react";
import {type User} from "../../../models/user.model.ts";
import {getUserFromID, getUsers} from "../../../services/userService.ts";
import CreateUserModal from "./CreateUserModal.tsx";
import UserDetailModal from "./UserDetailModal.tsx";
import {useAuth} from "../../../services/authService.ts";

export default function UsersPage() {

  const [showCreateUserModal, setShowCreateUserModal] = useState(false);
  const [showUserDetailModal, setShowUserDetailModal] = useState(false);

  const [users, setUsers] = useState<User[] | null>(null)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)

  const {user} = useAuth();

  async function loadUsers() {
    const users = await getUsers();
    if(users === null) {
      // handle error
    } else {
      setUsers(users)
    }
  }

  async function openUserDetails(userid: string) {
    setSelectedUser(await getUserFromID(userid));
    setShowUserDetailModal(true)
  }

  useEffect(() => {
    loadUsers()
  }, [])

  return (
  <div>
    <PageHeader
      title="Users"
      actions={
        <Button variant="primary" onClick={() => setShowCreateUserModal(true)}>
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
            <tr key={u.id}>
              <td>
                {user!.id == u.id ? (
                  <p>{u.username} (You)</p>
                ):(
                  <Button onClick={() => openUserDetails(u.id)} variant="link">{u.username}</Button>
                )}
              </td>
              <td>{u.role}</td>
              <td>{new Date(u.created_at).toLocaleDateString()}</td>
            </tr>
          ))}
          </tbody>
        </table>
      )}
    </TableWrap>
    {showCreateUserModal && (
      <CreateUserModal onClose={() => setShowCreateUserModal(false)}/>
    )}

    {showUserDetailModal && (
      <UserDetailModal onSave={() => loadUsers()} user={selectedUser} onClose={() => setShowUserDetailModal(false)}/>
    )}
  </div>
  )
}