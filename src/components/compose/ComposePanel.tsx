import {useEffect, useRef, useState} from "react";
import {useMatch} from "react-router-dom";
import {Button, Select} from "@jannes64/ui";
import {closeCompose, setComposeMode, updateDraft, useCompose} from "../../stores/Compose.store.ts";
import type {ComposeDraft} from "../../stores/Compose.store.ts";
import {deleteDraft, saveDraft, sendMessage} from "../../services/mailboxUserService.ts";
import {useUserMailboxes} from "../../stores/UserMailbox.store.ts";
import {loadMessages} from "../../stores/Messages.store.ts";
import "./ComposePanel.css";
import {OFFLINE_LABEL, useOnline} from "../../stores/Network.store.ts";

const AUTOSAVE_DELAY = 2000;

type SaveStatus = "idle" | "saving" | "saved" | "error";

function splitAddresses(value: string) {
  return value.split(/[,;]/).map(a => a.trim()).filter(Boolean);
}

function isEmpty(draft: ComposeDraft) {
  return !draft.to.trim() && !draft.cc.trim() && !draft.bcc.trim() && !draft.subject.trim() && !draft.body.trim();
}

function toPayload(draft: ComposeDraft) {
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
  };
}

export default function ComposePanel() {
  const {open, session} = useCompose();
  // keyed by session so opening another draft starts with fresh draft refs
  return open ? <ComposeWindow key={session} /> : null;
}

function ComposeWindow() {
  const {mode, draft, draftUid: initialDraftUid} = useCompose();
  const {mailboxes} = useUserMailboxes();
  const routeMailbox = useMatch("/mail/:mailbox/*")?.params.mailbox;
  const [showCcBcc, setShowCcBcc] = useState(() => !!(draft.cc || draft.bcc));

  // Default "From" to the mailbox currently being viewed, or the first one
  useEffect(() => {
    if (draft.from || mailboxes.length === 0) return;
    const current = mailboxes.find(m => m.id === routeMailbox) ?? mailboxes[0];
    updateDraft({from: current.id});
  }, [draft.from, mailboxes, routeMailbox]);

  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  // Saved copy in the Drafts folder. Refs, because saves run after the window may have closed.
  const draftUid = useRef<number | undefined>(initialDraftUid);
  const draftMailbox = useRef<string>(draft.from);
  const lastSaved = useRef<string>(JSON.stringify(draft));
  const saveChain = useRef<Promise<void>>(Promise.resolve());
  const closed = useRef(false);

  // Saves run one after another, because each save replaces the previous draft uid
  function queueSave(snapshot: ComposeDraft) {
    saveChain.current = saveChain.current.then(async () => {
      const json = JSON.stringify(snapshot);
      if (json === lastSaved.current || !snapshot.from) return;

      // From changed: the old draft lives in another mailbox
      if (draftUid.current && draftMailbox.current !== snapshot.from) {
        await deleteDraft(draftMailbox.current, draftUid.current);
        draftUid.current = undefined;
      }

      if (isEmpty(snapshot)) {
        if (draftUid.current) await deleteDraft(snapshot.from, draftUid.current);
        draftUid.current = undefined;
        lastSaved.current = json;
        return;
      }

      if (!closed.current) setSaveStatus("saving");
      const uid = await saveDraft(snapshot.from, toPayload(snapshot), draftUid.current);
      if (uid) {
        draftUid.current = uid;
        draftMailbox.current = snapshot.from;
        lastSaved.current = json;
        if (!closed.current) setSaveStatus("saved");
      } else if (!closed.current) {
        setSaveStatus("error");
      }
    });
    return saveChain.current;
  }

  // Autosave a little after the last change
  // Android app offline: drafts can't be saved, the text stays in the window and is saved once back online
  const online = useOnline();

  useEffect(() => {
    if (sending || !online) return;
    const timer = setTimeout(() => queueSave(draft), AUTOSAVE_DELAY);
    return () => clearTimeout(timer);
  }, [draft, sending, online]);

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
    queueSave(draft).then(refreshDrafts);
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
    const payload = toPayload(draft);
    if (payload.to.length === 0) {
      setSendError("Add at least one recipient");
      return;
    }

    setSending(true);
    await saveChain.current;
    // a draft saved under another From mailbox has to be removed separately
    if (draftUid.current && draftMailbox.current !== draft.from) {
      await deleteDraft(draftMailbox.current, draftUid.current);
      draftUid.current = undefined;
    }

    if (await sendMessage(draft.from, payload, draftUid.current)) {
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
      <div className={"compose-panel" + (minimized ? " minimized" : "") + (maximized ? " maximized" : "")}>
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

            <div className="compose-footer">
              <div className="compose-footer-start">
                <Button variant="primary" icon="send" iconPosition="end" onClick={handleSend} disabled={sending || !online} label={online ? undefined : OFFLINE_LABEL}>
                  {sending ? "Sending…" : "Send"}
                </Button>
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
