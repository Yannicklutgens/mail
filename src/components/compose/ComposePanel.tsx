import {useEffect, useRef, useState} from "react";
import type {DragEvent} from "react";
import {useMatch} from "react-router-dom";
import {Button, Select} from "@jannes64/ui";
import {closeCompose, setComposeMode, updateAttachments, updateDraft, useCompose} from "../../stores/Compose.store.ts";
import type {ComposeAttachment, ComposeDraft} from "../../stores/Compose.store.ts";
import {deleteDraft, saveDraft, sendMessage, uploadAttachment} from "../../services/mailboxUserService.ts";
import type {AttachmentRef} from "../../models/message.model.ts";
import AttachmentChip, {AttachmentChipButton} from "../AttachmentChip.tsx";
import {formatSize, MAX_ATTACHMENT_SIZE} from "../../utils/attachments.ts";
import {useUserMailboxes} from "../../stores/UserMailbox.store.ts";
import {loadMessages} from "../../stores/Messages.store.ts";
import "./ComposePanel.css";
import {OFFLINE_LABEL, useOnline} from "../../stores/Network.store.ts";

const AUTOSAVE_DELAY = 2000;

type SaveStatus = "idle" | "saving" | "saved" | "error";

function splitAddresses(value: string) {
  return value.split(/[,;]/).map(a => a.trim()).filter(Boolean);
}

// signature: the block compose put in the body, a body with only that counts as empty
function isEmpty(draft: ComposeDraft, signature = "") {
  const body = signature ? draft.body.replace(signature, "") : draft.body;
  return !draft.to.trim() && !draft.cc.trim() && !draft.bcc.trim() && !draft.subject.trim() && !body.trim() &&
    draft.attachments.length === 0;
}

// "-- " on its own line is the usual signature separator, mail clients recognise it
function signatureBlock(signature: string | undefined) {
  return signature ? `\n\n-- \n${signature}` : "";
}

// new messages, replies and forwards start with an empty line to type on, the signature goes right below it
// (above the quoted text); anything else (a prefilled body) gets it at the end
function insertSignature(body: string, block: string) {
  return body === "" || body.startsWith("\n\n") ? block + body : body + block;
}

// refs: the newest location of each attachment (by key), which can be newer than the snapshot's
// (an upload that finished after it, or the draft version a save just wrote)
function toPayload(draft: ComposeDraft, refs: Map<string, AttachmentRef>) {
  const attachments = draft.attachments
    .map(a => refs.get(a.key) ?? a.ref)
    .filter((r): r is AttachmentRef => r !== undefined);
  const cc = splitAddresses(draft.cc);
  const bcc = splitAddresses(draft.bcc);
  return {
    to: splitAddresses(draft.to),
    ...(cc.length > 0 && {cc}),
    ...(bcc.length > 0 && {bcc}),
    subject: draft.subject,
    text: draft.body,
    ...(draft.inReplyTo && {inReplyTo: draft.inReplyTo}),
    ...(draft.references && draft.references.length > 0 && {references: draft.references}),
    ...(attachments.length > 0 && {attachments}),
  };
}

export default function ComposePanel() {
  const {open, session} = useCompose();
  // keyed by session so opening another draft starts with fresh draft refs
  return open ? <ComposeWindow key={session} /> : null;
}

function ComposeWindow() {
  const {mode, draft, draftUid: initialDraftUid, session} = useCompose();
  const {mailboxes} = useUserMailboxes();
  const routeMailbox = useMatch("/mail/:mailbox/*")?.params.mailbox;
  const [showCcBcc, setShowCcBcc] = useState(() => !!(draft.cc || draft.bcc));

  // Default "From" to the mailbox currently being viewed, or the first one
  useEffect(() => {
    if (draft.from || mailboxes.length === 0) return;
    const current = mailboxes.find(m => m.id === routeMailbox) ?? mailboxes[0];
    updateDraft({from: current.id});
  }, [draft.from, mailboxes, routeMailbox]);

  // Signature of the From mailbox: added to a fresh window, swapped when From changes (as long as the
  // user didn't edit it). Reopened drafts already have theirs in the text.
  const signatureMailbox = useRef<string | undefined>(undefined);
  const signature = useRef("");
  useEffect(() => {
    if (!draft.from || mailboxes.length === 0 || signatureMailbox.current === draft.from) return;
    const first = signatureMailbox.current === undefined;
    signatureMailbox.current = draft.from;
    const block = signatureBlock(mailboxes.find(m => m.id === draft.from)?.signature);

    if (first && initialDraftUid !== undefined) {
      // only remember it, so a From change can swap it
      signature.current = block && draft.body.includes(block) ? block : "";
      return;
    }
    const previous = signature.current;
    if (previous && !draft.body.includes(previous)) {
      // edited: leave the text alone
      signature.current = "";
      return;
    }
    signature.current = block;
    if (previous === block) return;
    updateDraft({body: previous ? draft.body.replace(previous, block) : insertSignature(draft.body, block)});
  }, [draft.from, draft.body, mailboxes, initialDraftUid]);

  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  // Saved copy in the Drafts folder. Refs, because saves run after the window may have closed.
  const draftUid = useRef<number | undefined>(initialDraftUid);
  const draftMailbox = useRef<string>(draft.from);
  const lastSaved = useRef<string>(JSON.stringify(draft));
  const saveChain = useRef<Promise<void>>(Promise.resolve());
  const closed = useRef(false);

  // Where the backend finds each attachment, by key: first the upload, then the attachment in the saved draft
  // (the upload is only kept for a while, and every save replaces the draft the previous refs point to)
  const refs = useRef(new Map<string, AttachmentRef>(
    draft.attachments.flatMap(a => a.ref ? [[a.key, a.ref] as const] : [])
  ));
  const uploads = useRef(new Map<string, Promise<void>>());
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const uploading = draft.attachments.some(a => a.status === "uploading");

  // Saves run one after another, because each save replaces the previous draft uid
  function queueSave(snapshot: ComposeDraft) {
    saveChain.current = saveChain.current.then(async () => {
      const json = JSON.stringify(snapshot);
      if (json === lastSaved.current || !snapshot.from) return;

      // From changed: the old draft lives in another mailbox. It's removed after the new one is saved,
      // its attachments are still needed for that
      const previous = draftUid.current && draftMailbox.current !== snapshot.from
        ? {mailbox: draftMailbox.current, uid: draftUid.current} : undefined;
      const replaceUid = previous ? undefined : draftUid.current;

      if (isEmpty(snapshot, signature.current)) {
        if (previous) await deleteDraft(previous.mailbox, previous.uid);
        else if (replaceUid) await deleteDraft(snapshot.from, replaceUid);
        draftUid.current = undefined;
        lastSaved.current = json;
        return;
      }

      if (!closed.current) setSaveStatus("saving");
      const payload = toPayload(snapshot, refs.current);
      const uid = await saveDraft(snapshot.from, payload, replaceUid);
      if (uid) {
        if (previous) await deleteDraft(previous.mailbox, previous.uid);
        draftUid.current = uid;
        draftMailbox.current = snapshot.from;
        lastSaved.current = json;
        // the attachments now live in the new draft, in the order they were sent
        let index = 0;
        for (const a of snapshot.attachments) {
          if (refs.current.get(a.key) ?? a.ref) refs.current.set(a.key, {mailbox: snapshot.from, uid, index: index++});
        }
        if (!closed.current) setSaveStatus("saved");
      } else if (!closed.current) {
        setSaveStatus("error");
      }
    });
    return saveChain.current;
  }

  function addFiles(files: File[]) {
    const added: {file: File, attachment: ComposeAttachment}[] = files.map(file => ({
      file,
      attachment: {
        key: crypto.randomUUID(),
        filename: file.name,
        contentType: file.type || "application/octet-stream",
        size: file.size,
        ...(file.size > MAX_ATTACHMENT_SIZE
          ? {status: "error" as const, error: `Too large (max ${formatSize(MAX_ATTACHMENT_SIZE)})`}
          : {status: "uploading" as const}),
      },
    }));
    updateAttachments(session, list => [...list, ...added.map(a => a.attachment)]);

    for (const {file, attachment} of added) {
      if (attachment.status !== "uploading") continue;
      const key = attachment.key;
      const upload = uploadAttachment(file).then(id => {
        if (id) refs.current.set(key, {upload: id});
        updateAttachments(session, list => list.map(a => a.key !== key ? a : id
          ? {...a, status: "ready", ref: {upload: id}}
          : {...a, status: "error", error: "Upload failed"}));
      }).catch(() => {
        updateAttachments(session, list => list.map(a => a.key === key ? {...a, status: "error", error: "Upload failed"} : a));
      }).finally(() => uploads.current.delete(key));
      uploads.current.set(key, upload);
    }
  }

  function removeAttachment(key: string) {
    refs.current.delete(key);
    updateAttachments(session, list => list.filter(a => a.key !== key));
  }

  function waitForUploads() {
    return Promise.all(uploads.current.values());
  }

  function handleDragOver(e: DragEvent) {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    setDragging(true);
  }

  function handleDrop(e: DragEvent) {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    setDragging(false);
    addFiles([...e.dataTransfer.files]);
  }

  // Autosave a little after the last change
  // Android app offline: drafts can't be saved, the text stays in the window and is saved once back online
  const online = useOnline();

  useEffect(() => {
    // wait for uploads, saving without the file would only cost a save
    if (sending || uploading || !online) return;
    const timer = setTimeout(() => queueSave(draft), AUTOSAVE_DELAY);
    return () => clearTimeout(timer);
  }, [draft, sending, uploading, online]);

  const minimized = mode === "minimized";
  const maximized = mode === "maximized";

  function toggleMinimized() {
    setComposeMode(minimized ? "normal" : "minimized");
  }

  function refreshDrafts() {
    const mailboxId = draftMailbox.current || draft.from;
    const folders = mailboxes.find(m => m.id === mailboxId)?.folders ?? [];
    const path = folders.find(f => f.specialUse === "\\Drafts")?.path ?? "Drafts";
    if (mailboxId) loadMessages(mailboxId, path);
  }

  function handleClose() {
    closed.current = true;
    // files still uploading are kept: they are in refs once done
    waitForUploads().then(() => queueSave(draft)).then(refreshDrafts);
    closeCompose();
  }

  function handleDiscard() {
    closed.current = true;
    const from = draft.from;
    saveChain.current.then(() => {
      if (draftUid.current) return deleteDraft(draftMailbox.current || from, draftUid.current).then(refreshDrafts);
    });
    closeCompose();
  }

  async function handleSend() {
    setSendError("");
    if (splitAddresses(draft.to).length === 0) {
      setSendError("Add at least one recipient");
      return;
    }
    if (draft.attachments.some(a => a.status === "error")) {
      setSendError("Remove the attachments that failed first");
      return;
    }

    setSending(true);
    await waitForUploads();
    await saveChain.current;
    // a draft saved under another From mailbox has to be removed separately, after sending (it may hold attachments)
    const otherMailbox = !!draftUid.current && draftMailbox.current !== draft.from;

    if (await sendMessage(draft.from, toPayload(draft, refs.current), otherMailbox ? undefined : draftUid.current)) {
      if (otherMailbox && draftUid.current) await deleteDraft(draftMailbox.current, draftUid.current);
      closed.current = true;
      if (draftUid.current) refreshDrafts();
      closeCompose();
    } else {
      setSending(false);
      setSendError("Failed to send message");
    }
  }

  return (
    <>
      {maximized && <div className="compose-backdrop" onClick={() => setComposeMode("normal")} />}
      <div
        className={"compose-panel" + (minimized ? " minimized" : "") + (maximized ? " maximized" : "") + (dragging ? " dragging" : "")}
        onDragOver={handleDragOver}
        onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
        onDrop={handleDrop}
      >
        <div className="compose-header" onClick={toggleMinimized}>
          <span className="compose-title">{draft.subject || "New Message"}</span>
          <div className="compose-header-actions" onClick={e => e.stopPropagation()}>
            <Button
              borderless
              icon={minimized ? "chevron-up" : "remove"}
              label={minimized ? "Restore" : "Minimize"}
              onClick={toggleMinimized}
            />
            <Button
              borderless
              icon={maximized ? "contract" : "expand"}
              label={maximized ? "Exit full screen" : "Full screen"}
              onClick={() => setComposeMode(maximized ? "normal" : "maximized")}
            />
            <Button borderless icon="close" label="Save & close" onClick={handleClose} />
          </div>
        </div>

        {!minimized && (
          <>
            <div className="compose-fields">
              <div className="compose-row">
                <label>From</label>
                <Select value={draft.from} onChange={e => updateDraft({from: e.target.value})}>
                  {mailboxes.map(m => (
                    <option key={m.id} value={m.id}>{m.email}</option>
                  ))}
                </Select>
              </div>
              <div className="compose-row">
                <label>To</label>
                <input
                  autoFocus
                  value={draft.to}
                  onChange={e => updateDraft({to: e.target.value})}
                />
                {!showCcBcc && (
                  <button className="compose-ccbcc" onClick={() => setShowCcBcc(true)}>Cc Bcc</button>
                )}
              </div>
              {showCcBcc && (
                <>
                  <div className="compose-row">
                    <label>Cc</label>
                    <input value={draft.cc} onChange={e => updateDraft({cc: e.target.value})} />
                  </div>
                  <div className="compose-row">
                    <label>Bcc</label>
                    <input value={draft.bcc} onChange={e => updateDraft({bcc: e.target.value})} />
                  </div>
                </>
              )}
              <div className="compose-row">
                <input
                  placeholder="Subject"
                  value={draft.subject}
                  onChange={e => updateDraft({subject: e.target.value})}
                />
              </div>
            </div>

            <div className="compose-body">
              <textarea
                value={draft.body}
                onChange={e => updateDraft({body: e.target.value})}
              />
            </div>

            {draft.attachments.length > 0 && (
              <div className="compose-attachments attachment-list">
                {draft.attachments.map(a => (
                  <AttachmentChip
                    key={a.key}
                    filename={a.filename}
                    contentType={a.contentType}
                    size={a.size}
                    busy={a.status === "uploading"}
                    error={a.error}
                    action={<AttachmentChipButton icon="close" label="Remove" onClick={() => removeAttachment(a.key)} disabled={sending} />}
                  />
                ))}
              </div>
            )}

            <div className="compose-footer">
              <div className="compose-footer-start">
                <Button variant="primary" icon="send" iconPosition="end" onClick={handleSend} disabled={sending || uploading || !online} label={online ? undefined : OFFLINE_LABEL}>
                  {sending ? "Sending…" : "Send"}
                </Button>
                <Button borderless icon="attach" label={online ? "Attach files" : OFFLINE_LABEL} onClick={() => fileInput.current?.click()} disabled={sending || !online} />
                <input
                  ref={fileInput}
                  type="file"
                  multiple
                  hidden
                  onChange={e => {
                    addFiles([...(e.target.files ?? [])]);
                    e.target.value = "";
                  }}
                />
                {sendError ? (
                  <span className="compose-status error">{sendError}</span>
                ) : (
                  <span className="compose-status">
                    {saveStatus === "saving" && "Saving…"}
                    {saveStatus === "saved" && "Draft saved"}
                    {saveStatus === "error" && "Couldn't save draft"}
                  </span>
                )}
              </div>
              <Button borderless icon="trash" iconType="outline" label="Discard draft" onClick={handleDiscard} disabled={sending} />
            </div>
          </>
        )}
      </div>
    </>
  );
}
