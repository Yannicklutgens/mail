import {useSyncExternalStore} from "react";

export type ComposeMode = "normal" | "minimized" | "maximized";

export interface ComposeDraft {
  from: string;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
}

export interface ComposeState {
  open: boolean;
  mode: ComposeMode;
  draft: ComposeDraft;
}

const emptyDraft: ComposeDraft = {from: "", to: "", cc: "", bcc: "", subject: "", body: ""};

let state: ComposeState = {open: false, mode: "normal", draft: emptyDraft};

const listeners = new Set<() => void>();

function setState(next: ComposeState) {
  state = next;
  listeners.forEach((l) => l());
}

export function openCompose(initial?: Partial<ComposeDraft>) {
  if (state.open && !initial) {
    // Already composing: just bring it back into view
    if (state.mode === "minimized") setState({...state, mode: "normal"});
    return;
  }
  setState({open: true, mode: "normal", draft: {...emptyDraft, ...initial}});
}

export function closeCompose() {
  setState({open: false, mode: "normal", draft: emptyDraft});
}

export function setComposeMode(mode: ComposeMode) {
  setState({...state, mode});
}

export function updateDraft(patch: Partial<ComposeDraft>) {
  setState({...state, draft: {...state.draft, ...patch}});
}

export function resetCompose() {
  state = {open: false, mode: "normal", draft: emptyDraft};
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return state;
}

export function useCompose() {
  return useSyncExternalStore(subscribe, getSnapshot);
}
