import {Button, List, ListItem, PageHeader, Panel} from "@jannes64/ui";
import {useState} from "react";
// import type {UserMailbox} from "../../models/mailbox.model.ts";
import {removeMailbox} from "../../services/mailboxUserService.ts";
import AddMailboxModal from "./AddMailboxModal.tsx";
import WarningPopup from "../../components/WarningPopup.tsx";
import {loadMailboxes, useUserMailboxes} from "../../stores/UserMailbox.store.ts";
import {OFFLINE_LABEL, useOnline} from "../../stores/Network.store.ts";

export default function SettingsPage() {

  // const [userMailboxes, setUserMailboxes] = useState<UserMailbox[]>([])
  const [showAddMailboxModal, setShowAddMailboxModal] = useState(false)
  const [showWarningModal, setShowWarningModal] = useState(false)
  const [selectedMailbox, setSelectedMailbox] = useState("")

  const {mailboxes} = useUserMailboxes()
  // Android app offline: mailboxes can't be added or removed
  const online = useOnline()
  //
  // async function load() {
  //   const mailboxes = await getMailboxes()
  //   if(mailboxes) {
  //     setUserMailboxes(mailboxes)
  //   }
  // }
  //
  // useEffect(() => {
  //   load()
  // }, [])

  function removeMailboxPopup(mailbox: string) {
    setSelectedMailbox(mailbox)
    setShowWarningModal(true)
  }

  function confirmRemoveMailbox() {
    removeMailbox(selectedMailbox)
    loadMailboxes()
  }

  return (<div>
    <PageHeader
      title="Settings"
    />
    <Panel>
      <List
      title="Mailboxes"
      header={
        <>
          <Button
          variant="primary"
          disabled={!online}
          label={online ? undefined : OFFLINE_LABEL}
          onClick={() => setShowAddMailboxModal(true)}
          >Add mailbox</Button>
        </>
      }

      >
        {mailboxes.map((m) => (
        <ListItem
        key={m.id}
        title={m.email}
        description={m.server ? <p className="muted">{m.server}</p> : undefined}
        trailing={online &&
          <Button icon="trash" iconType="outline" borderless color="red" onClick={() => removeMailboxPopup(m.email)}/>
        } />
        ))}

      </List>
    </Panel>
    {showAddMailboxModal && (
      <AddMailboxModal onSave={() => loadMailboxes()} onClose={() => setShowAddMailboxModal(false)} />
    )}
    {showWarningModal && (
      <WarningPopup onClose={() => setShowWarningModal(false)} next={() => confirmRemoveMailbox()} message="Are you sure you want to remove this mailbox?" />
    )}
  </div>)
}
