import {Button, Divider, List, ListItem, PageHeader, Panel, Select, useContextMenu} from "@jannes64/ui";
import {Navigate, useParams} from "react-router-dom";
import {useEffect, useRef, useState} from "react";
import type {Message, MessageAction} from "../models/message.model.ts";
import {
  bulkUpdateMessages, deleteMessage,
  getMessage,
  toTime,
  updateMessage
} from "../services/mailboxUserService.ts";
import {loadMessages, loadMoreMessages, messagesKey, updateCachedMessages, useFolderMessages} from "../stores/Messages.store.ts";
import {getFolderSpecialUse, hasNoReadState, useUserMailboxes} from "../stores/UserMailbox.store.ts";
import {openDraft} from "../stores/Compose.store.ts";

export default function MailboxFolderPage({all}:{all?: boolean}) {

  const params = useParams<{mailbox: string, folder: string}>()
  const {mailboxes} = useUserMailboxes()
  const mailbox = all ? "all" : params.mailbox
  const folder = all ? "INBOX" : params.folder

  const [totalMessages, setTotalMessages] = useState(0)


  const {messages, status, hasMore, loadingMore} = useFolderMessages(mailbox, folder)
  const [selected, setSelected] = useState<string[]>([])
  const loadMoreRef = useRef<HTMLDivElement>(null)

  const [selectedMenuMessage, setSelectedMenuMessage] = useState<{mailbox: string, folder: string, message: number} | null>(null)

  const specialUse = getFolderSpecialUse(mailboxes, mailbox, folder)
  const isSent = specialUse === "\\Sent"
  const isDrafts = specialUse === "\\Drafts"
  const showReadState = !hasNoReadState(specialUse)

  const { onContextMenu, menu } = useContextMenu([
    ...(showReadState ? [{ label: "Mark as read", icon: "mail-open", onSelect: () => sendReadMessage(selectedMenuMessage?.mailbox || "", selectedMenuMessage?.folder || "", selectedMenuMessage?.message || -1) }] : []),
    { label: "Move to", icon: "folder", items: ["Drafts","Sent","Junk","Trash","INBOX"].map((e) => ({ label: e, onSelect: () => sendMoveMessage(selectedMenuMessage?.mailbox || "", selectedMenuMessage?.folder || "", selectedMenuMessage?.message || -1, e) })) },
    "divider",
    { label: "Move to trash", icon: "trash", danger: true, onSelect: () => sendTrashMessage(selectedMenuMessage?.mailbox || "", selectedMenuMessage?.folder || "", selectedMenuMessage?.message || -1) },
  ]);

  function updateMessages(fn: (m: Message[]) => Message[]) {
    if (!mailbox || !folder) return
    updateCachedMessages(messagesKey(mailbox, folder), fn)
  }

  function refresh() {
    if (mailbox && folder) loadMessages(mailbox, folder)
  }


  async function sendBulkUpdate(action: MessageAction) {
    if (!mailbox || !folder) return

    const selectedMessages:{mailbox: string, ids: number[]}[] = []

    selected.map(m => {
      const mailboxid = m.slice(0,36)
      const messageid = Number(m.slice(37,m.length))

      if(!selectedMessages[selectedMessages.findIndex(mailbox => mailbox.mailbox === mailboxid)]) {
        selectedMessages.push({mailbox: mailboxid, ids: [messageid]})
      } else {
        selectedMessages[selectedMessages.findIndex(mailbox => mailbox.mailbox === mailboxid)].ids.push(messageid)
      }
    })

    if(await bulkUpdateMessages(folder, selectedMessages, action)) {
      refresh()
    }
  }

  async function sendTrashMessage(mailbox: string, folder: string, messageID: number) {
    if(await updateMessage(mailbox, folder, messageID, {action: "trash"})) {
      updateMessages(prev => prev?.filter(m => !(m.mailboxID === mailbox && m.uid === messageID)) ?? null)
    }
  }

  async function sendDeleteMessage(mailbox: string, folder: string, messageID: number) {
    if(await deleteMessage(mailbox, folder, messageID)) {
      updateMessages(prev => prev?.filter(m => !(m.mailboxID === mailbox && m.uid === messageID)) ?? null)
    }
  }

  function setSeen(mailbox: string, messageID: number, seen: boolean) {
    updateMessages(prev => prev?.map(m =>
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

  async function sendOpenDraft(mailboxID: string, uid: number) {
    if (!folder) return
    const draft = await getMessage(mailboxID, folder, uid)
    if (draft) openDraft(mailboxID, uid, draft)
  }

  async function sendMoveMessage(mailbox: string, folder: string, messageID: number, to: string) {
    if(await updateMessage(mailbox, folder, messageID, {action: "move", actionOptions: {to}})) {
      updateMessages(prev => prev?.filter(m => !(m.mailboxID === mailbox && m.uid === messageID)) ?? null)
    }
  }

  useEffect(() => {
    const selectedMailbox = mailboxes[mailboxes.findIndex(m => m.id === mailbox)]
    if(!selectedMailbox) return

    const selectedFolder = selectedMailbox.folders[selectedMailbox.folders.findIndex(f => f.name === folder)]
    if(!selectedFolder) return

    setTotalMessages(selectedFolder.messages)
  }, [mailboxes, mailbox, folder])

  useEffect(() => {
    if(!loadMoreRef.current || !mailbox || !folder || !hasMore) return

    const observer = new IntersectionObserver(entries => {
      if(entries[0].isIntersecting) loadMoreMessages(mailbox, folder)
    }, {rootMargin: "200px"})

    observer.observe(loadMoreRef.current)
    return () => observer.disconnect()
  }, [mailbox, folder, hasMore, status])

  if (!mailbox || !folder) return <Navigate to="/mail/all" replace />

  return (
  <div>
    <PageHeader
      title={folder}
    />

    <Panel scroll="panel">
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
          {showReadState && <>
            <Button icon="mail-open" label="Mark as read" iconType="outline" borderless color={selected.length>0?"white":"#555"} onClick={() => sendBulkUpdate({action: "read"})} />
            <Button icon="mail-unread" label="Mark as unread" iconType="outline" borderless color={selected.length>0?"white":"#555"} onClick={() => sendBulkUpdate({action: "unread"})} />
          </>}
          <Button icon="trash" label={folder.toLowerCase() === "trash" ? "Delete" : "Move to trash"} iconType="outline" borderless color={selected.length>0?"white":"#555"} onClick={() => sendBulkUpdate({action: folder.toLowerCase() === "trash" ? "delete" : "trash"})}/>
          <Button icon="refresh" label="Refresh" iconType="outline" borderless onClick={() => refresh()} />
          <Divider orientation="vertical" />
          <p>{messages.length} / {totalMessages}</p>
        </>
        }
      >
        {status === "loading" ? (
          <p className="muted">Loading Messages</p>
        ) : status === "error" ? (
            <p className="error-text">Messages failed to load</p>
        ):( messages.map(message => (
          <ListItem
            onContextMenu={e => {
              setSelectedMenuMessage({mailbox: message.mailboxID, folder, message: message.uid})
              onContextMenu?.(e)
            }}
            value={message.mailboxID + "-" + message.uid}
            to={isDrafts ? undefined : `/mail/${message.mailboxID}/${folder}/${message.uid}`}
            onClick={isDrafts ? () => sendOpenDraft(message.mailboxID, message.uid) : undefined}
            title={isSent || isDrafts
              ? message.to?.map(a => a.name?.trim() || a.address).join(", ")
              : message.from?.name?.trim() || message.from?.address}
            meta={
              <p className="muted">{toTime(message.date)}</p>
            }
            trailing={<>
              {showReadState && (
                <Button
                  icon={message.seen ? "mail-unread" : "mail-open"}
                  label={message.seen ? "Mark as unread" : "Mark as read"}
                  onClick={() => message.seen ? sendUnreadMessage(message.mailboxID, folder, message.uid) : sendReadMessage(message.mailboxID, folder, message.uid)}
                  iconType="outline"
                  borderless
                />
              )}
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
            emphasized={showReadState && !message.seen}
            description={
              <p><strong>{message.subject} • </strong>{message.preview}</p>
            }
          />
        )))}
      </List>
      {status === "loaded" && hasMore && (
        <div ref={loadMoreRef}>
          {loadingMore && <p className="muted">Loading more messages</p>}
        </div>
      )}
      {menu}
    </Panel>
  </div>
  )
}