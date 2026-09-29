import {api} from "../api/client.ts";
import type {Mailbox} from "../models/mailbox.model.ts";
import type {DomainRecord} from "../models/domain.model.ts";
import type {DkimRecord} from "../models/dkim-record.model.ts";

export async function getMailboxes() {
  const res = await api.get("/admin/mailboxes")
  if(res.status === 200) {
    const json:{mailboxes: string[]} = await res.json()
    return formatMailboxes(json.mailboxes);
  } else {
    return null
  }
}

export function getMailbox(email: string) {
  const parts = email.split('@')
  const username = parts[0]
  const domain = parts[1]
  const mailbox: Mailbox = {
    email,
    username,
    domain
  }

  return mailbox
}

function formatMailboxes(mailboxes: string[]): Mailbox[] {
  return mailboxes.map((email) => getMailbox(email))
}

export async function getDomains() {
  const res = await api.get("/admin/mailboxes/domains")
  if(res.status === 200) {
    const json: {domains: DomainRecord[]} = await res.json()
    return json.domains
  } else {
    return [];
  }
}

export async function createDomain(domain: string) {
  const res = await api.post("/admin/mailboxes/domains", {
    domain
  })
  if(res.status === 200) {
    const json: {dkim: DkimRecord} = await res.json()
    return json.dkim
  } else {
    return null;
  }
}