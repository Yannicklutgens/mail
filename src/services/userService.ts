import {api} from "../api/client.ts";
import type {User} from "../models/user.model.ts";
import {isValidEmail} from "../utils/validation.ts";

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

export async function createUser(email: string, role: string) {
  email = email.toLowerCase()
  if(!isValidEmail(email)) return "Invalid email"

  const res = await api.post("/admin/users", {email, role})
  if(res.status === 200) {
    return true;
  } else {
    const json= await res.json()
    return json.message;
  }
}
