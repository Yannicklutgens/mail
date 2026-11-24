import type {UserMailboxState} from "../models/state.model.ts";
import type {UserMailbox} from "../models/mailbox.model.ts";
import {getFolderStatus, getMailboxes} from "../services/mailboxUserService.ts";
import {useSyncExternalStore} from "react";
import {isOnline, onReconnect} from "./Network.store.ts";
import {loadCachedMailboxes, offlineEnabled, saveMailboxes} from "../offline/db.ts";

let state: UserMailboxState = {
  mailboxes: [],
  status: "loading"
}

const listeners = new Set<() => void>();


function setState(next: UserMailboxState) {
  state = next;
  listeners.forEach((l) => l());
}

let bootstrapPromise: Promise<boolean> | null = null;

export function loadMailboxes(): Promise<boolean> {
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      const mailboxes = await getMailboxes()
      if(mailboxes) {
        setState({
          mailboxes,
          status: "loaded"
        })
        // counts fill in afterwards, so a slow mailbox doesn't hold up the sidebar
        mailboxes.forEach(m => loadFolderStatus(m.id))
        if(offlineEnabled) saveMailboxes(mailboxes)
        return true;
      }
      // Android app without a connection: the saved mailboxes and folders, with their last counts
      const cached = offlineEnabled && !isOnline() ? await loadCachedMailboxes() : undefined
      if(cached) {
        setState({mailboxes: cached, status: "loaded"})
        return true;
      } else {
        setState({
          mailboxes: state.mailboxes,
          status: "error"
        })
        return false
      }
    })().finally(() => {
      bootstrapPromise = null;
    });
  }
  return bootstrapPromise;
}

// merge message/unseen counts into the current state, the mailbox list may have changed in the meantime
export async function loadFolderStatus(mailboxId: string) {
  const status = await getFolderStatus(mailboxId)
  if (!status) return false

  const byPath = new Map(status.map(s => [s.path, s]))
  setState({
    ...state,
    mailboxes: state.mailboxes.map(m => m.id !== mailboxId ? m : {
      ...m,
      folders: m.folders.map(f => {
        const s = byPath.get(f.path)
        return s ? {...f, messages: s.messages, unseen: s.unseen} : f
      })
    })
  })
  if(offlineEnabled) saveMailboxes(state.mailboxes)
  return true
}

// back online: the sidebar may have come from the offline cache
onReconnect(() => {
  if(state.status === "loaded") loadMailboxes()
})

// "\\Sent", "\\Drafts", ... for a folder path, falling back to the folder name for servers without special-use flags
export function getFolderSpecialUse(mailboxes: UserMailbox[], mailboxId: string | undefined, path: string | undefined) {
  if (!path) return undefined
  const folder = mailboxes.find(m => m.id === mailboxId)?.folders.find(f => f.path === path)
  if (folder?.specialUse) return folder.specialUse
  const name = path.toLowerCase()
  if (name === "sent") return "\\Sent"
  if (name === "drafts") return "\\Drafts"
  if (name === "trash") return "\\Trash"
  return undefined
}

export function hasNoReadState(specialUse: string | undefined) {
  // sent mail and drafts are always "read", so read/unread makes no sense there
  return specialUse === "\\Sent" || specialUse === "\\Drafts"
}

export function resetMailboxes() {
  state = {
    mailboxes: [],
    status:"loading"
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return state;
}
export function useUserMailboxes() {
  return useSyncExternalStore(subscribe, getSnapshot);
}