import {useSyncExternalStore} from "react";
import type {MessageAddressObject, MessageDetail} from "../models/message.model.ts";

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
  // uid of the saved copy in the mailbox's Drafts folder, when opening an existing draft
  draftUid?: number;
  // bumped on every fresh open, used as the window's key
  session: number;
}

const emptyDraft: ComposeDraft = {from: "", to: "", cc: "", bcc: "", subject: "", body: ""};

let state: ComposeState = {open: false, mode: "normal", draft: emptyDraft, session: 0};

const listeners = new Set<() => void>();

function setState(next: ComposeState) {
  state = next;
  listeners.forEach((l) => l());
}

export function openCompose(initial?: Partial<ComposeDraft>, draftUid?: number) {
  if (state.open && !initial) {
    // Already composing: just bring it back into view
    if (state.mode === "minimized") setState({...state, mode: "normal"});
    return;
  }
  setState({open: true, mode: "normal", draft: {...emptyDraft, ...initial}, draftUid, session: state.session + 1});
}

function joinAddresses(list: MessageAddressObject[] | undefined) {
  return (list ?? []).map(a => a.address).filter(Boolean).join(", ");
}

// Open a saved draft from the Drafts folder in the panel
export function openDraft(mailbox: string, uid: number, message: MessageDetail) {
  openCompose({
    from: mailbox,
    to: joinAddresses(message.to),
    cc: joinAddresses(message.cc),
    bcc: joinAddresses(message.bcc),
    subject: message.subject ?? "",
    body: message.body.text ?? "",
  }, uid);
}

export function closeCompose() {
  setState({open: false, mode: "normal", draft: emptyDraft, session: state.session});
}

export function setComposeMode(mode: ComposeMode) {
  setState({...state, mode});
}

export function updateDraft(patch: Partial<ComposeDraft>) {
  setState({...state, draft: {...state.draft, ...patch}});
}

export function resetCompose() {
  state = {open: false, mode: "normal", draft: emptyDraft, session: state.session};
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
