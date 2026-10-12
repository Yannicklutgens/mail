import {Button, List, ListItem, PageHeader, Select, TableWrap} from "@jannes64/ui";
import {Navigate, useParams} from "react-router-dom";
import {useEffect, useState} from "react";
import type {Message} from "../models/message.model.ts";
import {getMessages, toTime} from "../services/mailboxUserService.ts";

export default function MailboxFolderPage({all}:{all?: boolean}) {

  const params = useParams<{mailbox: string, folder: string}>()
  const mailbox = all ? "all" : params.mailbox
  const folder = all ? "INBOX" : params.folder

  const [messages, setMessages] = useState<Message[] | null>(null)
  const [selected, setSelected] = useState<string[]>([])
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
              <Button icon="mail-open" iconType="outline" borderless color={selected.length>0?"white":"#555"} />
              <Button icon="trash" iconType="outline" borderless color={selected.length>0?"white":"#555"} />
            </>
            }
          >
            {messages.map(message => (
              <ListItem
                value={message.mailboxID + "-" + message.uid}
                to={`/mail/${message.mailboxID}/${folder}/${message.uid}`}
                title={folder === "Sent"
                  ? message.to?.map(a => a.name?.trim() || a.address).join(", ")
                  : message.from?.name?.trim() || message.from?.address}
                meta={
                  <p className="muted">{toTime(message.date)}</p>
                }
                trailing={<>
                  <Button icon="trash" iconType="outline" borderless />
                </>}
                emphasized={!message.seen}
                description={
                  <p><strong>{message.subject} • </strong>{message.preview}</p>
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