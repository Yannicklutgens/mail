import {List, ListItem, PageHeader, TableWrap} from "@jannes64/ui";
import {Navigate, useParams} from "react-router-dom";
import {useEffect, useState} from "react";
import type {Message} from "../models/message.model.ts";
import {getMessages, toTime} from "../services/mailboxUserService.ts";

export default function MailboxFolderPage({all}:{all?: boolean}) {

  const params = useParams<{mailbox: string, folder: string}>()
  const mailbox = all ? "all" : params.mailbox
  const folder = all ? "INBOX" : params.folder

  const [messages, setMessages] = useState<Message[] | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!mailbox || !folder) return
    setLoading(true)
    getMessages(mailbox, folder).then(messages => {
      setMessages(messages)
      setLoading(false)
    })
  }, [mailbox, folder])

  if (!mailbox || !folder) return <Navigate to="/mail/all" replace />

  return (
  <div>
    <PageHeader
      title={folder}
    />
    {loading ? (
    <p className="muted">Loading Messages</p>
    ) :
      messages === null ? (
        <p className="error-text">Messages failed to load</p>
      ):(
        <TableWrap>
          <List>
            {messages.map(message => (
              <ListItem
                to={"/mail/mailbox/folder/" + message.uid}
                title={folder === "Sent" ? message.to?.map(a => a.name || a.address).join(", ") : message.from?.name}
                meta={
                  <div>
                    <p className="muted">{toTime(message.date)}</p>
                    {/*<Button>Delete</Button>*/}
                  </div>
                }
                active={!message.seen}
                description={
                  <p><strong>{message.subject}</strong> Preview coming later</p>
                }
              />

            ))}

          </List>
        </TableWrap>
      )
    }
  </div>
  )
}