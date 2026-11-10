import {Button, List, ListItem, PageHeader, Panel} from "@jannes64/ui";
import {useEffect, useState} from "react";
import type {UserMailbox} from "../../models/mailbox.model.ts";
import {getMailboxes, removeMailbox} from "../../services/mailboxUserService.ts";
import AddMailboxModal from "./AddMailboxModal.tsx";
import WarningPopup from "../../components/WarningPopup.tsx";

export default function SettingsPage() {

  const [userMailboxes, setUserMailboxes] = useState<UserMailbox[]>([])
  const [showAddMailboxModal, setShowAddMailboxModal] = useState(false)
  const [showWarningModal, setShowWarningModal] = useState(false)
  const [selectedMailbox, setSelectedMailbox] = useState("")

  async function load() {
    const mailboxes = await getMailboxes()
    if(mailboxes) {
      setUserMailboxes(mailboxes)
    }
  }

  useEffect(() => {
    load()
  }, [])

  function removeMailboxPopup(mailbox: string) {
    setSelectedMailbox(mailbox)
    setShowWarningModal(true)
  }

  function confirmRemoveMailbox() {
    removeMailbox(selectedMailbox)
    load()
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
          onClick={() => setShowAddMailboxModal(true)}
          >Add mailbox</Button>
        </>
      }

      >
        {userMailboxes.map((m) => (
        <ListItem
        title={m.email}
        trailing={
          <Button icon="trash" iconType="outline" borderless color="red" onClick={() => removeMailboxPopup(m.email)}/>
        } />
        ))}

      </List>
      {/*<table>*/}
      {/*  <thead>*/}
      {/*  <tr>*/}
      {/*    <th>Email</th>*/}
      {/*    <th></th>*/}
      {/*  </tr>*/}
      {/*  </thead>*/}
      {/*  <tbody>*/}
      {/*  {userMailboxes.map((m) => (*/}
      {/*  <tr key={m.email}>*/}
      {/*    <td>*/}
      {/*      {m.email}*/}
      {/*    </td>*/}
      {/*    <td>*/}
      {/*      <Button icon="trash" iconType="outline" borderless onClick={() => removeMailboxPopup(m.email)} />*/}
      {/*    </td>*/}
      {/*  </tr>*/}
      {/*  ))}*/}
      {/*  </tbody>*/}
      {/*</table>*/}
    </Panel>
    {showAddMailboxModal && (
      <AddMailboxModal onSave={() => load()} onClose={() => setShowAddMailboxModal(false)} />
    )}
    {showWarningModal && (
      <WarningPopup onClose={() => setShowWarningModal(false)} next={() => confirmRemoveMailbox()} message="Are you sure you want to remove this mailbox?" />
    )}
  </div>)
}
