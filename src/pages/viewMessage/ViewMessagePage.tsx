import {Avatar, Button, Panel} from "@jannes64/ui";
import {useEffect} from "react";
import {useNavigate, useParams} from "react-router-dom";
import {getFolderSpecialUse, hasNoReadState, useUserMailboxes} from "../../stores/UserMailbox.store.ts";
import {openDraft} from "../../stores/Compose.store.ts";
import {updateMessage} from "../../services/mailboxUserService.ts";
import {
  messageKey,
  messagesKey,
  removeCachedMessageDetail,
  updateCachedMessages,
  useMessageDetail
} from "../../stores/Messages.store.ts";
import MessageBody from "./MessageBody.tsx";

export default function ViewMessagePage() {

  const params = useParams<{mailbox: string, folder: string, messageid: string}>()

  const {mailbox, folder, messageid} = params

  const uid = messageid !== undefined ? Number(messageid) : undefined
  const {message, status} = useMessageDetail(mailbox, folder, uid)

  const navigate = useNavigate()
  const {mailboxes} = useUserMailboxes()
  const specialUse = getFolderSpecialUse(mailboxes, mailbox, folder)
  const showReadState = !hasNoReadState(specialUse)

  // drafts open in the compose panel instead (e.g. when the URL is opened directly)
  useEffect(() => {
    if (specialUse !== "\\Drafts" || !message || !mailbox || uid === undefined) return
    openDraft(mailbox, uid, message)
    navigate("/mail/" + mailbox + "/" + folder, {replace: true})
  }, [specialUse, message, mailbox, folder, uid, navigate])

  async function sendUnreadMessage() {
    if (!mailbox || !folder || uid === undefined || !Number.isInteger(uid)) return
    if(await updateMessage(mailbox, folder, uid, {action: "unread"})) {
      updateCachedMessages(messagesKey(mailbox, folder), prev =>
        prev.map(m => m.mailboxID === mailbox && m.uid === uid ? {...m, seen: false} : m))
      navigate("/mail/" + mailbox + "/" + folder)
    }
  }

  async function sendTrashMessage() {
    if (!mailbox || !folder || uid === undefined || !Number.isInteger(uid)) return
    if(await updateMessage(mailbox, folder, uid, {action: "trash"})) {
      removeCachedMessageDetail(messageKey(mailbox, folder, uid))
      updateCachedMessages(messagesKey(mailbox, folder), prev =>
        prev.filter(m => !(m.mailboxID === mailbox && m.uid === uid)))
      navigate("/mail/" + mailbox + "/" + folder)
    }
  }

  return (<>
    {status === "loading" && !message ? (
    <p>Loading message</p>
    ) : !message ? (
      <p>Message error</p>
    ) : (
    <>
      <Panel
        headerStart={
          <>
            <Button icon="arrow-back" label="Back" iconType="outline" borderless onClick={() => navigate("/mail/" + mailbox + "/" + folder)}/>
            {showReadState && <Button icon="mail-unread" label="Mark as unread" iconType="outline" borderless onClick={() => sendUnreadMessage()} />}
            <Button icon="trash" label="Move to trash" iconType="outline" borderless onClick={() => sendTrashMessage()} />
          </>
        }
        footerStart={
        <>
          <Button icon="return-down-back" iconType="outline">Reply</Button>
          <Button icon="return-up-forward" iconType="outline">Forward</Button>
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

        </div>
      </Panel>
    </>

    )}
  </>)
}