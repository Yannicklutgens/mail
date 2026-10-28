import {api} from "../api/client.ts";
import type {Folder, UserMailbox} from "../models/mailbox.model.ts";
import type {Message, MessageDetail} from "../models/message.model.ts";

export async function getMailboxes() {
  const res = await api.get("/mailboxes")
  if(res.status === 200) {
    const json: UserMailbox[] = await res.json()
    return json
  } else {
    return null
  }
}

export async function getFolders(mailboxid: string) {
  const res = await api.get("/mailboxes/" + mailboxid)
  if(res.status === 200) {
    const json: Folder[] = await res.json()
    return json
  } else {
    return null
  }
}

export async function getMessages(mailbox: string, folder: string = "") {
  let res: Response | null = null
  if(mailbox === "all") {
    res = await api.get("/mailboxes/all")
  } else {
    res = await api.get("/mailboxes/" + mailbox + "/" + folder + "/messages")
  }
  if(res.status === 200) {
    const json: Message[] = await res.json()
    return json
  } else {
    return null
  }
}

export async function getMessage(mailbox: string, folder: string, message: number) {
  const res = await api.get(`/mailboxes/${mailbox}/${folder}/messages/${message}`)
  if(res.status === 200) {
    const json: MessageDetail = await res.json()
    return json
  } else {
    return null;
  }
}

export async function deleteMessage(mailbox: string, folder: string, message: number) {
  const res = await api.delete(`/mailboxes/${mailbox}/${folder}/messages/${message}`)
  return res.status === 200
}

export async function bulkDeleteMessage(folder: string, messages: {mailbox: string, ids: number[]}[]) {
  const res = await api.post(`/mailboxes/messages/batch`, {
    action: "delete",
    folder,
    messages
  })
  return res.status === 200
}

export async function readMessage(mailbox: string, folder: string, message: number) {
  const res = await api.put(`/mailboxes/${mailbox}/${folder}/messages/${message}`, {
    action: "read"
  })
  return res.status === 200
}

export async function unreadMessage(mailbox: string, folder: string, message: number) {
  const res = await api.put(`/mailboxes/${mailbox}/${folder}/messages/${message}`, {
    action: "unread"
  })
  return res.status === 200
}

export async function addMailbox(email: string, password: string) {
  const res = await api.post("/mailboxes/login", {
    email, password
  })
  return res.status === 200
}

// today → "14:05", yesterday → "Yesterday 14:05", older → "12 Mar 2026 14:05"
export function toTime(date: string | Date | undefined) {
  if (!date) return ""
  const d = new Date(date)
  if (Number.isNaN(d.getTime())) return ""

  const time = d.toLocaleTimeString(undefined, {hour: "2-digit", minute: "2-digit"})

  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)
  const startOfYesterday = new Date(startOfToday)
  startOfYesterday.setDate(startOfYesterday.getDate() - 1)

  if (d >= startOfToday) return time
  if (d >= startOfYesterday) return `Yesterday ${time}`

  const day = d.toLocaleDateString(undefined, {day: "numeric", month: "short", year: "numeric"})
  return `${day} ${time}`
}