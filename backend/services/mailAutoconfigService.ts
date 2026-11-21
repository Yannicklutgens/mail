import {resolveMx} from "node:dns/promises";
import {getConnection} from "../db/database";
import {MailServerConfig, ServerEndpoint} from "../models/mailbox.model";

export type AutoconfigResult =
  | {type: "local"}                                  // domain is hosted on our own server (.env)
  | {type: "external", server: MailServerConfig}     // settings found for another provider

const ISPDB = "https://autoconfig.thunderbird.net/v1.1/"

// Finds IMAP/SMTP settings for an address, the same way Thunderbird does:
// own domains first, then Mozilla's ISP database, the domain's own autoconfig file,
// and finally the ISP database for the domain the MX records point to (Google Workspace, Microsoft 365, ...)
export async function findServerConfig(email: string): Promise<AutoconfigResult | null> {
  const [localpart, domain] = email.toLowerCase().split("@")
  if(!domain) return null

  try {
    const connection = getConnection()
    const rows = await connection.query("SELECT 1 FROM domain WHERE domain = :domain", {domain})
    if(rows.length > 0) return {type: "local"}
  } catch (error) {
    console.log(error)
  }

  const urls = [
    ISPDB + domain,
    `https://autoconfig.${domain}/mail/config-v1.1.xml?emailaddress=${encodeURIComponent(email)}`,
  ]

  const mxDomain = await getMxBaseDomain(domain)
  if(mxDomain && mxDomain !== domain) urls.push(ISPDB + mxDomain)

  for(const url of urls) {
    const xml = await fetchText(url)
    const server = xml ? parseConfig(xml, email, localpart) : null
    if(server) return {type: "external", server}
  }
  return null
}

async function fetchText(url: string) {
  try {
    const res = await fetch(url, {signal: AbortSignal.timeout(5000)})
    return res.ok ? await res.text() : null
  } catch {
    return null
  }
}

// aspmx.l.google.com -> google.com
async function getMxBaseDomain(domain: string) {
  try {
    const records = await resolveMx(domain)
    if(records.length === 0) return null
    const host = records.sort((a, b) => a.priority - b.priority)[0].exchange.toLowerCase()
    return host.split(".").slice(-2).join(".")
  } catch {
    return null
  }
}

function parseConfig(xml: string, email: string, localpart: string): MailServerConfig | null {
  const imap = findServer(xml, "incomingServer", "imap")
  const smtp = findServer(xml, "outgoingServer", "smtp")
  if(!imap || !smtp) return null

  const fill = (v: string) => v
    .replace(/%EMAILADDRESS%/g, email)
    .replace(/%EMAILLOCALPART%/g, localpart)
    .replace(/%EMAILDOMAIN%/g, email.split("@")[1])

  const username = imap.username ? fill(imap.username) : email
  return {
    // only store a username when it differs from the address
    username: username.toLowerCase() === email.toLowerCase() ? undefined : username,
    imap: {...imap.endpoint, host: fill(imap.endpoint.host)},
    smtp: {...smtp.endpoint, host: fill(smtp.endpoint.host)},
  }
}

// First server block of the given type that uses TLS (plain-text servers are skipped)
function findServer(xml: string, tag: string, type: string): {endpoint: ServerEndpoint, username?: string} | null {
  const blocks = xml.match(new RegExp(`<${tag}[^>]*type="${type}"[^>]*>[\\s\\S]*?</${tag}>`, "g")) ?? []
  for(const block of blocks) {
    const host = getTag(block, "hostname")
    const port = Number(getTag(block, "port"))
    const socketType = getTag(block, "socketType")?.toUpperCase()
    if(!host || !port || (socketType !== "SSL" && socketType !== "STARTTLS")) continue
    return {endpoint: {host, port, secure: socketType === "SSL"}, username: getTag(block, "username")}
  }
  return null
}

function getTag(block: string, tag: string) {
  return block.match(new RegExp(`<${tag}>\\s*([^<]*?)\\s*</${tag}>`))?.[1]
}
