import {api} from "../api/client.ts";
import type {UserMailbox} from "../models/mailbox.model.ts";

export async function getMailboxes() {
  const res = await api.get("/mailboxes")
  if(res.status === 200) {
    const json: UserMailbox[] = await res.json()
    return json
  } else {
    return null
  }
}

export async function addMailbox(email: string, password: string) {
  const res = await api.post("/mailboxes/login", {
    email, password
  })
  return res.status === 200
}