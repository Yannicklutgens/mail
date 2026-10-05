import {mailserver} from "../mailserver/api";
import {getConnection} from "../db/database";
import {randomUUID, UUID} from "node:crypto";
import {DomainRecord, MailboxRecord} from "../models/mailbox.model";
import {DkimRecord} from "../models/dkim-record.model";
import {hash} from "bcrypt";
import {decrypt, encrypt} from "../utils/hash";
import {ImapFlow} from "imapflow";
import {env} from "../config/env";

export async function getMailboxes() {
  const res = await mailserver.get("/users")
  if(res.status === 200) {
    const json = await res.json()
    return json.users;
  } else {
    return null
  }
}

export async function createMailbox(username: string, password: string, domain: string) {
  try {
    const connection = getConnection()
    const rows = await connection.query("SELECT * FROM domain WHERE domain = :domain", {
      domain
    })
    if(rows.length > 0) {
      const res = await mailserver.post("/users", {username, password, domain})
      return res.status === 200;
    }
  } catch (error) {
    console.log(error)
    return false
  }
}

export async function updateMailbox(email: string, password: string) {
  const res = await mailserver.put("/users?email=" + email, {password})
  return res.status === 200
}

export async function deleteMailbox(email: string) {
  const res = await mailserver.delete("/users?email=" + email)
  return res.status === 200
}

export async function createDomain(domain: string) {
  try {
    const connection = getConnection()
    const rows = await connection.query("SELECT * FROM domain WHERE domain = :domain", {
      domain
    })
    if(!(rows.length > 0)) {
      const res = await mailserver.post("/domains", {domain})
      if(res.status === 200) {
        const json: {dkim: DkimRecord} = await res.json()
        await connection.query("INSERT INTO domain (id, domain) VALUES (:id, :domain)", {
          id: randomUUID(),
          domain
        })
        return json.dkim
      }
    }
  } catch (error) {
    console.log(error)
    return null
  }
  return null;
}

export async function getDomains() {
  try {
    const connection = getConnection()
    const rows: DomainRecord[] = await connection.query("SELECT * FROM domain")
    return rows;
  } catch (error) {
    console.log(error);
    return null
  }
}