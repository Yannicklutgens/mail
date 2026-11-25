import {useSyncExternalStore} from "react";
import type {AttachmentRef, MessageAddressObject, MessageDetail} from "../models/message.model.ts";

export type ComposeMode = "normal" | "minimized" | "maximized";

export interface ComposeAttachment {
  // stays the same while ref changes (upload -> saved draft), identifies the file in the window
  key: string;
  filename: string;
  contentType: string;
  size: number;
  status: "uploading" | "ready" | "error";
  error?: string;
  // where the backend finds the file, set once ready
  ref?: AttachmentRef;
}

export interface ComposeDraft {
  from: string;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
  attachments: ComposeAttachment[];
  // replies only, not shown: makes the answer land in the same thread
  inReplyTo?: string;
  references?: string[];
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

const emptyDraft: ComposeDraft = {from: "", to: "", cc: "", bcc: "", subject: "", body: "", attachments: []};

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

// the attachments of a received message or saved draft, referenced where they are
function messageAttachments(mailbox: string, message: MessageDetail, folder?: string): ComposeAttachment[] {
  return (message.attachments ?? []).map(a => ({
    key: crypto.randomUUID(),
    filename: a.filename || "attachment",
    contentType: a.contentType,
    size: a.size,
    status: "ready",
    ref: {mailbox, uid: message.uid, index: a.index, ...(folder && {folder})},
  }));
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
    attachments: messageAttachments(mailbox, message),
    inReplyTo: message.inReplyTo,
    references: message.references,
  }, uid);
}

function formatAddress(a: MessageAddressObject | undefined) {
  if (!a) return "";
  const name = a.name?.trim();
  return name && a.address ? `${name} <${a.address}>` : name || a.address || "";
}

function formatDate(date: string | Date | undefined) {
  if (!date) return "";
  const d = new Date(date);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString(undefined, {dateStyle: "medium", timeStyle: "short"});
}

// for messages that only have an HTML part
function htmlToText(html: string) {
  const text = html
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|li|h[1-6]|blockquote)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
  return text.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function originalText(message: MessageDetail) {
  if (message.body.text) return message.body.text.replace(/\r\n?/g, "\n").trimEnd();
  return typeof message.body.html === "string" ? htmlToText(message.body.html) : "";
}

function prefixSubject(subject: string | undefined, prefix: string, existing: RegExp) {
  const s = subject?.trim() ?? "";
  return existing.test(s) ? s : `${prefix} ${s}`.trim();
}

// Reply (all = Reply all) to a message, from the mailbox it was received in.
// ownAddress is left out of the recipients on Reply all.
export function openReply(mailbox: string, message: MessageDetail, ownAddress: string | undefined, all = false) {
  const to = message.replyTo?.length ? message.replyTo : message.from ? [message.from] : [];
  const own = ownAddress?.toLowerCase();
  const taken = new Set(to.map(a => a.address?.toLowerCase()));

  const cc: MessageAddressObject[] = [];
  if (all) {
    for (const a of [...message.to, ...message.cc]) {
      const address = a.address?.toLowerCase();
      if (!address || address === own || taken.has(address)) continue;
      taken.add(address);
      cc.push(a);
    }
  }

  const quoted = originalText(message).split("\n").map(line => line.startsWith(">") ? ">" + line : "> " + line).join("\n");
  const date = formatDate(message.date);
  const sender = formatAddress(message.from);

  openCompose({
    from: mailbox,
    to: joinAddresses(to),
    cc: joinAddresses(cc),
    subject: prefixSubject(message.subject, "Re:", /^re:/i),
    body: `\n\n${date ? `On ${date}, ` : ""}${sender} wrote:\n${quoted}\n`,
    inReplyTo: message.messageId,
    references: message.messageId ? [...(message.references ?? []), message.messageId] : message.references,
  });
}

export function openForward(mailbox: string, folder: string, message: MessageDetail) {
  const header = [
    "---------- Forwarded message ---------",
    `From: ${formatAddress(message.from)}`,
    `Date: ${formatDate(message.date)}`,
    `Subject: ${message.subject ?? ""}`,
    `To: ${message.to.map(formatAddress).join(", ")}`,
    ...(message.cc.length > 0 ? [`Cc: ${message.cc.map(formatAddress).join(", ")}`] : []),
  ].join("\n");

  openCompose({
    from: mailbox,
    subject: prefixSubject(message.subject, "Fwd:", /^(fwd?|fw):/i),
    body: `\n\n${header}\n\n${originalText(message)}\n`,
    attachments: messageAttachments(mailbox, message, folder),
  });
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

// Change the attachment list of the window that's open in this session, based on the current list:
// uploads finish after other changes, or after the window was closed (then nothing happens)
export function updateAttachments(session: number, change: (list: ComposeAttachment[]) => ComposeAttachment[]) {
  if (!state.open || state.session !== session) return;
  setState({...state, draft: {...state.draft, attachments: change(state.draft.attachments)}});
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
