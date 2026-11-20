import {useEffect, useState} from "react";
import {useMatch} from "react-router-dom";
import {Button, Select} from "@jannes64/ui";
import {closeCompose, setComposeMode, updateDraft, useCompose} from "../../stores/Compose.store.ts";
import {useUserMailboxes} from "../../stores/UserMailbox.store.ts";
import "./ComposePanel.css";

export default function ComposePanel() {
  const {open} = useCompose();
  return open ? <ComposeWindow /> : null;
}

function ComposeWindow() {
  const {mode, draft} = useCompose();
  const {mailboxes} = useUserMailboxes();
  const routeMailbox = useMatch("/mail/:mailbox/*")?.params.mailbox;
  const [showCcBcc, setShowCcBcc] = useState(() => !!(draft.cc || draft.bcc));

  // Default "From" to the mailbox currently being viewed, or the first one
  useEffect(() => {
    if (draft.from || mailboxes.length === 0) return;
    const current = mailboxes.find(m => m.id === routeMailbox) ?? mailboxes[0];
    updateDraft({from: current.id});
  }, [draft.from, mailboxes, routeMailbox]);

  const minimized = mode === "minimized";
  const maximized = mode === "maximized";

  function toggleMinimized() {
    setComposeMode(minimized ? "normal" : "minimized");
  }

  async function handleSend() {
    // TODO: call sendMessage() once the backend send endpoint exists
    console.log("send", draft);
    closeCompose();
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
            <Button borderless icon="close" label="Save & close" onClick={closeCompose} />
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
              <Button variant="primary" icon="send" iconPosition="end" onClick={handleSend}>
                Send
              </Button>
              <Button borderless icon="trash" iconType="outline" label="Discard draft" onClick={closeCompose} />
            </div>
          </>
        )}
      </div>
    </>
  );
}
