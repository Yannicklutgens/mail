import {getConnection} from "../db/database";
import {mailserver} from "../mailserver/api";
import {randomUUID, UUID} from "node:crypto";
import {decrypt, encrypt} from "../utils/hash";
import {MailboxRecord} from "../models/mailbox.model";
import {ImapFlow} from "imapflow";
import {env} from "../config/env";
import {Message} from "../models/message.model";
import {Folder} from "../models/folder.model";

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
      user_id: userid,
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
          for await (const msg of client.fetch(`${from}:*`, {uid: true, envelope: true, flags: true})) {
            messages.push({
              uid: msg.uid,
              subject: msg.envelope?.subject,
              from: msg.envelope?.from?.[0],
              date: msg.envelope?.date,
              seen: msg.flags?.has("\\Seen") ?? false,
            });
          }
        }
        return messages.reverse();
      } finally {
        lock.release();
        await client.logout();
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