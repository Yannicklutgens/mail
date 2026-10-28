import {Button, List, ListItem, PageHeader, Panel, Select, useContextMenu} from "@jannes64/ui";
import {Navigate, useParams} from "react-router-dom";
import {useEffect, useState} from "react";
import type {Message, MessageAction} from "../models/message.model.ts";
import {
  bulkUpdateMessages, deleteMessage,
  getMessages,
  toTime,
  updateMessage
} from "../services/mailboxUserService.ts";

export default function MailboxFolderPage({all}:{all?: boolean}) {

  const params = useParams<{mailbox: string, folder: string}>()
  const mailbox = all ? "all" : params.mailbox
  const folder = all ? "INBOX" : params.folder

  const [messages, setMessages] = useState<Message[] | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [loading, setLoading] = useState(true)

  const [selectedMenuMessage, setSelectedMenuMessage] = useState<{mailbox: string, folder: string, message: number} | null>(null)


  const { onContextMenu, menu } = useContextMenu([
    { label: "Mark as read", icon: "mail-open", onSelect: () => sendReadMessage(selectedMenuMessage?.mailbox || "", selectedMenuMessage?.folder || "", selectedMenuMessage?.message || -1) },
    { label: "Move to", icon: "folder", items: ["Drafts","Sent","Junk","Trash","INBOX"].map((e) => ({ label: e, onSelect: () => sendMoveMessage(selectedMenuMessage?.mailbox || "", selectedMenuMessage?.folder || "", selectedMenuMessage?.message || -1, e) })) },
    "divider",
    { label: "Move to trash", icon: "trash", danger: true, onSelect: () => sendTrashMessage(selectedMenuMessage?.mailbox || "", selectedMenuMessage?.folder || "", selectedMenuMessage?.message || -1) },
  ]);

  useEffect(() => {
    loadMessages()
  }, [mailbox, folder])

  async function loadMessages() {
    if (!mailbox || !folder) return
    setLoading(true)
    getMessages(mailbox, folder).then(messages => {
      setMessages(messages)
      setLoading(false)
    })
  }

  async function sendBulkUpdate(action: MessageAction) {
    if (!mailbox || !folder) return

    const selectedMessages:{mailbox: string, ids: number[]}[] = []

    selected.map(m => {
      const mailboxid = m.slice(0,36)
      const messageid = Number(m.slice(37,m.length))

      console.log(mailboxid, messageid)
      if(!selectedMessages[selectedMessages.findIndex(mailbox => mailbox.mailbox === mailboxid)]) {
        selectedMessages.push({mailbox: mailboxid, ids: [messageid]})
      } else {
        selectedMessages[selectedMessages.findIndex(mailbox => mailbox.mailbox === mailboxid)].ids.push(messageid)
      }
    })

    if(await bulkUpdateMessages(folder, selectedMessages, action)) {
      loadMessages()
    }
  }

  async function sendTrashMessage(mailbox: string, folder: string, messageID: number) {
    if(await updateMessage(mailbox, folder, messageID, {action: "trash"})) {
      setMessages(prev => prev?.filter(m => !(m.mailboxID === mailbox && m.uid === messageID)) ?? null)
    }
  }

  async function sendDeleteMessage(mailbox: string, folder: string, messageID: number) {
    if(await deleteMessage(mailbox, folder, messageID)) {
      setMessages(prev => prev?.filter(m => !(m.mailboxID === mailbox && m.uid === messageID)) ?? null)
    }
  }

  function setSeen(mailbox: string, messageID: number, seen: boolean) {
    setMessages(prev => prev?.map(m =>
    m.mailboxID === mailbox && m.uid === messageID ? {...m, seen} : m
    ) ?? null)
  }

  async function sendReadMessage(mailbox: string, folder: string, messageID: number) {
    setSeen(mailbox, messageID, true)
    if(!await updateMessage(mailbox, folder, messageID, {action: "read"})) {
      setSeen(mailbox, messageID, false)
    }
  }


  async function sendUnreadMessage(mailbox: string, folder: string, messageID: number) {
    setSeen(mailbox, messageID, false)
    if(!await updateMessage(mailbox, folder, messageID, {action: "unread"})) {
      setSeen(mailbox, messageID, true)
    }
  }

  async function sendMoveMessage(mailbox: string, folder: string, messageID: number, to: string) {
    if(await updateMessage(mailbox, folder, messageID, {action: "move", actionOptions: {to}})) {
      setMessages(prev => prev?.filter(m => !(m.mailboxID === mailbox && m.uid === messageID)) ?? null)
    }
  }

  if (!mailbox || !folder) return <Navigate to="/mail/all" replace />

  return (
  <div>
    <PageHeader
      title={folder}
    />

    <Panel>
      <List
        selectable
        selected={selected}
        onSelectedChange={values => setSelected(values as string[])}
        header={
        <>
          <Select>
            <option>All</option>
            <option>Unread</option>
          </Select>
          <Button icon="mail-open" label="Mark as read" iconType="outline" borderless color={selected.length>0?"white":"#555"} onClick={() => sendBulkUpdate({action: "read"})} />
          <Button icon="mail-unread" label="Mark as unread" iconType="outline" borderless color={selected.length>0?"white":"#555"} onClick={() => sendBulkUpdate({action: "unread"})} />
          <Button icon="trash" label={folder.toLowerCase() === "trash" ? "Delete" : "Move to trash"} iconType="outline" borderless color={selected.length>0?"white":"#555"} onClick={() => sendBulkUpdate({action: folder.toLowerCase() === "trash" ? "delete" : "trash"})}/>
          <Button icon="refresh" label="Refresh" iconType="outline" borderless onClick={() => loadMessages()} />
        </>
        }
      >
        {loading ? (
          <p className="muted">Loading Messages</p>
        ) : messages === null ? (
            <p className="error-text">Messages failed to load</p>
        ):( messages.map(message => (
          <ListItem
            onContextMenu={e => {
              setSelectedMenuMessage({mailbox: message.mailboxID, folder, message: message.uid})
              onContextMenu?.(e)
            }}
            value={message.mailboxID + "-" + message.uid}
            to={`/mail/${message.mailboxID}/${folder}/${message.uid}`}
            title={folder === "Sent"
              ? message.to?.map(a => a.name?.trim() || a.address).join(", ")
              : message.from?.name?.trim() || message.from?.address}
            meta={
              <p className="muted">{toTime(message.date)}</p>
            }
            trailing={<>
              <Button
                icon={message.seen ? "mail-unread" : "mail-open"}
                label={message.seen ? "Mark as unread" : "Mark as read"}
                onClick={() => message.seen ? sendUnreadMessage(message.mailboxID, folder, message.uid) : sendReadMessage(message.mailboxID, folder, message.uid)}
                iconType="outline"
                borderless
              />
              {folder.toLowerCase() === "trash" ? (
                <Button
                icon="trash"
                label="Delete"
                iconType="outline"
                onClick={() => sendDeleteMessage(message.mailboxID, folder, message.uid)}
                borderless
                />
              ) : (
                <Button
                icon="trash"
                label="Move to trash"
                iconType="outline"
                onClick={() => sendTrashMessage(message.mailboxID, folder, message.uid)}
                borderless
                />
              )}
            </>}
            emphasized={!message.seen}
            description={
              <p><strong>{message.subject} • </strong>{message.preview}</p>
            }
          />
        )))}
      </List>
      {menu}
    </Panel>
  </div>
  )
}