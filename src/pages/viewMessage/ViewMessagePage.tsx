import {Button, PageHeader, Panel} from "@jannes64/ui";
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
    <PageHeader title={message?.subject} />
    {loading ? (
    <p>Loading message</p>
    ) : !message ? (
      <p>Message error</p>
    ) : (
    <>
      <Panel
        headerStart={
          <>
            <Button icon="arrow-back" iconType="outline" borderless onClick={() => navigate("/mail/" + mailbox + "/" + folder)}/>
            <Button icon={message.seen ? "mail-unread" : "mail-open"} iconType="outline" borderless />
          </>
        }
        flush
      >
        <MessageBody html={message.body.html} text={message.body.text}/>
      </Panel>
    </>

    )}
  </>)
}