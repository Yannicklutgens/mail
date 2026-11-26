import {Button, Divider, List, ListItem, PageHeader, Panel, SearchInput, Select, useContextMenu} from "@jannes64/ui";
import {Navigate, useParams} from "react-router-dom";
import {useEffect, useMemo, useRef, useState} from "react";
import type {Message, MessageAction} from "../models/message.model.ts";
import {STARRED} from "../models/mailbox.model.ts";
import {
  bulkUpdateMessages, deleteMessage,
  getMessage,
  toListTime,
  toTime,
  updateMessage,
  type MessageView
} from "../services/mailboxUserService.ts";
import {loadMessages, loadMoreMessages, messagesKey, updateCachedMessages, useFolderMessages} from "../stores/Messages.store.ts";
import {getFolderSpecialUse, hasNoReadState, useUserMailboxes} from "../stores/UserMailbox.store.ts";
import {openDraft} from "../stores/Compose.store.ts";
import {buildFolderTree, folderMenuItems} from "../utils/folders.ts";
import "./MailboxFolderPage.css";
import {OFFLINE_LABEL, useOnline} from "../stores/Network.store.ts";

type Filter = "all" | "unread" | "starred"
const SEARCH_DELAY = 400

export default function MailboxFolderPage({all, starred}:{all?: boolean, starred?: boolean}) {

  const params = useParams<{mailbox: string, folder: string}>()
  const {mailboxes} = useUserMailboxes()
  const mailbox = all ? "all" : params.mailbox
  const folder = all ? "INBOX" : starred ? STARRED : params.folder

  // filter dropdown + search bar, both checked on the server over the whole folder.
  // Reset when another folder opens (adjusted during render, so the new folder never loads with the old filter)
  const scope = `${mailbox}/${folder}`
  const [filters, setFilters] = useState<{scope: string, filter: Filter, search: string, query: string}>(
    {scope, filter: "all", search: "", query: ""})
  const [selected, setSelected] = useState<string[]>([])
  if (filters.scope !== scope) {
    setFilters({scope, filter: "all", search: "", query: ""})
    setSelected([])
  }
  const {filter, search, query} = filters

  // search runs a little after the last keystroke
  useEffect(() => {
    const timer = setTimeout(() => setFilters(f => ({...f, query: f.search.trim()})), SEARCH_DELAY)
    return () => clearTimeout(timer)
  }, [search])

  const view = useMemo<MessageView | undefined>(() => filter !== "all" || query
    ? {filter: filter === "all" ? undefined : filter, q: query || undefined}
    : undefined, [filter, query])
  const filtering = view !== undefined

  const {messages, status, hasMore, loadingMore, offline} = useFolderMessages(mailbox, folder, view)
  const loadMoreRef = useRef<HTMLDivElement>(null)

  // the starred view has no count from the server, otherwise: all inboxes sums every INBOX, a folder uses its own count
  const totalMessages = starred ? messages.length : (all ? mailboxes : mailboxes.filter(m => m.id === mailbox))
    .reduce((sum, m) => {
      const f = m.folders.find(f => all ? f.path.toUpperCase() === "INBOX" : f.path === folder)
      return sum + (f?.messages ?? 0)
    }, 0)

  const [selectedMenuMessage, setSelectedMenuMessage] = useState<{mailbox: string, folder: string, message: number} | null>(null)

  const specialUse = starred ? "\\Flagged" : getFolderSpecialUse(mailboxes, mailbox, folder)
  const isSent = specialUse === "\\Sent"
  const isDrafts = specialUse === "\\Drafts"
  const isTrash = specialUse === "\\Trash"
  const isStarred = specialUse === "\\Flagged"
  const showReadState = !hasNoReadState(specialUse)

  // the folder a message really is in: the starred view mixes folders, every other view is one folder
  const folderOf = (m: Message) => m.folder ?? folder ?? ""
  const rowValue = (m: Message) => `${m.mailboxID}:${folderOf(m)}:${m.uid}`
  const isMessage = (m: Message, mailbox: string, folder: string, uid: number) =>
    m.mailboxID === mailbox && folderOf(m) === folder && m.uid === uid

  // "Move to" lists the real folders of the right-clicked message's mailbox (Gmail uses [Gmail]/Trash etc.)
  const menuMessage = selectedMenuMessage
    ? messages.find(m => isMessage(m, selectedMenuMessage.mailbox, selectedMenuMessage.folder, selectedMenuMessage.message))
    : undefined
  // as a tree like the sidebar: folders with subfolders open a submenu
  const moveTargets = folderMenuItems(
    buildFolderTree(mailboxes.find(m => m.id === selectedMenuMessage?.mailbox)?.folders ?? []),
    selectedMenuMessage?.folder,
    to => menuMessage && sendMoveMessage(menuMessage.mailboxID, folderOf(menuMessage), menuMessage.uid, to)
  )

  // Android app without a connection: the list comes from the offline cache and can't be changed
  const online = useOnline()

  const { onContextMenu, menu } = useContextMenu(!online ? [] : [
    ...(showReadState ? [{ label: "Mark as read", icon: "mail-open", onSelect: () => menuMessage && sendReadMessage(menuMessage.mailboxID, folderOf(menuMessage), menuMessage.uid) }] : []),
    { label: menuMessage?.flagged ? "Remove star" : "Star", icon: "star", onSelect: () => menuMessage && sendStarMessage(menuMessage.mailboxID, folderOf(menuMessage), menuMessage.uid, !menuMessage.flagged) },
    { label: "Move to", icon: "folder", items: moveTargets },
    "divider",
    { label: "Move to trash", icon: "trash", danger: true, onSelect: () => menuMessage && sendTrashMessage(menuMessage.mailboxID, folderOf(menuMessage), menuMessage.uid) },
  ]);

  function updateMessages(fn: (m: Message[]) => Message[]) {
    if (!mailbox || !folder) return
    updateCachedMessages(messagesKey(mailbox, folder), fn)
  }

  function removeMessage(mailbox: string, folder: string, messageID: number) {
    updateMessages(prev => prev?.filter(m => !isMessage(m, mailbox, folder, messageID)) ?? null)
  }

  function refresh() {
    if (mailbox && folder) loadMessages(mailbox, folder, view)
  }

  async function sendBulkUpdate(action: MessageAction) {
    if (!mailbox || !folder) return

    // group the selection per folder, then per mailbox; only the starred view has more than one folder
    const byFolder = new Map<string, {mailbox: string, ids: number[]}[]>()
    for (const m of messages) {
      if (!selected.includes(rowValue(m))) continue
      const groups = byFolder.get(folderOf(m)) ?? []
      const group = groups.find(g => g.mailbox === m.mailboxID)
      if (group) group.ids.push(m.uid)
      else groups.push({mailbox: m.mailboxID, ids: [m.uid]})
      byFolder.set(folderOf(m), groups)
    }
    if (byFolder.size === 0) return

    const results = await Promise.all([...byFolder].map(([f, groups]) => bulkUpdateMessages(f, groups, action)))
    if (results.some(Boolean)) {
      setSelected([])
      refresh()
    }
  }

  async function sendTrashMessage(mailbox: string, folder: string, messageID: number) {
    if(await updateMessage(mailbox, folder, messageID, {action: "trash"})) {
      removeMessage(mailbox, folder, messageID)
    }
  }

  async function sendDeleteMessage(mailbox: string, folder: string, messageID: number) {
    if(await deleteMessage(mailbox, folder, messageID)) {
      removeMessage(mailbox, folder, messageID)
    }
  }

  function setSeen(mailbox: string, folder: string, messageID: number, seen: boolean) {
    updateMessages(prev => prev?.map(m => isMessage(m, mailbox, folder, messageID) ? {...m, seen} : m) ?? null)
  }

  async function sendReadMessage(mailbox: string, folder: string, messageID: number) {
    setSeen(mailbox, folder, messageID, true)
    if(!await updateMessage(mailbox, folder, messageID, {action: "read"})) {
      setSeen(mailbox, folder, messageID, false)
    }
  }

  async function sendUnreadMessage(mailbox: string, folder: string, messageID: number) {
    setSeen(mailbox, folder, messageID, false)
    if(!await updateMessage(mailbox, folder, messageID, {action: "unread"})) {
      setSeen(mailbox, folder, messageID, true)
    }
  }

  function setFlagged(mailbox: string, folder: string, messageID: number, flagged: boolean) {
    updateMessages(prev => prev?.map(m => isMessage(m, mailbox, folder, messageID) ? {...m, flagged} : m) ?? null)
  }

  async function sendStarMessage(mailbox: string, folder: string, messageID: number, flagged: boolean) {
    setFlagged(mailbox, folder, messageID, flagged)
    if(!await updateMessage(mailbox, folder, messageID, {action: flagged ? "star" : "unstar"})) {
      setFlagged(mailbox, folder, messageID, !flagged)
    } else if (isStarred && !flagged) {
      // the starred view only holds starred messages
      removeMessage(mailbox, folder, messageID)
    }
  }

  async function sendOpenDraft(mailboxID: string, folder: string, uid: number) {
    const draft = await getMessage(mailboxID, folder, uid)
    if (draft) openDraft(mailboxID, uid, draft)
  }

  async function sendMoveMessage(mailbox: string, folder: string, messageID: number, to: string) {
    if(await updateMessage(mailbox, folder, messageID, {action: "move", actionOptions: {to}})) {
      // a moved starred message stays starred, so it stays in the starred view (under its new folder after a refresh)
      if (isStarred) refresh()
      else removeMessage(mailbox, folder, messageID)
    }
  }

  useEffect(() => {
    if(!loadMoreRef.current || !mailbox || !folder || !hasMore) return

    // the list scrolls inside the panel body, not the page: observe against that so the margin applies.
    // recreated after every load/list change: a new observer reports right away, so a sentinel that is
    // still in view (short page, joined refresh job) keeps loading instead of waiting for a scroll
    const observer = new IntersectionObserver(entries => {
      if(entries[0].isIntersecting) loadMoreMessages(mailbox, folder, view)
    }, {root: loadMoreRef.current.closest(".panel-body"), rootMargin: "0px 0px 400px 0px"})

    observer.observe(loadMoreRef.current)
    return () => observer.disconnect()
  }, [mailbox, folder, hasMore, status, view, loadingMore, messages])

  if (!mailbox || !folder) return <Navigate to="/mail/all" replace />

  return (
  <div>
    <PageHeader
      title={starred ? "Starred" : folder}
      actions={
        <SearchInput
          placeholder={`Search in ${starred ? "Starred" : all ? "all inboxes" : folder}`}
          aria-label="Search messages"
          value={search}
          onChange={e => setFilters(f => ({...f, search: e.target.value}))}
          onClear={() => setFilters(f => ({...f, search: "", query: ""}))}
        />
      }
    />

    <Panel scroll="panel">
      <List
        selectable
        hideTrailingOnMobile
        selected={selected}
        onSelectedChange={values => setSelected(values as string[])}
        header={
        <>
          <Select value={filter} onChange={e => setFilters(f => ({...f, filter: e.target.value as Filter}))} aria-label="Filter messages">
            <option value="all">All</option>
            {showReadState && <option value="unread">Unread</option>}
            {!isStarred && <option value="starred">Starred</option>}
          </Select>
          {/* on mobile only shown once something is selected, see MailboxFolderPage.css */}
          {online && <span className={"folder-bulk" + (selected.length > 0 ? " has-selection" : "")}>
            {showReadState && <>
              <Button icon="mail-open" label="Mark as read" iconType="outline" borderless color={selected.length>0?"white":"#555"} onClick={() => sendBulkUpdate({action: "read"})} />
              <Button icon="mail-unread" label="Mark as unread" iconType="outline" borderless color={selected.length>0?"white":"#555"} onClick={() => sendBulkUpdate({action: "unread"})} />
            </>}
            <Button icon="star" label="Star" iconType="outline" borderless color={selected.length>0?"white":"#555"} onClick={() => sendBulkUpdate({action: "star"})} />
            <Button icon="trash" label={isTrash ? "Delete" : "Move to trash"} iconType="outline" borderless color={selected.length>0?"white":"#555"} onClick={() => sendBulkUpdate({action: isTrash ? "delete" : "trash"})}/>
          </span>}
          <Button icon="refresh" label={online ? "Refresh" : OFFLINE_LABEL} iconType="outline" borderless disabled={!online} onClick={() => refresh()} />
          <Divider orientation="vertical" className="folder-count-divider" />
          <p className="folder-count">{filtering ? `${messages.length}${hasMore ? "+" : ""} results` : `${messages.length} / ${totalMessages}`}</p>
        </>
        }
      >
        {status === "loading" ? (
          <p className="muted">Loading Messages</p>
        ) : status === "error" ? (
            <p className={offline ? "muted" : "error-text"}>{offline ? "This folder isn't available offline" : "Messages failed to load"}</p>
        ) : messages.length === 0 ? (
            <p className="muted">{filtering ? "No messages match" : "No messages"}</p>
        ) : ( messages.map(message => {
          const messageFolder = folderOf(message)
          // drafts open in the compose panel; in the starred view that depends on the message's own folder
          const isDraft = isDrafts || getFolderSpecialUse(mailboxes, message.mailboxID, messageFolder) === "\\Drafts"
          return (
          <ListItem
            key={rowValue(message)}
            leading={
              <Button
                icon="star"
                iconType={message.flagged ? "solid" : "outline"}
                color={message.flagged ? "warning" : "muted"}
                label={!online ? OFFLINE_LABEL : message.flagged ? "Remove star" : "Star"}
                borderless
                disabled={!online}
                onClick={e => {
                  // the row is a link, don't open the message
                  e.preventDefault()
                  e.stopPropagation()
                  sendStarMessage(message.mailboxID, messageFolder, message.uid, !message.flagged)
                }}
              />
            }
            onContextMenu={e => {
              setSelectedMenuMessage({mailbox: message.mailboxID, folder: messageFolder, message: message.uid})
              onContextMenu?.(e)
            }}
            value={rowValue(message)}
            to={isDraft ? undefined : `/mail/${message.mailboxID}/${encodeURIComponent(messageFolder)}/${message.uid}`}
            onClick={isDraft ? () => sendOpenDraft(message.mailboxID, messageFolder, message.uid) : undefined}
            title={isSent || isDraft
              ? message.to?.map(a => a.name?.trim() || a.address).join(", ")
              : message.from?.name?.trim() || message.from?.address}
            meta={
              <p className="muted" title={toTime(message.date)}>{toListTime(message.date)}</p>
            }
            trailing={online && <>
              {showReadState && (
                <Button
                  icon={message.seen ? "mail-unread" : "mail-open"}
                  label={message.seen ? "Mark as unread" : "Mark as read"}
                  onClick={() => message.seen ? sendUnreadMessage(message.mailboxID, messageFolder, message.uid) : sendReadMessage(message.mailboxID, messageFolder, message.uid)}
                  iconType="outline"
                  borderless
                />
              )}
              {isTrash ? (
                <Button
                icon="trash"
                label="Delete"
                variant="danger"
                iconType="outline"
                onClick={() => sendDeleteMessage(message.mailboxID, messageFolder, message.uid)}
                borderless
                />
              ) : (
                <Button
                icon="trash"
                label="Move to trash"
                variant="danger"
                iconType="outline"
                onClick={() => sendTrashMessage(message.mailboxID, messageFolder, message.uid)}
                borderless
                />
              )}
            </>}
            emphasized={showReadState && !message.seen}
            description={
              // one line on desktop ("subject • preview"), two lines on mobile, see MailboxFolderPage.css
              <p className="msg-lines">
                <span className="msg-subject">{message.subject}</span>
                {message.preview && <span className="msg-preview">{message.preview}</span>}
              </p>
            }
          />
          )
        }))}
      </List>
      {status === "loaded" && hasMore && (
        <div ref={loadMoreRef} style={{minHeight: 1}}>
          {loadingMore && <p className="muted">Loading more messages</p>}
        </div>
      )}
      {menu}
    </Panel>
  </div>
  )
}
