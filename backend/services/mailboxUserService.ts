import {getConnection} from "../db/database";
import {mailserver} from "../mailserver/api";
import {randomUUID, UUID} from "node:crypto";
import {decrypt, encrypt} from "../utils/hash";
import {simpleParser, Source} from "mailparser";
import {MailboxRecord} from "../models/mailbox.model";
import {ImapFlow} from "imapflow";
import {env} from "../config/env";
import {Message, MessageDetail} from "../models/message.model";
import {Folder} from "../models/folder.model";
import {MessageAction} from "../utils/messageActions";
import {createTransport} from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";
import {DraftContent, OutgoingMessage} from "../models/message.model";

export async function loginMailbox(email: string, password: string, userid: UUID) {
  const client = getClientFromCredentials(email, password)
  try {
    await client.connect()
    const connection = getConnection();
    await connection.query("INSERT INTO mailbox (id, user_id, email, password_cipher) VALUES (:id, :user_id, :email, :password_cipher)", {
      id: randomUUID(),
      user_id: userid,
      email: email,
      password_cipher: encrypt(password)
    })
    return true
  } catch (e: any) {
    if (e.authenticationFailed) return false
    console.log(e)
    return false
  } finally {
    await client.logout().catch(() => {})
  }

}

export async function logoutMailbox(email: string, userid: UUID) {
  try {
    const connection = getConnection();
    await connection.query("DELETE FROM mailbox WHERE email = :email AND user_id = :user_id", {
      user_id: userid,
      email: email
    })
    return true
  } catch(err) {
    console.log(err);
    return false
  }
}

export async function getMessages(mailboxid: string, userid: string, folder: string, offset: number, limit: number) {
  try {
    const connection = getConnection()
    const rows: MailboxRecord[] = await connection.query("SELECT * FROM mailbox WHERE id = :mailboxid AND user_id = :userid", {
      userid,
      mailboxid
    })
    if(rows.length > 0) {

      const mailboxRecord = rows[0];
      const client = getClientFromMailbox(mailboxRecord)

      await client.connect()
      const lock = await client.getMailboxLock(folder)
      try {
        const messages: Message[] = [];

        const total = client.mailbox ? client.mailbox.exists : 0;
        const end = total - offset;
        if (end > 0) {
          const from = Math.max(1, end - limit + 1);
          for await (const msg of client.fetch(`${from}:${end}`, {uid: true, envelope: true, flags: true, source: { start: 0, maxLength: 8192 }, })) {
            messages.push({
              uid: msg.uid,
              subject: msg.envelope?.subject,
              preview: await getPreview(msg.source),
              from: msg.envelope?.from?.[0],
              to: msg.envelope?.to ?? [],
              date: msg.envelope?.date,
              seen: msg.flags?.has("\\Seen") ?? false,
              mailboxID: mailboxid
            });
          }
        }
        return messages.reverse();
      } finally {
        lock.release();
        await client.logout().catch(() => {})
      }
    } else {
      return null;
    }
  } catch (error) {
    console.log(error)
    return null;
  }
}

export async function getMailboxes(userid: string) {
  try {
    const connection = getConnection()
    const rows:MailboxRecord[] = await connection.query("SELECT * FROM mailbox WHERE user_id = :userid", {
      userid
    })
    return rows;
  } catch (error) {
    console.log(error)
    return null
  }
}

export async function getFolders(userid: string, mailboxid: string) {
  const mailboxes = await getMailboxes(userid)
  if(!mailboxes) {
    return null;
  }

  const mailbox = mailboxes.filter(mailbox => mailbox.id === mailboxid)[0]
  const client = getClientFromMailbox(mailbox)

  try {

    await client.connect()

    const folderList = await client.list({ statusQuery: { messages: true, unseen: true } })
    const folders: Folder[] = []

    folderList.map(folder => folders.push({
      path: folder.path,
      name: folder.name,
      specialUse: folder.specialUse,
      parentPath: folder.parentPath,
      selectable: !folder.flags.has("\\Noselect") && !folder.flags.has("\\NonExistent"),
      messages: folder.status?.messages ?? 0,
      unseen: folder.status?.unseen ?? 0,
    }))

    return folders
  } finally {
    await client.logout().catch(() => {})
  }

}

export async function getAllMessages(userid: string, offset: number, limit: number) {
  const mailboxes = await getMailboxes(userid)

  if(!mailboxes) {
    return null
  }

  const messages: Message[] = []

  for(let i = 0; i<mailboxes.length; i++) {
    const inboxMessages = await getMessages(mailboxes[i].id, userid, "inbox", 0, offset + limit) ?? []
    messages.push(...inboxMessages)
  }

  messages.sort((a,b) => toTime(b.date) - toTime(a.date))
  return messages.slice(offset, offset + limit)
}

export async function getMessage(userid: string, mailbox: string, folder: string, messageID: number) {
  try {
    const connection = getConnection()
    const rows: MailboxRecord[] = await connection.query("SELECT * FROM mailbox WHERE id = :mailbox AND user_id = :userid", {
      userid,
      mailbox
    })
    if(rows.length > 0) {

      const mailboxRecord = rows[0];
      const client = getClientFromMailbox(mailboxRecord)

      await client.connect()
      const lock = await client.getMailboxLock(folder)
      try {

        const msg = await client.fetchOne(
          String(messageID),
          {uid: true, envelope: true, flags: true, source: true},
          {uid: true}
        )

        if(!msg) {
          return null
        }

        if(!msg.source) {
          return null;
        }

        const parsed = await simpleParser(msg.source)

        const message: MessageDetail = {
          uid: msg.uid,
          subject: msg.envelope?.subject,
          preview: await getPreview(msg.source),
          from: msg.envelope?.from?.[0],
          to: msg.envelope?.to ?? [],
          date: msg.envelope?.date,
          seen: msg.flags?.has("\\Seen") ?? false,
          mailboxID: mailbox,
          body: {
            text: parsed.text,
            html: parsed.html
          },
          cc: msg.envelope?.cc ?? [],
          bcc: msg.envelope?.bcc ?? [],
          attachments: parsed.attachments
        }
        return message;
      } finally {
        lock.release();
        await client.logout().catch(() => {})
      }
    } else {
      return null;
    }
  } catch (error) {
    console.log(error)
    return null;
  }
}


export async function updateMessage(userid: string, mailbox: string, folder: string, messageID: number, action: MessageAction) {
  try {
    const connection = getConnection()
    const rows: MailboxRecord[] = await connection.query("SELECT * FROM mailbox WHERE id = :mailbox AND user_id = :userid", {
      userid,
      mailbox
    })
    if(rows.length > 0) {

      const mailboxRecord = rows[0];
      const client = getClientFromMailbox(mailboxRecord)

      await client.connect()
      const lock = await client.getMailboxLock(folder)
      try {
        switch (action.action) {
          case "trash":
            await client.messageMove(messageID, "Trash", {uid: true})
            break
          case "read":
            await client.messageFlagsAdd(messageID, ["\\Seen"], {uid: true})
            break;
          case "unread":
            await client.messageFlagsRemove(messageID, ["\\Seen"], {uid: true})
            break;
          case "delete":
            await client.messageDelete(messageID, {uid: true})
            break
          case "move":
            const folders = await client.list()

            if(folders.find(folder => folder.path === action.actionOptions.to)) {
              await client.messageMove(messageID, action.actionOptions.to, {uid: true})
            } else {
              return null
            }
            break
        }
      } finally {
        lock.release();
        await client.logout().catch(() => {})
      }
      return true;
    } else {
      return null;
    }
  } catch (error) {
    console.log(error)
    return null;
  }
}

export async function bulkUpdateMessages(userid: string, folder: string, messages: {mailbox: string, ids: number[]}[], action: MessageAction) {

  if(messages.length === 0) return true;

  try {
    const connection = getConnection()
    const rows: MailboxRecord[] = await connection.query("SELECT * FROM mailbox WHERE id IN (:mailboxes) AND user_id = :userid", {
      userid,
      mailboxes: messages.map(m => m.mailbox)
    })
    if(rows.length > 0) {
      for(let i = 0; i<messages.length; i++) {
        const mailboxRecord = rows[rows.findIndex(record => record.id === messages[i].mailbox)];

        if(!mailboxRecord) return null;

        const client = getClientFromMailbox(mailboxRecord)

        await client.connect()
        const lock = await client.getMailboxLock(folder)
        try {
          switch (action.action) {
            case "delete":
              await client.messageDelete([messages[i].ids].flat().join(","), {uid: true})
              break
            case "read":
              await client.messageFlagsAdd([messages[i].ids].flat().join(","), ["\\Seen"], {uid: true})
              break;
            case "unread":
              await client.messageFlagsRemove([messages[i].ids].flat().join(","), ["\\Seen"], {uid: true})
              break;
            case "trash":
              await client.messageMove([messages[i].ids].flat().join(","), "Trash", {uid: true})
              break
            case "move": {
              if (messages.length > 1) return null;
              const folders = await client.list()
              if (folders.find(folder => folder.path === action.actionOptions.to)) {
                await client.messageMove(messages[i].ids, action.actionOptions.to, {uid: true})
              } else {
                return null;
              }
              break
            }
          }
        } finally {
          lock.release();
          await client.logout().catch(() => {})
        }

      }
    } else {
      return null;
    }
  } catch (error) {
    console.log(error)
    return null;
  }

  return true;
}

export async function sendMessage(userid: string, mailbox: string, message: OutgoingMessage, draftUid?: number) {
  try {
    const connection = getConnection()
    const rows: MailboxRecord[] = await connection.query("SELECT * FROM mailbox WHERE id = :mailbox AND user_id = :userid", {
      userid,
      mailbox
    })
    if(rows.length > 0) {

      const mailboxRecord = rows[0];
      const raw = await buildRaw(mailboxRecord.email, message, false)

      const transporter = getTransportFromMailbox(mailboxRecord)
      await transporter.sendMail({
        envelope: {
          from: mailboxRecord.email,
          to: [...message.to, ...(message.cc ?? []), ...(message.bcc ?? [])]
        },
        raw
      })

      // the mail is out at this point, so a failed copy to Sent or draft cleanup shouldn't fail the request
      const client = getClientFromMailbox(mailboxRecord)
      try {
        await client.connect()
        const sentPath = await findSpecialFolder(client, "\\Sent", "Sent")
        await client.append(sentPath, raw, ["\\Seen"])

        if(draftUid) {
          const draftsPath = await findSpecialFolder(client, "\\Drafts", "Drafts")
          const lock = await client.getMailboxLock(draftsPath)
          try {
            await client.messageDelete(String(draftUid), {uid: true})
          } finally {
            lock.release()
          }
        }
      } catch (error) {
        console.log(error)
      } finally {
        await client.logout().catch(() => {})
      }
      return true;
    } else {
      return null;
    }
  } catch (error) {
    console.log(error)
    return null;
  }
}

export async function saveDraft(userid: string, mailbox: string, draft: DraftContent, draftUid?: number) {
  try {
    const connection = getConnection()
    const rows: MailboxRecord[] = await connection.query("SELECT * FROM mailbox WHERE id = :mailbox AND user_id = :userid", {
      userid,
      mailbox
    })
    if(rows.length > 0) {

      const mailboxRecord = rows[0];
      const raw = await buildRaw(mailboxRecord.email, draft, true)
      const client = getClientFromMailbox(mailboxRecord)

      await client.connect()
      try {
        const draftsPath = await findSpecialFolder(client, "\\Drafts", "Drafts")
        const result = await client.append(draftsPath, raw, ["\\Draft", "\\Seen"])

        // replace the previous version of this draft
        if(draftUid) {
          const lock = await client.getMailboxLock(draftsPath)
          try {
            await client.messageDelete(String(draftUid), {uid: true})
          } finally {
            lock.release()
          }
        }

        if(!result || !result.uid) {
          console.log("Draft saved but server did not return a uid (no UIDPLUS?)")
          return null
        }
        return result.uid
      } finally {
        await client.logout().catch(() => {})
      }
    } else {
      return null;
    }
  } catch (error) {
    console.log(error)
    return null;
  }
}

export async function deleteDraft(userid: string, mailbox: string, draftUid: number) {
  try {
    const connection = getConnection()
    const rows: MailboxRecord[] = await connection.query("SELECT * FROM mailbox WHERE id = :mailbox AND user_id = :userid", {
      userid,
      mailbox
    })
    if(rows.length > 0) {

      const mailboxRecord = rows[0];
      const client = getClientFromMailbox(mailboxRecord)

      await client.connect()
      try {
        const draftsPath = await findSpecialFolder(client, "\\Drafts", "Drafts")
        const lock = await client.getMailboxLock(draftsPath)
        try {
          await client.messageDelete(String(draftUid), {uid: true})
        } finally {
          lock.release()
        }
      } finally {
        await client.logout().catch(() => {})
      }
      return true;
    } else {
      return null;
    }
  } catch (error) {
    console.log(error)
    return null;
  }
}

async function buildRaw(from: string, message: DraftContent, isDraft: boolean) {
  const node = new MailComposer({
    from,
    to: message.to,
    cc: message.cc,
    bcc: message.bcc,
    subject: message.subject,
    text: message.text
  }).compile()
  // drafts keep the Bcc header so it is still there when the draft is opened again
  node.keepBcc = isDraft
  return node.build()
}

async function findSpecialFolder(client: ImapFlow, specialUse: string, fallback: string) {
  const folders = await client.list()
  return folders.find(folder => folder.specialUse === specialUse)?.path ?? fallback
}

function getTransportFromMailbox(mailbox: MailboxRecord) {
  return createTransport({
    host: env.mail.smtp.host,
    port: env.mail.smtp.port,
    secure: false,
    auth: {
      user: mailbox.email,
      pass: decrypt(mailbox.password_cipher)
    }
  })
}

function getClientFromCredentials(user: string, pass: string) {
  return new ImapFlow({
    host: env.mail.imap.host,
    port: env.mail.imap.port,
    secure: true,
    auth: {
      user,
      pass

    }
  })
}

function getClientFromMailbox(mailbox: MailboxRecord) {
  return new ImapFlow({
    host: env.mail.imap.host,
    port: env.mail.imap.port,
    secure: true,
    auth: {
      user: mailbox.email,
      pass: decrypt(mailbox.password_cipher)
    }
  })
}

function toTime(date: string | Date | undefined) {
  if (!date) return 0
  const t = new Date(date).getTime()
  return Number.isNaN(t) ? 0 : t
}

async function getPreview(source: Source | undefined) {
  if (!source) {
    return ""
  }
  let parsed = await simpleParser(source)
  let text = parsed.text;
  if (!text && parsed.html) {
    text = parsed.html.replace(/<style[\s\S]*?<\/style>|<[^>]+>/gi, ' ');
  }
  return (text || '').replace(/\s+/g, ' ').trim().slice(0, 150);
}