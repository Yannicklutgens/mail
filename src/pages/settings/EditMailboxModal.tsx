import {useState} from "react";
import {Button, Field, Modal} from "@jannes64/ui";
import {removeMailbox, updateMailbox} from "../../services/mailboxUserService.ts";
import WarningPopup from "../../components/WarningPopup.tsx";
import {OFFLINE_LABEL, useOnline} from "../../stores/Network.store.ts";
import type {UserMailbox} from "../../models/mailbox.model.ts";

// display name and signature of a mailbox, and removing it
export default function EditMailboxModal({mailbox, onSave, onClose}: {
  mailbox: UserMailbox
  onSave: () => void
  onClose: () => void
}) {
  const [username, setUsername] = useState(mailbox.username ?? "");
  const [signature, setSignature] = useState(mailbox.signature ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  // removal waits for the confirmation popup, which takes the modal's place
  const [pending, setPending] = useState<{message: string, run: () => void} | null>(null);
  // Android app offline: readable, but nothing can be saved
  const online = useOnline();

  async function save() {
    setError("");
    setSaving(true);
    if (await updateMailbox(mailbox.id, {username: username.trim(), signature})) {
      onSave();
      onClose();
    } else {
      setError("Couldn't save the settings");
    }
    setSaving(false);
  }

  function askRemove() {
    setError("");
    setPending({message: "Are you sure you want to remove this mailbox?", run: remove});
  }

  async function remove() {
    if (await removeMailbox(mailbox.email)) {
      onSave();
      onClose();
    } else {
      setPending(null);
      setError("Couldn't remove the mailbox");
    }
  }

  if (pending) {
    return <WarningPopup onClose={() => setPending(null)} next={pending.run} message={pending.message} />;
  }

  return (
    <Modal onDismiss={onClose}>
      <h3>{mailbox.email}</h3>
      <div>
        <Field label="Display name" hint="Shown to recipients as the sender's name">
          <input
            value={username}
            placeholder={mailbox.email.split("@")[0]}
            maxLength={255}
            onChange={e => setUsername(e.target.value)}
            style={{width: "100%"}}
          />
        </Field>
        <Field label="Signature" hint="Added below new messages, replies and forwards">
          <textarea
            value={signature}
            rows={5}
            maxLength={10000}
            onChange={e => setSignature(e.target.value)}
            style={{width: "100%", resize: "vertical"}}
          />
        </Field>

        <div className="page-actions" style={{marginTop: 16}}>
          <Button variant="danger" onClick={askRemove} disabled={!online} label={online ? undefined : OFFLINE_LABEL}>Remove mailbox</Button>
        </div>

        {error && <p className="error-text">{error}</p>}
        <div className="page-actions" style={{marginTop: 16}}>
          <Button variant="primary" onClick={save} disabled={saving || !online} label={online ? undefined : OFFLINE_LABEL}>
            {saving ? "Saving…" : "Save"}
          </Button>
          <Button onClick={onClose}>Close</Button>
        </div>
      </div>
    </Modal>
  );
}
