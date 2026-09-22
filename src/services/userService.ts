import {api} from "../api/client.ts";
import type {User} from "../models/user.model.ts";

export async function getUsers() {
  const res = await api.get("/admin/users")
  if(res.status === 200) {
    const json:{users: User[]} = await res.json()
    return json.users;
  } else {
    return null
  }
}

export async function getUserFromID(id: string) {
  const res = await api.get("/admin/users/" + id)
  if(res.status === 200) {
    const user:User = await res.json()
    return user;
  } else {
    return null
  }
}