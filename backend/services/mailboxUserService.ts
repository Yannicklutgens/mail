import {getConnection} from "../db/database";
import {mailserver} from "../mailserver/api";
import {randomUUID, UUID} from "node:crypto";
import {decrypt, encrypt} from "../utils/hash";
import {ParsedMail, simpleParser, Source} from "mailparser";
import {MailboxRecord, MailServerConfig, ServerEndpoint} from "../models/mailbox.model";
import {FetchMessageObject, ImapFlow, ListResponse, SearchObject} from "imapflow";
import {env} from "../config/env";
import {AttachmentInfo, AttachmentRef, Message, MessageDetail} from "../models/message.model";
import {Folder, FolderStatus} from "../models/folder.model";
import {MessageAction} from "../utils/messageActions";
import {createTransport} from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";
import Mail from "nodemailer/lib/mailer";
import {getUpload} from "./attachmentStore";
import {DraftContent, OutgoingMessage} from "../models/message.model";

export async function loginMailbox(email: string, password: string, userid: UUID, server?: MailServerConfig) {
  const login = email
  const client = new ImapFlow({...imapOptions(server?.imap), auth: {user: login, pass: password}})
  try {
    await client.connect()

    // external servers: check sending works too, so a wrong SMTP setting shows up now and not on the first send
    if(server) {
      await createTransport({...smtpOptions(server.smtp), auth: {user: login, pass: password}}).verify()
    }

    const connection = getConnection();
    await connection.query("INSERT INTO mailbox (id, user_id, email, username, password_cipher, imap_host, imap_port, imap_secure, smtp_host, smtp_port, smtp_secure) VALUES (:id, :user_id, :email, :username, :password_cipher, :imap_host, :imap_port, :imap_secure, :smtp_host, :smtp_port, :smtp_secure)", {
      id: randomUUID(),
      user_id: userid,
      email: email,
      // display name, set later in the mailbox settings (server.username is a login name)
      username: null,
      password_cipher: encrypt(password),
      imap_host: server?.imap.host ?? null,
      imap_port: server?.imap.port ?? null,
      imap_secure: server ? Number(server.imap.secure) : null,
      smtp_host: server?.smtp.host ?? null,
      smtp_port: server?.smtp.port ?? null,
      smtp_secure: server ? Number(server.smtp.secure) : null,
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
    const rows: MailboxRecord[] = await connection.query("SELECT * FROM mailbox WHERE email = :email AND user_id = :user_id", {
      user_id: userid,
      email: email
    })
    for(const row of rows) {
      invalidateFolderStatus(row.id)
      await Promise.all(CLIENT_KINDS.map(kind => closeImapClient(clientKey(row.id, kind))))
    }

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

// filter dropdown + search bar of the folder list
export interface MessageFilter {
  q?: string
  filter?: "unread" | "starred"
}

// IMAP search for a filter, null when there's nothing to filter on
function searchCriteria(client: ImapFlow, f: MessageFilter | undefined): SearchObject | null {
  if(!f || (!f.q && !f.filter)) return null
  const criteria: SearchObject = {}
  if(f.filter === "unread") criteria.seen = false
  if(f.filter === "starred") criteria.flagged = true
  if(f.q) {
    // Gmail's own search is far faster than IMAP SEARCH there, and it stays within the selected folder
    if(client.capabilities.has("X-GM-EXT-1")) criteria.gmraw = f.q
    else criteria.or = [{subject: f.q}, {from: f.q}, {to: f.q}, {body: f.q}]
  }
  return criteria
}

export async function getMessages(mailboxid: string, userid: string, folder: string, offset: number, limit: number, f?: MessageFilter) {
  try {
    const connection = getConnection()
    const rows: MailboxRecord[] = await connection.query("SELECT * FROM mailbox WHERE id = :mailboxid AND user_id = :userid", {
      userid,
      mailboxid
    })
    if(rows.length > 0) {

      const mailboxRecord = rows[0];
      const client = await getImapClient(mailboxRecord)

      const lock = await client.getMailboxLock(folder)
      try {
        const messages: Message[] = [];

        const total = client.mailbox ? client.mailbox.exists : 0;
        if (total === 0) return messages;

        // sort on received date instead of sequence number, a moved message gets the highest
        // sequence number in its new folder but keeps its internal date.
        // Only the newest part of the folder is checked, all of Gmail's All Mail would be far too slow
        const window = offset + limit + 200
        const dates: {uid: number, time: number}[] = []
        const criteria = searchCriteria(client, f)
        if (criteria) {
          // filtered: same idea, the newest matches (highest uids) of the search result
          const uids = await client.search(criteria, {uid: true})
          if (!uids || uids.length === 0) return messages
          const newest = uids.sort((a, b) => b - a).slice(0, window)
          for await (const msg of client.fetch(newest.join(","), {uid: true, internalDate: true}, {uid: true})) {
            dates.push({uid: msg.uid, time: toTime(msg.internalDate)})
          }
        } else {
          const from = Math.max(1, total - window + 1)
          for await (const msg of client.fetch(`${from}:*`, {uid: true, internalDate: true})) {
            dates.push({uid: msg.uid, time: toTime(msg.internalDate)})
          }
        }
        dates.sort((a, b) => b.time - a.time || b.uid - a.uid)
        const page = dates.slice(offset, offset + limit).map(d => d.uid)

        if (page.length > 0) {
          // collect first and parse afterwards, so parsing doesn't hold up the IMAP stream
          const raw: FetchMessageObject[] = []
          for await (const msg of client.fetch(page.join(","), LIST_FETCH, {uid: true})) raw.push(msg)
          messages.push(...await Promise.all(raw.map(msg => toMessage(msg, mailboxid))))
        }
        // the server returns them in uid order, put them back in date order
        return messages.sort((a, b) => page.indexOf(a.uid) - page.indexOf(b.uid));
      } finally {
        lock.release();
      }
    } else {
      return null;
    }
  } catch (error) {
    console.log(error)
    return null;
  }
}

// Starred messages from every folder, for servers without a \Flagged folder of their own (Gmail has one).
// Each message carries its folder, since uids are only unique per folder.
export async function getStarredMessages(userid: string, mailboxid: string, offset: number, limit: number, f?: MessageFilter) {
  try {
    const connection = getConnection()
    const rows: MailboxRecord[] = await connection.query("SELECT * FROM mailbox WHERE id = :mailboxid AND user_id = :userid", {
      userid,
      mailboxid
    })
    if(rows.length === 0) {
      return null;
    }

    // walks every folder, so it gets its own connection and doesn't block the message list
    const client = await getImapClient(rows[0], "background")
    const folders = (await getFolderList(client)).filter(folder =>
      !folder.flags.has("\\Noselect") && !folder.flags.has("\\NonExistent") &&
      folder.specialUse !== "\\Trash" && folder.specialUse !== "\\Junk"
    )

    // everything here is starred already, so only search and unread narrow it down
    const criteria: SearchObject = {...searchCriteria(client, {...f, filter: f?.filter === "unread" ? "unread" : undefined}), flagged: true}

    const starred: {folder: string, uid: number, time: number}[] = []
    for(const folder of folders) {
      const lock = await client.getMailboxLock(folder.path)
      try {
        const uids = await client.search(criteria, {uid: true})
        if(!uids || uids.length === 0) continue
        for await (const msg of client.fetch(uids.join(","), {uid: true, internalDate: true}, {uid: true})) {
          starred.push({folder: folder.path, uid: msg.uid, time: toTime(msg.internalDate)})
        }
      } finally {
        lock.release()
      }
    }

    starred.sort((a, b) => b.time - a.time || b.uid - a.uid)
    const page = starred.slice(offset, offset + limit)

    const messages: Message[] = []
    for(const folder of new Set(page.map(p => p.folder))) {
      const uids = page.filter(p => p.folder === folder).map(p => p.uid)
      const lock = await client.getMailboxLock(folder)
      try {
        const raw: FetchMessageObject[] = []
        for await (const msg of client.fetch(uids.join(","), LIST_FETCH, {uid: true})) raw.push(msg)
        messages.push(...await Promise.all(raw.map(async msg => ({...await toMessage(msg, mailboxid), folder}))))
      } finally {
        lock.release()
      }
    }

    const order = (m: Message) => page.findIndex(p => p.folder === m.folder && p.uid === m.uid)
    return messages.sort((a, b) => order(a) - order(b))
  } catch (error) {
    console.log(error)
    return null;
  }
}

const LIST_FETCH = {uid: true, envelope: true, flags: true, source: {start: 0, maxLength: 4096}} as const

async function toMessage(msg: FetchMessageObject, mailboxid: string): Promise<Message> {
  return {
    uid: msg.uid,
    subject: msg.envelope?.subject,
    preview: await getPreview(msg.source),
    from: msg.envelope?.from?.[0],
    to: msg.envelope?.to ?? [],
    date: msg.envelope?.date,
    seen: msg.flags?.has("\\Seen") ?? false,
    flagged: msg.flags?.has("\\Flagged") ?? false,
    mailboxID: mailboxid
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

// display name and signature, null clears them. False when the mailbox isn't the user's
export async function updateMailboxSettings(userid: string, mailboxid: string, settings: {username?: string | null, signature?: string | null}) {
  const fields = (["username", "signature"] as const).filter(key => settings[key] !== undefined)
  if(fields.length === 0) return true
  try {
    const connection = getConnection()
    const result = await connection.query(
      `UPDATE mailbox SET ${fields.map(key => `${key} = :${key}`).join(", ")} WHERE id = :mailboxid AND user_id = :userid`,
      {...settings, mailboxid, userid}
    )
    return result.affectedRows > 0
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
  if(!mailbox) {
    return null;
  }

  // no counts here: servers without LIST-STATUS (Gmail) need a STATUS per folder, which takes seconds.
  // They come from getFolderStatus, which the frontend loads afterwards
  const client = await getImapClient(mailbox)
  const folderList = await getFolderList(client)
  const folders: Folder[] = []

  folderList.map(folder => folders.push({
    path: folder.path,
    name: folder.name,
    specialUse: folder.specialUse,
    parentPath: folder.parentPath,
    selectable: !folder.flags.has("\\Noselect") && !folder.flags.has("\\NonExistent"),
    messages: 0,
    unseen: 0,
  }))

  return folders
}

// true, "exists", "invalid" (name has the delimiter or parent can't hold folders) or null on errors
export async function createFolder(userid: string, mailboxid: string, name: string, parent?: string) {
  try {
    const connection = getConnection()
    const rows: MailboxRecord[] = await connection.query("SELECT * FROM mailbox WHERE id = :mailboxid AND user_id = :userid", {
      userid,
      mailboxid
    })
    if(rows.length === 0) {
      return null;
    }

    const client = await getImapClient(rows[0])
    const folders = await getFolderList(client)
    const delimiter = folders[0]?.delimiter || "/"

    // a typed "a/b" would quietly create a nested folder
    if(name.includes(delimiter)) return "invalid"

    if(parent) {
      const parentFolder = folders.find(f => f.path === parent)
      // e.g. Gmail doesn't allow folders under [Gmail]
      if(!parentFolder || parentFolder.flags.has("\\Noselect") || parentFolder.flags.has("\\NonExistent")) return "invalid"
    }

    const path = parent ? parent + delimiter + name : name
    if(folders.some(f => f.path.toLowerCase() === path.toLowerCase())) return "exists"

    await client.mailboxCreate(parent ? [parent, name] : name)
    await invalidateFolderLists(mailboxid)
    invalidateFolderStatus(mailboxid)
    return true
  } catch (error) {
    console.log(error)
    return null;
  }
}

const PROTECTED_FOLDERS = ["\\Sent", "\\Drafts", "\\Trash", "\\Junk", "\\Archive", "\\All", "\\Flagged", "\\Important"]

// true, "protected" (INBOX/special folders), "has-children", "missing" or null on errors
export async function deleteFolder(userid: string, mailboxid: string, path: string) {
  try {
    const connection = getConnection()
    const rows: MailboxRecord[] = await connection.query("SELECT * FROM mailbox WHERE id = :mailboxid AND user_id = :userid", {
      userid,
      mailboxid
    })
    if(rows.length === 0) {
      return null;
    }

    const client = await getImapClient(rows[0])
    const folders = await getFolderList(client)
    const folder = folders.find(f => f.path === path)

    if(!folder) return "missing"
    if(path.toUpperCase() === "INBOX" || (folder.specialUse && PROTECTED_FOLDERS.includes(folder.specialUse))) return "protected"
    if(folders.some(f => f.parentPath === path)) return "has-children"

    await client.mailboxDelete(path)
    await invalidateFolderLists(mailboxid)
    invalidateFolderStatus(mailboxid)
    return true
  } catch (error) {
    console.log(error)
    return null;
  }
}

export async function getFolderStatus(userid: string, mailboxid: string) {
  try {
    const connection = getConnection()
    const rows: MailboxRecord[] = await connection.query("SELECT * FROM mailbox WHERE id = :mailboxid AND user_id = :userid", {
      userid,
      mailboxid
    })
    if(rows.length > 0) {
      const cached = folderStatusCache.get(mailboxid)
      if(cached && (cached.running || Date.now() - cached.at < STATUS_TTL)) return await cached.status

      // servers without LIST-STATUS (Gmail) get a STATUS per folder, which takes seconds,
      // so this runs on its own connection and doesn't hold up the message list
      const status = (async () => {
        const client = await getImapClient(rows[0], "background")
        const folderList = await client.list({ statusQuery: { messages: true, unseen: true } })
        return folderList.map((folder): FolderStatus => ({
          path: folder.path,
          messages: folder.status?.messages ?? 0,
          unseen: folder.status?.unseen ?? 0,
        }))
      })()
      const entry = {status, at: 0, running: true}
      folderStatusCache.set(mailboxid, entry)
      try {
        const result = await status
        entry.at = Date.now()
        entry.running = false
        return result
      } catch (error) {
        if(folderStatusCache.get(mailboxid) === entry) folderStatusCache.delete(mailboxid)
        throw error
      }
    } else {
      return null;
    }
  } catch (error) {
    console.log(error)
    return null;
  }
}

export async function getAllMessages(userid: string, offset: number, limit: number, f?: MessageFilter) {
  const mailboxes = await getMailboxes(userid)

  if(!mailboxes) {
    return null
  }

  // each mailbox has its own connection, so they can load side by side
  const messages: Message[] = (await Promise.all(
    mailboxes.map(mailbox => getMessages(mailbox.id, userid, "inbox", 0, offset + limit, f))
  )).flatMap(m => m ?? [])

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
      const client = await getImapClient(mailboxRecord)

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
          preview: previewText(parsed.text, parsed.html),
          from: msg.envelope?.from?.[0],
          to: msg.envelope?.to ?? [],
          date: msg.envelope?.date,
          seen: msg.flags?.has("\\Seen") ?? false,
          flagged: msg.flags?.has("\\Flagged") ?? false,
          mailboxID: mailbox,
          body: {
            text: parsed.text,
            html: parsed.html
          },
          cc: msg.envelope?.cc ?? [],
          bcc: msg.envelope?.bcc ?? [],
          replyTo: msg.envelope?.replyTo ?? [],
          // for threading replies: In-Reply-To / References of the answer
          messageId: msg.envelope?.messageId,
          inReplyTo: msg.envelope?.inReplyTo,
          references: parsed.references === undefined ? undefined : [parsed.references].flat(),
          attachments: parsed.attachments.flatMap((a, index): AttachmentInfo[] =>
            // inline images of the html body are shown there already (as data: urls)
            a.related ? [] : [{index, filename: a.filename, contentType: a.contentType, size: a.size}])
        }
        return message;
      } finally {
        lock.release();
      }
    } else {
      return null;
    }
  } catch (error) {
    console.log(error)
    return null;
  }
}

// one attachment of a message, with its content. undefined when the message or attachment doesn't exist, null on errors
export async function getAttachment(userid: string, mailbox: string, folder: string, messageID: number, index: number) {
  try {
    const connection = getConnection()
    const rows: MailboxRecord[] = await connection.query("SELECT * FROM mailbox WHERE id = :mailbox AND user_id = :userid", {
      userid,
      mailbox
    })
    if(rows.length === 0) return null

    const client = await getImapClient(rows[0])
    const parsed = await loadParsedSource(client, folder, messageID)
    const attachment = parsed?.attachments[index]
    if(!attachment) return undefined
    return {
      filename: attachment.filename || "attachment",
      contentType: attachment.contentType || "application/octet-stream",
      content: attachment.content
    }
  } catch (error) {
    console.log(error)
    return null
  }
}

// the whole message parsed, without marking it read (imapflow fetches the source with BODY.PEEK)
async function loadParsedSource(client: ImapFlow, folder: string, uid: number) {
  const lock = await client.getMailboxLock(folder)
  try {
    const msg = await client.fetchOne(String(uid), {uid: true, source: true}, {uid: true})
    if(!msg || !msg.source) return null
    return await simpleParser(msg.source)
  } finally {
    lock.release()
  }
}

// The files for the attachment refs of a draft/outgoing message, in the same order.
// mailbox is the one sending/saving, refs without a mailbox of their own point into it.
// Throws when one can't be found, so a message never goes out without a file the user added.
async function resolveAttachments(mailbox: MailboxRecord, userid: string, refs: AttachmentRef[] | undefined) {
  if(!refs || refs.length === 0) return []

  // a forward or draft usually has several attachments from the same message, parse it once
  const sources = new Map<string, ParsedMail | null>()
  const result: Mail.Attachment[] = []

  for(const ref of refs) {
    if("upload" in ref) {
      const upload = getUpload(userid, ref.upload)
      if(!upload) throw new Error("Attachment upload not found or expired")
      result.push({filename: upload.filename, contentType: upload.contentType, content: upload.content})
      continue
    }

    let record = mailbox
    if(ref.mailbox && ref.mailbox !== mailbox.id) {
      const rows: MailboxRecord[] = await getConnection().query("SELECT * FROM mailbox WHERE id = :mailbox AND user_id = :userid", {
        userid,
        mailbox: ref.mailbox
      })
      if(rows.length === 0) throw new Error("Attachment mailbox not found")
      record = rows[0]
    }
    const client = await getImapClient(record)
    const folder = ref.folder ?? await findSpecialFolder(client, "\\Drafts", "Drafts")
    const key = record.id + "\0" + folder + "\0" + ref.uid
    if(!sources.has(key)) sources.set(key, await loadParsedSource(client, folder, ref.uid))
    const attachment = sources.get(key)?.attachments[ref.index]
    if(!attachment) throw new Error("Attachment not found in " + folder + " uid " + ref.uid)
    result.push({filename: attachment.filename, contentType: attachment.contentType, content: attachment.content})
  }
  return result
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
      const client = await getImapClient(mailboxRecord)

      const lock = await client.getMailboxLock(folder)
      let restoreFlags: (() => Promise<void>) | undefined
      try {
        switch (action.action) {
          case "trash":
            restoreFlags = await moveKeepingFlags(client, String(messageID), await findSpecialFolder(client, "\\Trash", "Trash"))
            break
          case "read":
            await client.messageFlagsAdd(messageID, ["\\Seen"], {uid: true})
            break;
          case "star":
            await client.messageFlagsAdd(messageID, ["\\Flagged"], {uid: true})
            break;
          case "unstar":
            await client.messageFlagsRemove(messageID, ["\\Flagged"], {uid: true})
            break;
          case "unread":
            await client.messageFlagsRemove(messageID, ["\\Seen"], {uid: true})
            break;
          case "delete":
            await client.messageDelete(messageID, {uid: true})
            break
          case "move":
            const folders = await getFolderList(client)

            if(folders.find(folder => folder.path === action.actionOptions.to)) {
              restoreFlags = await moveKeepingFlags(client, String(messageID), action.actionOptions.to)
            } else {
              return null
            }
            break
        }
      } finally {
        lock.release();
        await restoreFlags?.().catch(console.log)
        invalidateFolderStatus(mailbox)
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

        const client = await getImapClient(mailboxRecord)

        const lock = await client.getMailboxLock(folder)
        let restoreFlags: (() => Promise<void>) | undefined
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
            case "star":
              await client.messageFlagsAdd([messages[i].ids].flat().join(","), ["\\Flagged"], {uid: true})
              break;
            case "unstar":
              await client.messageFlagsRemove([messages[i].ids].flat().join(","), ["\\Flagged"], {uid: true})
              break;
            case "trash":
              restoreFlags = await moveKeepingFlags(client, [messages[i].ids].flat().join(","), await findSpecialFolder(client, "\\Trash", "Trash"))
              break
            case "move": {
              if (messages.length > 1) return null;
              const folders = await getFolderList(client)
              if (folders.find(folder => folder.path === action.actionOptions.to)) {
                restoreFlags = await moveKeepingFlags(client, messages[i].ids.join(","), action.actionOptions.to)
              } else {
                return null;
              }
              break
            }
          }
        } finally {
          lock.release();
          await restoreFlags?.().catch(console.log)
          invalidateFolderStatus(mailboxRecord.id)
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
      const attachments = await resolveAttachments(mailboxRecord, userid, message.attachments)
      const raw = await buildRaw(fromAddress(mailboxRecord), message, attachments, false)

      const transporter = getTransportFromMailbox(mailboxRecord)
      await transporter.sendMail({
        envelope: {
          from: mailboxRecord.email,
          to: [...message.to, ...(message.cc ?? []), ...(message.bcc ?? [])]
        },
        raw
      })

      // the mail is out at this point, so a failed copy to Sent or draft cleanup shouldn't fail the request
      try {
        const client = await getImapClient(mailboxRecord)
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
      }
      invalidateFolderStatus(mailbox)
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
      const client = await getImapClient(mailboxRecord)
      // refs to the previous version of this draft still work here, it's only deleted after the append
      const attachments = await resolveAttachments(mailboxRecord, userid, draft.attachments)
      const raw = await buildRaw(fromAddress(mailboxRecord), draft, attachments, true)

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

      invalidateFolderStatus(mailbox)
      if(!result || !result.uid) {
        console.log("Draft saved but server did not return a uid (no UIDPLUS?)")
        return null
      }
      return result.uid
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
      const client = await getImapClient(mailboxRecord)

      const draftsPath = await findSpecialFolder(client, "\\Drafts", "Drafts")
      const lock = await client.getMailboxLock(draftsPath)
      try {
        await client.messageDelete(String(draftUid), {uid: true})
      } finally {
        lock.release()
      }
      invalidateFolderStatus(mailbox)
      return true;
    } else {
      return null;
    }
  } catch (error) {
    console.log(error)
    return null;
  }
}

// the From header: "Display Name <address>"
function fromAddress(mailbox: MailboxRecord) {
  return {name: mailbox.username || mailbox.email.split("@")[0], address: mailbox.email}
}

async function buildRaw(from: {name: string, address: string}, message: DraftContent, attachments: Mail.Attachment[], isDraft: boolean) {
  const node = new MailComposer({
    from,
    to: message.to,
    cc: message.cc,
    bcc: message.bcc,
    subject: message.subject,
    text: message.text,
    // replies: lets the recipient's client put it in the same thread
    inReplyTo: message.inReplyTo,
    references: message.references,
    attachments
  }).compile()
  // drafts keep the Bcc header so it is still there when the draft is opened again
  node.keepBcc = isDraft
  return node.build()
}

async function findSpecialFolder(client: ImapFlow, specialUse: string, fallback: string) {
  const folders = await getFolderList(client)
  return folders.find(folder => folder.specialUse === specialUse)?.path ?? fallback
}

const KEPT_FLAGS = ["\\Seen", "\\Flagged", "\\Answered"]

// Moves messages (uids) out of the folder that's currently locked and returns a function that
// puts their flags back in the target folder, in case the server dropped them on the move.
// Call it after releasing the lock: imapflow waits for the current lock before giving out the next one.
async function moveKeepingFlags(client: ImapFlow, uids: string, to: string) {
  const flags = new Map<number, string[]>()
  for await (const msg of client.fetch(uids, {uid: true, flags: true}, {uid: true})) {
    const kept = KEPT_FLAGS.filter(f => msg.flags?.has(f))
    if(kept.length > 0) flags.set(msg.uid, kept)
  }

  const result = await client.messageMove(uids, to, {uid: true})

  return async () => {
    if(!result || !result.uidMap || flags.size === 0) return
    const lock = await client.getMailboxLock(to)
    try {
      for(const [oldUid, kept] of flags) {
        const newUid = result.uidMap.get(oldUid)
        if(newUid) await client.messageFlagsAdd(String(newUid), kept, {uid: true})
      }
    } finally {
      lock.release()
    }
  }
}

function getTransportFromMailbox(mailbox: MailboxRecord) {
  return createTransport({
    ...smtpOptions(recordEndpoint(mailbox.smtp_host, mailbox.smtp_port, mailbox.smtp_secure)),
    auth: {
      user: mailbox.email,
      pass: decrypt(mailbox.password_cipher)
    }
  })
}

// Open IMAP connections per mailbox, so requests don't each pay for TLS + login (1-2s against Gmail).
// imapflow runs one command at a time, so slow background work (folder counts, starred across all
// folders) gets its own "background" connection and doesn't hold up the message list.
const IDLE_TIMEOUT = 5 * 60 * 1000
type ClientKind = "main" | "background"
const CLIENT_KINDS: ClientKind[] = ["main", "background"]
const imapClients = new Map<string, {client: Promise<ImapFlow>, timer?: NodeJS.Timeout}>()

function clientKey(mailboxid: string, kind: ClientKind) {
  return `${mailboxid}:${kind}`
}

async function getImapClient(mailbox: MailboxRecord, kind: ClientKind = "main") {
  const key = clientKey(mailbox.id, kind)
  const cached = imapClients.get(key)
  if(cached) {
    const client = await cached.client.catch(() => null)
    if(client?.usable) {
      touchImapClient(key)
      return client
    }
    imapClients.delete(key)
  }

  const client = new ImapFlow({
    ...imapOptions(recordEndpoint(mailbox.imap_host, mailbox.imap_port, mailbox.imap_secure)),
    auth: {
      user: mailbox.email,
      pass: decrypt(mailbox.password_cipher)
    }
  })
  // without an error listener a dropped connection would crash the process
  client.on("error", error => {
    console.log(error)
    dropImapClient(key, client)
  })
  client.on("close", () => dropImapClient(key, client))

  const connecting = client.connect().then(() => client)
  imapClients.set(key, {client: connecting})
  try {
    await connecting
  } catch (error) {
    dropImapClient(key, client)
    throw error
  }
  touchImapClient(key)
  return client
}

// (re)start the idle timer, the connection is closed after 5 minutes without use
function touchImapClient(key: string) {
  const entry = imapClients.get(key)
  if(!entry) return
  clearTimeout(entry.timer)
  entry.timer = setTimeout(() => closeImapClient(key), IDLE_TIMEOUT)
}

// only remove the entry when it still belongs to this client, a newer one may have replaced it
function dropImapClient(key: string, client: ImapFlow) {
  const entry = imapClients.get(key)
  if(!entry) return
  entry.client.then(c => {
    if(c === client && imapClients.get(key) === entry) {
      clearTimeout(entry.timer)
      imapClients.delete(key)
    }
  }).catch(() => {
    if(imapClients.get(key) === entry) imapClients.delete(key)
  })
}

async function closeImapClient(key: string) {
  const entry = imapClients.get(key)
  if(!entry) return
  clearTimeout(entry.timer)
  imapClients.delete(key)
  const client = await entry.client.catch(() => null)
  await client?.logout().catch(() => {})
}

// LIST result per connection: it hardly changes and is needed for every trash/move/send.
// Cleared on folder create/delete, and gone together with the connection.
const folderLists = new WeakMap<ImapFlow, Promise<ListResponse[]>>()

function getFolderList(client: ImapFlow) {
  let list = folderLists.get(client)
  if(!list) {
    list = client.list()
    list.catch(() => folderLists.delete(client))
    folderLists.set(client, list)
  }
  return list
}

// after creating/deleting a folder, every connection of the mailbox has a stale list
async function invalidateFolderLists(mailboxid: string) {
  for(const kind of CLIENT_KINDS) {
    const client = await imapClients.get(clientKey(mailboxid, kind))?.client.catch(() => null)
    if(client) folderLists.delete(client)
  }
}

// Folder counts are slow on servers without LIST-STATUS, so keep them for a minute.
// Actions that change counts clear them, so the reload the frontend does afterwards is fresh.
const STATUS_TTL = 60 * 1000
const folderStatusCache = new Map<string, {status: Promise<FolderStatus[]>, at: number, running: boolean}>()

function invalidateFolderStatus(mailboxid: string) {
  folderStatusCache.delete(mailboxid)
}

// undefined = the server from .env
function recordEndpoint(host: string | null, port: number | null, secure: number | null): ServerEndpoint | undefined {
  if(!host || !port) return undefined
  return {host, port, secure: secure === 1}
}

function imapOptions(endpoint?: ServerEndpoint) {
  return endpoint
    ? {host: endpoint.host, port: endpoint.port, secure: endpoint.secure}
    : {host: env.mail.imap.host, port: env.mail.imap.port, secure: true}
}

function smtpOptions(endpoint?: ServerEndpoint) {
  // external STARTTLS servers: refuse to continue without TLS
  return endpoint
    ? {host: endpoint.host, port: endpoint.port, secure: endpoint.secure, requireTLS: !endpoint.secure}
    : {host: env.mail.smtp.host, port: env.mail.smtp.port, secure: false}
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
  const parsed = await simpleParser(source)
  return previewText(parsed.text, parsed.html)
}

function previewText(text: string | undefined, html: string | false | undefined) {
  if (!text && html) {
    text = html.replace(/<style[\s\S]*?<\/style>|<[^>]+>/gi, ' ');
  }
  return (text || '').replace(/\s+/g, ' ').trim().slice(0, 150);
}