import {api} from "../api/client.ts";
import type {AutoconfigResult, FolderStatus, MailServerConfig, UserMailbox} from "../models/mailbox.model.ts";
import {STARRED} from "../models/mailbox.model.ts";
import type {AttachmentRef, Message, MessageAction, MessageDetail} from "../models/message.model.ts";

export async function getMailboxes() {
  const res = await api.get("/mailboxes")
  if(res.status === 200) {
    const json: UserMailbox[] = await res.json()
    return json
  } else {
    return null
  }
}

export async function getFolderStatus(mailboxid: string) {
  const res = await api.get("/mailboxes/" + mailboxid + "/status")
  if(res.status === 200) {
    const json: FolderStatus[] = await res.json()
    return json
  } else {
    return null
  }
}

// filter dropdown + search bar of the folder list, checked on the server over the whole folder
export interface MessageView {
  q?: string
  filter?: "unread" | "starred"
}

export async function getMessages(mailbox: string, folder: string = "", offset: number = 0, limit: number = 50, view?: MessageView) {
  const params = new URLSearchParams({offset: String(offset), limit: String(limit)})
  if(view?.q) params.set("q", view.q)
  if(view?.filter) params.set("filter", view.filter)

  let res: Response | null = null
  if(mailbox === "all") {
    res = await api.get(`/mailboxes/all?${params}`)
  } else if(folder === STARRED) {
    res = await api.get(`/mailboxes/${mailbox}/starred?${params}`)
  } else {
    res = await api.get(`/mailboxes/${mailbox}/${encodeURIComponent(folder)}/messages?${params}`)
  }
  if(res.status === 200) {
    const json: Message[] = await res.json()
    return json
  } else {
    return null
  }
}

// peek: don't mark it read (background download for offline reading)
export async function getMessage(mailbox: string, folder: string, message: number, peek = false) {
  const res = await api.get(`/mailboxes/${mailbox}/${encodeURIComponent(folder)}/messages/${message}${peek ? "?peek=1" : ""}`)
  if(res.status === 200) {
    const json: MessageDetail = await res.json()
    return json
  } else {
    return null;
  }
}

export async function getAttachmentBlob(mailbox: string, folder: string, message: number, index: number) {
  const res = await api.download(`/mailboxes/${mailbox}/${encodeURIComponent(folder)}/messages/${message}/attachments/${index}`)
  return res.status === 200 ? await res.blob() : null
}

// the upload id, to reference the file as {upload: id} in a draft or send
export async function uploadAttachment(file: File) {
  const params = new URLSearchParams({filename: file.name})
  if(file.type) params.set("type", file.type)
  const res = await api.upload(`/mailboxes/attachments?${params}`, file)
  if(res.status === 200) {
    const json: {id: string} = await res.json()
    return json.id
  } else {
    return null
  }
}

export async function bulkUpdateMessages(folder: string, messages: {mailbox: string, ids: number[]}[], action: MessageAction) {
  const res = await api.post(`/mailboxes/messages/batch`, {
    ...action,
    folder,
    messages
  })
  return res.status === 200
}

export async function deleteMessage(mailbox: string, folder: string, message: number) {
  const res = await api.delete(`/mailboxes/${mailbox}/${encodeURIComponent(folder)}/messages/${message}`)
  return res.status === 200
}

export async function updateMessage(mailbox: string, folder: string, message: number, action: MessageAction) {
  const res = await api.put(`/mailboxes/${mailbox}/${encodeURIComponent(folder)}/messages/${message}`, action)
  return res.status === 200
}

export async function addMailbox(email: string, password: string, server?: MailServerConfig) {
  const res = await api.post("/mailboxes/login", {
    email, password, server
  })
  return res.status === 200
}

export async function createFolder(mailbox: string, name: string, parent?: string) {
  const res = await api.post(`/mailboxes/${mailbox}/folders`, {name, parent})
  return folderResult(res)
}

export async function deleteFolder(mailbox: string, path: string) {
  const res = await api.delete(`/mailboxes/${mailbox}/folders/${encodeURIComponent(path)}`)
  return folderResult(res)
}

// ok, or the backend's reason ("Folder already exists", "Delete the subfolders first", ...)
async function folderResult(res: Response): Promise<{ok: boolean, message?: string}> {
  if (res.status === 200) return {ok: true}
  const json: {message?: string} = await res.json().catch(() => ({}))
  return {ok: false, message: json.message}
}

export async function getAutoconfig(email: string) {
  const res = await api.get(`/mailboxes/autoconfig?email=${encodeURIComponent(email)}`)
  if(res.status === 200) {
    const json: AutoconfigResult = await res.json()
    return json
  } else {
    return null
  }
}

// display name and signature, an empty string clears them
export async function updateMailbox(id: string, settings: {username: string, signature: string}) {
  const res = await api.patch("/mailboxes/" + id, settings)
  return res.status === 200
}

export async function removeMailbox(email: string) {
  const res = await api.post("/mailboxes/logout", {
    email
  })
  return res.status === 200
}


export interface OutgoingMessage {
  to: string[]
  cc?: string[]
  bcc?: string[]
  subject?: string
  text?: string
  // threading headers of a reply
  inReplyTo?: string
  references?: string[]
  attachments?: AttachmentRef[]
}

export async function sendMessage(mailbox: string, message: OutgoingMessage, draftUid?: number) {
  const res = await api.post(`/mailboxes/${mailbox}/send`, {...message, draftUid})
  return res.status === 200
}

export async function saveDraft(mailbox: string, draft: Partial<OutgoingMessage>, draftUid?: number) {
  const res = await api.post(`/mailboxes/${mailbox}/drafts`, {...draft, draftUid})
  if(res.status === 200) {
    const json: {uid: number} = await res.json()
    return json.uid
  } else {
    return null
  }
}

export async function deleteDraft(mailbox: string, draftUid: number) {
  const res = await api.delete(`/mailboxes/${mailbox}/drafts/${draftUid}`)
  return res.status === 200
}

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

// short date for message lists, like Gmail: time today, "Yesterday", "23 Nov" this year, "23 Nov 2025" before.
// toTime has the full date for a tooltip
export function toListTime(date: string | Date | undefined) {
  if (!date) return ""
  const d = new Date(date)
  if (Number.isNaN(d.getTime())) return ""

  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)
  const startOfYesterday = new Date(startOfToday)
  startOfYesterday.setDate(startOfYesterday.getDate() - 1)

  if (d >= startOfToday) return d.toLocaleTimeString(undefined, {hour: "2-digit", minute: "2-digit"})
  if (d >= startOfYesterday) return "Yesterday"
  if (d.getFullYear() === startOfToday.getFullYear()) return d.toLocaleDateString(undefined, {day: "numeric", month: "short"})
  return d.toLocaleDateString(undefined, {day: "numeric", month: "short", year: "numeric"})
}