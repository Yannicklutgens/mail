import {useEffect, useSyncExternalStore} from "react";
import {getMessage, getMessages, type MessageView} from "../services/mailboxUserService.ts";
import type {Message, MessageDetail} from "../models/message.model.ts";
import type {FolderEntry, FolderKey, MessageEntry, MessageKey, MessagesState} from "../models/state.model.ts";
import {isOnline, onReconnect} from "./Network.store.ts";
import {loadCachedMessage, offlineEnabled, removeCachedMessage, saveMessage} from "../offline/db.ts";
import {cachedListFor, PREFETCH_COUNT, prefetchMessages, rememberList} from "../offline/sync.ts";

const INITIAL: MessagesState = {messages: {}, messageDetails: {}}
let state: MessagesState = INITIAL

const listeners = new Set<() => void>();

const folderJobs = new Map<FolderKey, Promise<void>>();
const detailJobs = new Map<MessageKey, Promise<void>>();

function emit() {
  listeners.forEach(l => l())
}

// A filtered/searched list is cached apart from the plain folder, under the folder key + "?..."
export function messagesKey(mailbox: string, folder = "", view?: MessageView): FolderKey {
  const base: FolderKey = `${mailbox}/${folder}`
  if (!view?.filter && !view?.q) return base
  return `${base}?${new URLSearchParams({filter: view.filter ?? "", q: view.q ?? ""})}`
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

export function loadMessages(mailbox: string, folder = "", view?: MessageView) {
  const key = messagesKey(mailbox, folder, view)
  const running = folderJobs.get(key)
  if (running) return running

  if (!state.messages[key]) setFolderEntry(key, {messages: [], status: "loading", hasMore: true, loadingMore: false})
  loadArgs.set(key, [mailbox, folder, view])

  const job = getMessages(mailbox, folder, 0, PAGE_SIZE, view).then(async messages => {
    if (messages) {
      setFolderEntry(key, {messages, status: "loaded", hasMore: messages.length === PAGE_SIZE, loadingMore: false})
      if (!view) {
        rememberList(key, messages)
        if (folder.toUpperCase() === "INBOX") prefetchRecent(folder, messages)
      }
    } else if (offlineEnabled && !isOnline()) {
      // Android app without a connection: show the saved copy
      const cached = await cachedListFor(messagesKey(mailbox, folder), view)
      if (cached) setFolderEntry(key, {messages: cached, status: "loaded", hasMore: false, loadingMore: false, offline: true})
      else setFolderEntry(key, {...state.messages[key], status: "error", loadingMore: false, offline: true})
    }
    else setFolderEntry(key, {...state.messages[key], status: "error", loadingMore: false})
  }).finally(() => folderJobs.delete(key))

  folderJobs.set(key, job)
  return job
}

export function loadMoreMessages(mailbox: string, folder = "", view?: MessageView) {
  const key = messagesKey(mailbox, folder, view)
  const running = folderJobs.get(key)
  if (running) return running

  const entry = state.messages[key]
  if (!entry || entry.status !== "loaded" || !entry.hasMore) return Promise.resolve()

  setFolderEntry(key, {...entry, loadingMore: true})

  const job = getMessages(mailbox, folder, entry.messages.length, PAGE_SIZE, view).then(messages => {
    const current = state.messages[key]
    // offline there's nothing more to load
    if (!messages) return setFolderEntry(key, {...current, loadingMore: false, hasMore: current.hasMore && isOnline()})

    // new mail shifts the offsets, so skip messages we already have
    const fresh = messages.filter(m => !current.messages.some(c => c.mailboxID === m.mailboxID && c.uid === m.uid))
    setFolderEntry(key, {messages: [...current.messages, ...fresh], status: "loaded", hasMore: messages.length === PAGE_SIZE, loadingMore: false})
    if (!view) rememberList(key, state.messages[key].messages)
  }).finally(() => folderJobs.delete(key))

  folderJobs.set(key, job)
  return job
}

// also updates the filtered/searched lists of the same folder (keys "<key>?..."),
// so read/star/trash changes show up in whichever list is open
export function updateCachedMessages(key: FolderKey, fn: (m: Message[]) => Message[]) {
  const keys = (Object.keys(state.messages) as FolderKey[]).filter(k => k === key || k.startsWith(key + "?"))
  if (keys.length === 0) return
  const messages = {...state.messages}
  for (const k of keys) messages[k] = {...messages[k], messages: fn(messages[k].messages)}
  state = {...state, messages}
  emit()
  if (messages[key]) rememberList(key, messages[key].messages)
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

  const job = getMessage(mailbox, folder, uid).then(async message => {
    if (message) {
      setDetailEntry(key, {message, status: "loaded"})
      if (offlineEnabled) saveMessage(key, message)
    } else if (offlineEnabled && !isOnline()) {
      // Android app without a connection: the saved copy, or "not available offline"
      const cached = state.messageDetails[key]?.message ?? await loadCachedMessage(key) ?? null
      setDetailEntry(key, {message: cached, status: cached ? "loaded" : "error", offline: true})
    }
    else setDetailEntry(key, {message: state.messageDetails[key]?.message ?? null, status: "error"})
  }).finally(() => detailJobs.delete(key))

  detailJobs.set(key, job)
  return job
}

export function updateCachedMessageDetail(key: MessageKey, fn: (m: MessageDetail) => MessageDetail) {
  const entry = state.messageDetails[key]
  if (entry?.message) {
    const message = fn(entry.message)
    setDetailEntry(key, {...entry, message})
    if (offlineEnabled) saveMessage(key, message)
  }
}

export function removeCachedMessageDetail(key: MessageKey) {
  if (offlineEnabled) removeCachedMessage(key)
  if (!(key in state.messageDetails)) return
  const {[key]: _removed, ...rest} = state.messageDetails
  state = {...state, messageDetails: rest}
  emit()
}


export function resetMessages() {
  state = INITIAL
  folderJobs.clear()
  detailJobs.clear()
  loadArgs.clear()
  emit()
}

// --- Android app offline support -------------------------------------------------------------

// how each list was loaded, to reload the ones that came from the offline cache
const loadArgs = new Map<FolderKey, [string, string, MessageView | undefined]>()

// the newest inbox messages are saved in the background, see offline/sync.ts
function prefetchRecent(folder: string, messages: Message[]) {
  prefetchMessages(messages.slice(0, PREFETCH_COUNT).map(m => {
    const f = m.folder ?? folder
    return {key: messageKey(m.mailboxID, f, m.uid), mailbox: m.mailboxID, folder: f, uid: m.uid}
  }))
}

// back online: replace what came from the offline cache with fresh data
onReconnect(() => {
  for (const [key, entry] of Object.entries(state.messages) as [FolderKey, FolderEntry][]) {
    const args = loadArgs.get(key)
    if (entry.offline && args) loadMessages(...args)
  }
  for (const [key, entry] of Object.entries(state.messageDetails) as [MessageKey, MessageEntry][]) {
    if (!entry.offline) continue
    // "<mailbox>/<folder>/<uid>", the folder itself may contain slashes
    const parts = key.split("/")
    loadMessageDetail(parts[0], parts.slice(1, -1).join("/"), Number(parts[parts.length - 1]), true)
  }
})

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const EMPTY_FOLDER: FolderEntry = {messages: [], status: "loading", hasMore: true, loadingMore: false}
export function useFolderMessages(mailbox?: string, folder?: string, view?: MessageView) {
  const key = mailbox && folder ? messagesKey(mailbox, folder, view) : null
  const entry = useSyncExternalStore(subscribe, () => (key && state.messages[key]) || EMPTY_FOLDER)
  useEffect(() => {
    if (mailbox && folder) loadMessages(mailbox, folder, view)
    // key covers the view's contents, the object itself is new on every render
  }, [key])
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
