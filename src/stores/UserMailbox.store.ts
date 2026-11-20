import type {UserMailboxState} from "../models/state.model.ts";
import type {UserMailbox} from "../models/mailbox.model.ts";
import {getMailboxes} from "../services/mailboxUserService.ts";
import {useSyncExternalStore} from "react";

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

// "\\Sent", "\\Drafts", ... for a folder path, falling back to the folder name for servers without special-use flags
export function getFolderSpecialUse(mailboxes: UserMailbox[], mailboxId: string | undefined, path: string | undefined) {
  if (!path) return undefined
  const folder = mailboxes.find(m => m.id === mailboxId)?.folders.find(f => f.path === path)
  if (folder?.specialUse) return folder.specialUse
  const name = path.toLowerCase()
  if (name === "sent") return "\\Sent"
  if (name === "drafts") return "\\Drafts"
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