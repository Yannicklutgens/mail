import {getConnection} from "../db/database";
import {mailserver} from "../mailserver/api";
import {randomUUID, UUID} from "node:crypto";
import {decrypt, encrypt} from "../utils/hash";
import {MailboxRecord} from "../models/mailbox.model";
import {ImapFlow} from "imapflow";
import {env} from "../config/env";

export async function loginMailbox(email: string, password: string, userid: UUID) {
  const res = await mailserver.post("/login", {email, password})
  if(res.status === 200) {
    try {
      const connection = getConnection();
      await connection.query("INSERT INTO mailbox (id, user_id, email, password_cipher) VALUES (:id, user_id, email, password_cipher)", {
        id: randomUUID(),
        user_id: userid,
        email: email,
        password_cipher: encrypt("test")
      })
      return true
    } catch(err) {
      console.error(err);
      return false
    }
  } else {
    return false
  }
}

export async function logoutMailbox(email: string) {
  return true;
}

export async function getMailbox(email: string, userid: string, mailbox: string) {
  try {
    const connection = getConnection()
    const rows: MailboxRecord[] = await connection.query("SELECT * FROM mailbox WHERE email = :email AND user_id = :userid", {
      user_id: userid,
      email: email
    })
    if(rows.length > 0) {

      const mailboxRecord = rows[0];
      const client = new ImapFlow({
        host: env.mail.smtp.host,
        port: env.mail.smtp.port,
        secure: true,
        auth: {
          user: mailboxRecord.email,
          pass: decrypt(mailboxRecord.password_cipher)
        }
      })

      await client.connect()
      const lock = await client.getMailboxLock(mailbox)
      try {
        const messages = [];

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