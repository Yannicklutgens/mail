import {useState} from "react";
import {Button, Field, FormRow, Modal, Select} from "@jannes64/ui";
import {addMailbox, getAutoconfig} from "../../services/mailboxUserService.ts";
import type {MailServerConfig, ServerEndpoint} from "../../models/mailbox.model.ts";

type Lookup = "idle" | "looking" | "local" | "found" | "notfound";

const PORTS = {
  imap: {ssl: 993, starttls: 143},
  smtp: {ssl: 465, starttls: 587},
};

function guessServer(domain: string): MailServerConfig {
  return {
    imap: {host: "imap." + domain, port: PORTS.imap.ssl, secure: true},
    smtp: {host: "smtp." + domain, port: PORTS.smtp.ssl, secure: true},
  };
}

export default function AddMailboxModal({onSave, onClose}: {onSave: () => void, onClose: () => void}) {

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // external server settings, only sent when "custom" is on
  const [lookup, setLookup] = useState<Lookup>("idle");
  const [lookedUp, setLookedUp] = useState("");
  const [custom, setCustom] = useState(false);
  const [server, setServer] = useState<MailServerConfig>(guessServer(""));

  async function findSettings() {
    const address = email.trim().toLowerCase();
    if (!address.includes("@") || address === lookedUp) return;
    setLookedUp(address);
    setLookup("looking");

    const result = await getAutoconfig(address);
    if (result?.type === "local") {
      setLookup("local");
      setCustom(false);
    } else if (result?.type === "external") {
      setLookup("found");
      setServer(result.server);
      setCustom(true);
    } else {
      setLookup("notfound");
      setServer(guessServer(address.split("@")[1]));
      setCustom(true);
    }
  }

  function setEndpoint(kind: "imap" | "smtp", patch: Partial<ServerEndpoint>) {
    setServer(prev => ({...prev, [kind]: {...prev[kind], ...patch}}));
  }

  async function sendAddMailbox() {
    setError("")
    setSaving(true)
    const config = custom ? {...server, username: server.username?.trim() || undefined} : undefined
    if(await addMailbox(email.trim(), password, config)) {
      onSave()
      onClose()
    } else {
      setError(custom
        ? "Could not log in. Check the password and server settings (Gmail, Outlook and iCloud need an app password)."
        : "Email password combination not correct")
    }
    setSaving(false)
  }

  function endpointFields(kind: "imap" | "smtp", label: string) {
    const endpoint = server[kind];
    const ports = PORTS[kind];
    return (
      <FormRow>
        <Field label={label} style={{flex: 3}}>
          <input value={endpoint.host} onChange={e => setEndpoint(kind, {host: e.target.value.trim()})} style={{width: "100%"}} />
        </Field>
        <Field label="Port" style={{flex: 1}}>
          <input
            type="number"
            value={endpoint.port}
            onChange={e => setEndpoint(kind, {port: Number(e.target.value)})}
            style={{width: "100%"}}
          />
        </Field>
        <Field label="Security" style={{flex: 2}}>
          <Select
            value={endpoint.secure ? "ssl" : "starttls"}
            onChange={e => {
              const secure = e.target.value === "ssl";
              // switch to the usual port, but only when it's still on the other standard port
              const onStandard = endpoint.port === (secure ? ports.starttls : ports.ssl);
              setEndpoint(kind, {secure, port: onStandard ? (secure ? ports.ssl : ports.starttls) : endpoint.port});
            }}
          >
            <option value="ssl">SSL/TLS</option>
            <option value="starttls">STARTTLS</option>
          </Select>
        </Field>
      </FormRow>
    );
  }

  return (
  <Modal onDismiss={onClose}>
    <h3>Add Mailbox</h3>
    <div>
      <Field label="Email">
        <input
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        onBlur={findSettings}
        style={{ width: "100%" }}
        />
      </Field>
      <Field
        label="Password"
        hint={custom ? "Gmail, Outlook and iCloud need an app password, not your normal password." : undefined}
      >
        <input
        value={password}
        type="password"
        onChange={(e) => setPassword(e.target.value)}
        style={{ width: "100%" }}
        />
      </Field>

      <p className="muted">
        {lookup === "looking" && "Looking up server settings…"}
        {lookup === "local" && !custom && "This address is on this server."}
        {lookup === "found" && "Server settings found."}
        {lookup === "notfound" && "No settings found for this domain, please check them below."}
        {" "}
        {lookup !== "looking" && (
          <Button variant="link" onClick={() => setCustom(c => !c)}>
            {custom ? "Use this server instead" : "Use another mail server"}
          </Button>
        )}
      </p>

      {custom && (
        <>
          {endpointFields("imap", "Incoming server (IMAP)")}
          {endpointFields("smtp", "Outgoing server (SMTP)")}
          <Field label="Username" hint="Only if it differs from the email address">
            <input
              value={server.username ?? ""}
              onChange={e => setServer(prev => ({...prev, username: e.target.value}))}
              style={{width: "100%"}}
            />
          </Field>
        </>
      )}

      {error && <p className="error-text">{error}</p>}
      <div className="page-actions">
        <Button variant="primary" onClick={sendAddMailbox} disabled={saving || lookup === "looking"}>
          {saving ? "Connecting…" : "Add Mailbox"}
        </Button>
        <Button onClick={onClose}>
          Cancel
        </Button>
      </div>
    </div>
  </Modal>
  )
}
