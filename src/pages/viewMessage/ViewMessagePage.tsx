import {Avatar, Button, Panel} from "@jannes64/ui";
import {useEffect} from "react";
import {useNavigate, useParams} from "react-router-dom";
import {getFolderSpecialUse, hasNoReadState, useUserMailboxes} from "../../stores/UserMailbox.store.ts";
import {openDraft, openForward, openReply} from "../../stores/Compose.store.ts";
import {updateMessage} from "../../services/mailboxUserService.ts";
import {
  messageKey,
  messagesKey,
  removeCachedMessageDetail,
  updateCachedMessageDetail,
  updateCachedMessages,
  useMessageDetail
} from "../../stores/Messages.store.ts";
import MessageBody from "./MessageBody.tsx";
import {OFFLINE_LABEL, useOnline} from "../../stores/Network.store.ts";
import MessageAttachments from "./MessageAttachments.tsx";

export default function ViewMessagePage() {

  const params = useParams<{mailbox: string, folder: string, messageid: string}>()

  const {mailbox, folder, messageid} = params

  const uid = messageid !== undefined ? Number(messageid) : undefined
  const {message, status, offline} = useMessageDetail(mailbox, folder, uid)
  const online = useOnline()

  const navigate = useNavigate()
  const {mailboxes} = useUserMailboxes()
  const specialUse = getFolderSpecialUse(mailboxes, mailbox, folder)
  const showReadState = !hasNoReadState(specialUse)
  const folderUrl = "/mail/" + mailbox + "/" + encodeURIComponent(folder ?? "")
  const ownAddress = mailboxes.find(m => m.id === mailbox)?.email

  // Reply all only makes sense when someone besides the sender and us got the message
  const replyAllExtra = message ? [...message.to, ...message.cc].filter(a => {
    const address = a.address?.toLowerCase()
    const sender = (message.replyTo?.length ? message.replyTo : message.from ? [message.from] : [])
      .some(s => s.address?.toLowerCase() === address)
    return address && address !== ownAddress?.toLowerCase() && !sender
  }).length : 0

  // drafts open in the compose panel instead (e.g. when the URL is opened directly)
  useEffect(() => {
    if (specialUse !== "\\Drafts" || !message || !mailbox || uid === undefined) return
    openDraft(mailbox, uid, message)
    navigate(folderUrl, {replace: true})
  }, [specialUse, message, mailbox, uid, navigate, folderUrl])

  async function sendUnreadMessage() {
    if (!mailbox || !folder || uid === undefined || !Number.isInteger(uid)) return
    if(await updateMessage(mailbox, folder, uid, {action: "unread"})) {
      updateCachedMessages(messagesKey(mailbox, folder), prev =>
        prev.map(m => m.mailboxID === mailbox && m.uid === uid ? {...m, seen: false} : m))
      navigate(folderUrl)
    }
  }

  function setFlagged(flagged: boolean) {
    if (!mailbox || !folder || uid === undefined) return
    updateCachedMessageDetail(messageKey(mailbox, folder, uid), m => ({...m, flagged}))
    updateCachedMessages(messagesKey(mailbox, folder), prev =>
      prev.map(m => m.mailboxID === mailbox && m.uid === uid ? {...m, flagged} : m))
  }

  async function sendStarMessage(flagged: boolean) {
    if (!mailbox || !folder || uid === undefined || !Number.isInteger(uid)) return
    setFlagged(flagged)
    if(!await updateMessage(mailbox, folder, uid, {action: flagged ? "star" : "unstar"})) {
      setFlagged(!flagged)
    }
  }

  async function sendTrashMessage() {
    if (!mailbox || !folder || uid === undefined || !Number.isInteger(uid)) return
    if(await updateMessage(mailbox, folder, uid, {action: "trash"})) {
      removeCachedMessageDetail(messageKey(mailbox, folder, uid))
      updateCachedMessages(messagesKey(mailbox, folder), prev =>
        prev.filter(m => !(m.mailboxID === mailbox && m.uid === uid)))
      navigate(folderUrl)
    }
  }

  return (<>
    {status === "loading" && !message ? (
    <p>Loading message</p>
    ) : !message ? (
      offline
        ? <p className="muted">This message isn't available offline. Open it once while online to keep a copy.</p>
        : <p>Message error</p>
    ) : (
    <>
      <Panel
        headerStart={
          <>
            <Button icon="arrow-back" label="Back" iconType="outline" borderless onClick={() => navigate(folderUrl)}/>
            {/* offline (Android app): read-only copy from the offline cache */}
            {online && <>
              {showReadState && <Button icon="mail-unread" label="Mark as unread" iconType="outline" borderless onClick={() => sendUnreadMessage()} />}
              <Button
                icon="star"
                iconType={message.flagged ? "solid" : "outline"}
                color={message.flagged ? "warning" : undefined}
                label={message.flagged ? "Remove star" : "Star"}
                borderless
                onClick={() => sendStarMessage(!message.flagged)}
              />
              <Button icon="trash" label="Move to trash" iconType="outline" borderless onClick={() => sendTrashMessage()} />
            </>}
          </>
        }
        footerStart={
        <>
          <Button icon="return-down-back" iconType="outline" disabled={!online} label={online ? undefined : OFFLINE_LABEL} onClick={() => mailbox && openReply(mailbox, message, ownAddress)}>Reply</Button>
          {replyAllExtra > 0 && (
            <Button icon="return-down-back" iconType="outline" disabled={!online} label={online ? undefined : OFFLINE_LABEL} onClick={() => mailbox && openReply(mailbox, message, ownAddress, true)}>Reply all</Button>
          )}
          <Button icon="return-up-forward" iconType="outline" disabled={!online} label={online ? undefined : OFFLINE_LABEL} onClick={() => mailbox && folder && openForward(mailbox, folder, message)}>Forward</Button>
        </>
        }
        bodyTheme="light"
      >
        <h1 className="avatar-indent">{message?.subject}</h1>
        <Avatar
          mainline={message.from?.name?.trim() || message.from?.address}
          subline={"to: " + message.to?.map(a => a.name?.trim() || a.address).join(", ")}
        />
        <div className="avatar-indent" style={{marginTop: 12}}>
          <MessageBody html={message.body.html} text={message.body.text}/>
          {mailbox && folder && uid !== undefined && (
            <MessageAttachments mailbox={mailbox} folder={folder} uid={uid} attachments={message.attachments ?? []}/>
          )}

        </div>
      </Panel>
    </>

    )}
  </>)
}