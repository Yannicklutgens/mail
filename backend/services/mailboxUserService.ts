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

export async function getMessages(mailboxid: string, userid: string, folder: string) {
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
        if (total > 0) {
          const from = Math.max(1, total - 49);
          for await (const msg of client.fetch(`${from}:*`, {uid: true, envelope: true, flags: true, source: { start: 0, maxLength: 8192 }, })) {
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

export async function getAllMessages(userid: string) {
  const mailboxes = await getMailboxes(userid)

  if(!mailboxes) {
    return null
  }

  const messages: Message[] = []

  for(let i = 0; i<mailboxes.length; i++) {
    const inboxMessages = await getMessages(mailboxes[i].id, userid, "inbox") ?? []
    messages.push(...inboxMessages)
  }

  messages.sort((a,b) => toTime(b.date) - toTime(a.date))
  return messages.slice(0,50)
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

export async function deleteMessage(userid: string, mailbox: string, folder: string, messageIDs: number | number[]) {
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
        await client.messageDelete([messageIDs].flat().join(","), {uid: true})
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

export async function markMessageRead(userid: string, mailbox: string, folder: string, messageIDs: number | number[]) {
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
        await client.messageFlagsAdd([messageIDs].flat().join(","), ["\\Seen"], {uid: true})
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

export async function markMessageUnread(userid: string, mailbox: string, folder: string, messageIDs: number | number[]) {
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
        await client.messageFlagsRemove([messageIDs].flat().join(","), ["\\Seen"], {uid: true})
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