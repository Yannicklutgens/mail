import type {UserMailboxState} from "../models/state.model.ts";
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