import {useEffect, useSyncExternalStore} from "react";
import {getMessage, getMessages} from "../services/mailboxUserService.ts";
import type {Message, MessageDetail} from "../models/message.model.ts";
import type {FolderEntry, FolderKey, MessageEntry, MessageKey, MessagesState} from "../models/state.model.ts";

const INITIAL: MessagesState = {messages: {}, messageDetails: {}}
let state: MessagesState = INITIAL

const listeners = new Set<() => void>();

const folderJobs = new Map<FolderKey, Promise<void>>();
const detailJobs = new Map<MessageKey, Promise<void>>();

function emit() {
  listeners.forEach(l => l())
}

export function messagesKey(mailbox: string, folder = ""): FolderKey {
  return `${mailbox}/${folder}`
}

export function messageKey(mailbox: string, folder: string, uid: number): MessageKey {
  return `${mailbox}/${folder}/${uid}`
}

// Folder Messages
function setFolderEntry(key: FolderKey, entry: FolderEntry) {
  state = {...state, messages: {...state.messages, [key]: entry}}
  emit()
}

const PAGE_SIZE = 50

export function loadMessages(mailbox: string, folder = "") {
  const key = messagesKey(mailbox, folder)
  const running = folderJobs.get(key)
  if (running) return running

  if (!state.messages[key]) setFolderEntry(key, {messages: [], status: "loading", hasMore: true, loadingMore: false})

  const job = getMessages(mailbox, folder, 0, PAGE_SIZE).then(messages => {
    if (messages) setFolderEntry(key, {messages, status: "loaded", hasMore: messages.length === PAGE_SIZE, loadingMore: false})
    else setFolderEntry(key, {...state.messages[key], status: "error", loadingMore: false})
  }).finally(() => folderJobs.delete(key))

  folderJobs.set(key, job)
  return job
}

export function loadMoreMessages(mailbox: string, folder = "") {
  const key = messagesKey(mailbox, folder)
  const running = folderJobs.get(key)
  if (running) return running

  const entry = state.messages[key]
  if (!entry || entry.status !== "loaded" || !entry.hasMore) return Promise.resolve()

  setFolderEntry(key, {...entry, loadingMore: true})

  const job = getMessages(mailbox, folder, entry.messages.length, PAGE_SIZE).then(messages => {
    const current = state.messages[key]
    if (!messages) return setFolderEntry(key, {...current, loadingMore: false})

    // new mail shifts the offsets, so skip messages we already have
    const fresh = messages.filter(m => !current.messages.some(c => c.mailboxID === m.mailboxID && c.uid === m.uid))
    setFolderEntry(key, {messages: [...current.messages, ...fresh], status: "loaded", hasMore: messages.length === PAGE_SIZE, loadingMore: false})
  }).finally(() => folderJobs.delete(key))

  folderJobs.set(key, job)
  return job
}

export function updateCachedMessages(key: FolderKey, fn: (m: Message[]) => Message[]) {
  const entry = state.messages[key]
  if (entry) setFolderEntry(key, {...entry, messages: fn(entry.messages)})
}

// Message Details
function setDetailEntry(key: MessageKey, entry: MessageEntry) {
  state = {...state, messageDetails: {...state.messageDetails, [key]: entry}}
  emit()
}

export function loadMessageDetail(mailbox: string, folder: string, uid: number, force = false) {
  const key = messageKey(mailbox, folder, uid)
  const running = detailJobs.get(key)
  if (running) return running
  if (!force && state.messageDetails[key]?.status === "loaded") return Promise.resolve()

  if (!state.messageDetails[key]) setDetailEntry(key, {message: null, status: "loading"})

  const job = getMessage(mailbox, folder, uid).then(message => {
    if (message) setDetailEntry(key, {message, status: "loaded"})
    else setDetailEntry(key, {message: state.messageDetails[key]?.message ?? null, status: "error"})
  }).finally(() => detailJobs.delete(key))

  detailJobs.set(key, job)
  return job
}

export function updateCachedMessageDetail(key: MessageKey, fn: (m: MessageDetail) => MessageDetail) {
  const entry = state.messageDetails[key]
  if (entry?.message) setDetailEntry(key, {...entry, message: fn(entry.message)})
}

export function removeCachedMessageDetail(key: MessageKey) {
  if (!(key in state.messageDetails)) return
  const {[key]: _removed, ...rest} = state.messageDetails
  state = {...state, messageDetails: rest}
  emit()
}


export function resetMessages() {
  state = INITIAL
  folderJobs.clear()
  detailJobs.clear()
  emit()
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const EMPTY_FOLDER: FolderEntry = {messages: [], status: "loading", hasMore: true, loadingMore: false}
export function useFolderMessages(mailbox?: string, folder?: string) {
  const key = mailbox && folder ? messagesKey(mailbox, folder) : null
  const entry = useSyncExternalStore(subscribe, () => (key && state.messages[key]) || EMPTY_FOLDER)
  useEffect(() => {
    if (mailbox && folder) loadMessages(mailbox, folder)
  }, [mailbox, folder])
  return entry
}

const EMPTY_DETAIL: MessageEntry = {message: null, status: "loading"}
export function useMessageDetail(mailbox?: string, folder?: string, uid?: number) {
  const key = mailbox && folder && uid !== undefined && Number.isInteger(uid)
    ? messageKey(mailbox, folder, uid)
    : null
  const entry = useSyncExternalStore(subscribe, () => (key && state.messageDetails[key]) || EMPTY_DETAIL)
  useEffect(() => {
    if (mailbox && folder && uid !== undefined && Number.isInteger(uid)) loadMessageDetail(mailbox, folder, uid)
  }, [mailbox, folder, uid])
  return entry
}
