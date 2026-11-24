// Glue between Messages.store and the offline cache (Android app only).
import type {Message} from "../models/message.model.ts";
import type {MessageView} from "../services/mailboxUserService.ts";
import {getMessage} from "../services/mailboxUserService.ts";
import {isOnline} from "../stores/Network.store.ts";
import {hasCachedMessage, loadCachedList, offlineEnabled, saveList, saveMessage} from "./db.ts";

// Offline, a filtered/searched view is worked out from the saved plain folder list
export async function cachedListFor(baseKey: string, view: MessageView | undefined) {
  const list = await loadCachedList(baseKey)
  if (!list || !view) return list
  const q = view.q?.toLowerCase()
  return list.filter(m =>
    (view.filter !== "unread" || !m.seen) &&
    (view.filter !== "starred" || m.flagged) &&
    (!q || [m.subject, m.preview, m.from?.name, m.from?.address].some(v => v?.toLowerCase().includes(q)))
  )
}

export function rememberList(baseKey: string, messages: Message[]) {
  if (offlineEnabled) saveList(baseKey, messages)
}

// The newest inbox mail is downloaded in the background, so it can be read offline even when it was
// never opened. ?peek=1 keeps it unread on the server. Two at a time, skipping what's already saved.
export const PREFETCH_COUNT = 50
const PREFETCH_CONCURRENCY = 2

export interface PrefetchTarget { key: string; mailbox: string; folder: string; uid: number }

const queue: PrefetchTarget[] = []
const queued = new Set<string>()
let workers = 0

export function prefetchMessages(targets: PrefetchTarget[]) {
  if (!offlineEnabled) return
  for (const t of targets) {
    if (queued.has(t.key)) continue
    queued.add(t.key)
    queue.push(t)
  }
  while (workers < PREFETCH_CONCURRENCY && queue.length > 0) {
    workers++
    work().finally(() => workers--)
  }
}

async function work() {
  while (queue.length > 0) {
    // lost the connection: drop the rest, the next online inbox load queues them again
    if (!isOnline()) {
      queue.splice(0).forEach(t => queued.delete(t.key))
      return
    }
    const t = queue.shift()!
    try {
      if (await hasCachedMessage(t.key)) continue
      const message = await getMessage(t.mailbox, t.folder, t.uid, true)
      if (message) await saveMessage(t.key, message)
    } catch (error) {
      console.log("prefetch:", error)
    } finally {
      queued.delete(t.key)
    }
  }
}
