import {api} from "../api/client.ts";
import type {Mailbox} from "../models/mailbox.model.ts";
import type {DomainRecord} from "../models/domain.model.ts";
import type {DkimRecord} from "../models/dkim-record.model.ts";
import {isValidDomain, isValidEmail, isValidUsername} from "../utils/validation.ts";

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

export async function createMailbox(username: string, password: string, domain: string) {
  username = username.toLowerCase()
  domain = domain.toLowerCase()
  if(!isValidUsername(username)) return "Invalid username"
  if(!isValidDomain(domain)) return "Invalid domain"
  if(!isValidEmail(username + "@" + domain)) return "Invalid email"

  const res = await api.post("/admin/mailboxes", {username, password, domain})
  if(res.status === 200) {
    return true;
  } else {
    const json= await res.json()
    return json.message;
  }
}

export async function updateMailbox(email: string, password: string) {
  email = email.toLowerCase()
  if(!isValidEmail(email)) return "Invalid email"

  const res = await api.put("/admin/mailboxes?email=" + email, {password})
  if(res.status === 200) {
    return true;
  } else {
    const json= await res.json()
    return json.message;
  }
}

export async function deleteMailbox(email: string) {
  email = email.toLowerCase()
  if(!isValidEmail(email)) return "Invalid email"

  const res = await api.delete("/admin/mailboxes?email=" + email)
  if(res.status === 200) {
    return true;
  } else {
    const json= await res.json()
    return json.message;
  }
}

export async function mailboxLogin(email: string, password: string) {
  email = email.toLowerCase()
  if(!isValidEmail(email)) return "Invalid email"

  const res = await api.post("/admin/mailboxes/login", {email, password})
  if(res.status === 200) {
    return true;
  } else {
    const json= await res.json()
    return json.message;
  }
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
  domain = domain.toLowerCase()
  if(!isValidDomain(domain)) return {status: false, message: "Invalid domain"}

  const res = await api.post("/admin/mailboxes/domains", {
    domain
  })
  const json= await res.json()

  if(res.status === 200) {
    return {status: true, dkim: json.dkim};
  } else {
    return {status: false, message: json.message};
  }
}

export async function getDomainDkim(domain: string): Promise<DkimRecord | string> {
  const res = await api.get("/admin/mailboxes/domains/dkim?domain=" + encodeURIComponent(domain))
  const json = await res.json()
  if(res.status === 200) {
    return json.dkim
  } else {
    return json.message
  }
}

export async function deleteDomain(domain: string) {
  domain = domain.toLowerCase()
  if(!isValidDomain(domain)) return "Invalid domain"

  const res = await api.delete("/admin/mailboxes/domains?domain=" + encodeURIComponent(domain))
  if(res.status === 200) {
    return true;
  } else {
    const json = await res.json()
    return json.message;
  }
}
