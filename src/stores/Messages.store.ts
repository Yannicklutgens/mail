import {useEffect, useSyncExternalStore} from "react";
import {getMessages} from "../services/mailboxUserService.ts";
import type {Message} from "../models/message.model.ts";

type FolderKey = `${string}/${string}`
type Entry = { messages: Message[]; status: "loading" | "loaded" | "error" }



let state: Record<FolderKey, Entry> = {}

const listeners = new Set<() => void>();
const jobs = new Map<FolderKey, Promise<void>>();

function setEntry(key: FolderKey, entry: Entry) {
  state = {...state, [key]: entry}   // new object so the snapshot changes
  listeners.forEach(l => l())
}

export function loadMessages(mailbox: string, folder = "") {
  const key: FolderKey = `${mailbox}/${folder}`;
  if(jobs.has(key)) return jobs.get(key)

  if(!state[key]) setEntry(key, {messages: [], status: "loading"})

  const job = getMessages(mailbox, folder).then(messages => {
    if(messages) setEntry(key, {messages, status: "loaded"})
    else setEntry(key, {messages: state[key]?.messages ?? [], status: "error"})
  }).finally(() => jobs.delete(key))

  jobs.set(key, job)
  return job
}

export function updateCachedMessages(key: FolderKey, fn: (m: Message[]) => Message[]) {
  const entry = state[key]
  if (entry) setEntry(key, {...entry, messages: fn(entry.messages)})
}

export function messagesKey(mailbox: string, folder = ""): FolderKey {
  return `${mailbox}/${folder}`
}

export function resetMessages() {
  state = {}
  listeners.forEach(l => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const EMPTY: Entry = {messages: [], status: "loading"}
export function useFolderMessages(mailbox?: string, folder?: string) {
  const key = mailbox && folder ? messagesKey(mailbox, folder) : null
  const entry = useSyncExternalStore(subscribe, () => (key && state[key]) || EMPTY)
  useEffect(() => {
    if (mailbox && folder) loadMessages(mailbox, folder)
  }, [mailbox, folder])
  return entry
}