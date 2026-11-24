// Offline copy of mail for the Android app: mailboxes + folders, folder lists and opened messages,
// in IndexedDB. Everything is keyed per user and wiped on logout. In the browser it does nothing.
import {isNative} from "../platform.ts";
import type {UserMailbox} from "../models/mailbox.model.ts";
import type {Message, MessageDetail} from "../models/message.model.ts";

const DB_NAME = "mail-offline"
const DB_VERSION = 1
// kv: mailboxes and folder lists; messages: full messages, with savedAt for pruning
const KV = "kv"
const MESSAGES = "messages"

export const MAX_LIST_LENGTH = 200
const MAX_MESSAGES = 1000

export const offlineEnabled = isNative

let userId: string | null = null
let dbPromise: Promise<IDBDatabase> | null = null

// the logged-in user, all keys are prefixed with it
export function setOfflineUser(id: string | null) {
  userId = id
}

function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV)
        if (!db.objectStoreNames.contains(MESSAGES)) {
          db.createObjectStore(MESSAGES).createIndex("savedAt", "savedAt")
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => {
        dbPromise = null
        reject(req.error)
      }
    })
  }
  return dbPromise
}

function promisify<T>(req: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function store(name: string, mode: IDBTransactionMode) {
  return (await openDb()).transaction(name, mode).objectStore(name)
}

function key(k: string) {
  return `${userId}|${k}`
}

// cache failures (quota, private mode) must never break the app
async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  if (!offlineEnabled || !userId) return fallback
  try {
    return await fn()
  } catch (error) {
    console.log("offline cache:", error)
    return fallback
  }
}

// Mailboxes with their folders and counts

export function saveMailboxes(mailboxes: UserMailbox[]) {
  return safe(async () => { await promisify((await store(KV, "readwrite")).put(mailboxes, key("mailboxes"))) }, undefined)
}

export function loadCachedMailboxes() {
  return safe(async () => (await promisify((await store(KV, "readonly")).get(key("mailboxes")))) as UserMailbox[] | undefined, undefined)
}

// Folder lists, by the Messages.store folder key (plain folder views only)

export function saveList(folderKey: string, messages: Message[]) {
  return safe(async () => {
    await promisify((await store(KV, "readwrite")).put(messages.slice(0, MAX_LIST_LENGTH), key("list:" + folderKey)))
  }, undefined)
}

export function loadCachedList(folderKey: string) {
  return safe(async () => (await promisify((await store(KV, "readonly")).get(key("list:" + folderKey)))) as Message[] | undefined, undefined)
}

// Full messages, by the Messages.store message key

interface StoredMessage {
  message: MessageDetail
  savedAt: number
}

export function saveMessage(messageKey: string, message: MessageDetail) {
  return safe(async () => {
    // attachment contents can be megabytes, only name/type/size are shown
    const slim: MessageDetail = {
      ...message,
      attachments: message.attachments.map(a => ({filename: a.filename, contentType: a.contentType, size: a.size})),
    }
    const stored: StoredMessage = {message: slim, savedAt: Date.now()}
    await promisify((await store(MESSAGES, "readwrite")).put(stored, key(messageKey)))
    await prune()
  }, undefined)
}

export function loadCachedMessage(messageKey: string) {
  return safe(async () => {
    const stored = await promisify((await store(MESSAGES, "readonly")).get(key(messageKey))) as StoredMessage | undefined
    return stored?.message
  }, undefined)
}

export function hasCachedMessage(messageKey: string) {
  return safe(async () => (await promisify((await store(MESSAGES, "readonly")).count(key(messageKey)))) > 0, false)
}

export function removeCachedMessage(messageKey: string) {
  return safe(async () => { await promisify((await store(MESSAGES, "readwrite")).delete(key(messageKey))) }, undefined)
}

// keep the newest MAX_MESSAGES, oldest saved go first
async function prune() {
  const messages = await store(MESSAGES, "readwrite")
  const count = await promisify(messages.count())
  if (count <= MAX_MESSAGES) return
  let excess = count - MAX_MESSAGES
  await new Promise<void>((resolve, reject) => {
    const cursor = messages.index("savedAt").openCursor()
    cursor.onsuccess = () => {
      const c = cursor.result
      if (!c || excess <= 0) return resolve()
      c.delete()
      excess--
      c.continue()
    }
    cursor.onerror = () => reject(cursor.error)
  })
}

// logout: everything goes, from every user on this device
export async function clearOfflineData() {
  if (!offlineEnabled) return
  try {
    const db = await openDb()
    const tx = db.transaction([KV, MESSAGES], "readwrite")
    tx.objectStore(KV).clear()
    tx.objectStore(MESSAGES).clear()
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch (error) {
    console.log("offline cache:", error)
  }
}
