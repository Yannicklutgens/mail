import {Avatar, Button, Panel} from "@jannes64/ui";
import {useNavigate, useParams} from "react-router-dom";
import {useEffect, useState} from "react";
import {getMessage} from "../../services/mailboxUserService.ts";
import type {MessageDetail} from "../../models/message.model.ts";
import MessageBody from "./MessageBody.tsx";

export default function ViewMessagePage() {

  const params = useParams<{mailbox: string, folder: string, messageid: string}>()

  const {mailbox, folder, messageid} = params

  const [message, setMessage] = useState<MessageDetail | null>(null)
  const [loading, setLoading] = useState(true)

  const navigate = useNavigate()

  useEffect(() => {
    if (!mailbox || !folder || ! messageid) {
      return
    }
    if(isNaN(parseInt(messageid))) {
      return;
    }

    setLoading(true)
    getMessage(mailbox, folder, parseInt(messageid)).then(message => {
      console.log(message)
      setMessage(message)
      setLoading(false)
    })
  }, [mailbox, folder])

  return (<>
    {loading ? (
    <p>Loading message</p>
    ) : !message ? (
      <p>Message error</p>
    ) : (
    <>
      <Panel
        headerStart={
          <>
            <Button icon="arrow-back" label="Back" iconType="outline" borderless onClick={() => navigate("/mail/" + mailbox + "/" + folder)}/>
            <Button icon={message.seen ? "mail-unread" : "mail-open"} label={message.seen ? "Mark as unread" : "Mark as read"} iconType="outline" borderless />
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