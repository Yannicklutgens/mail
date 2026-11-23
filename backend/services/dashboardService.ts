import {getConnection} from "../db/database";
import {mailserver} from "../mailserver/api";
import {getDomains, getMailboxes} from "./mailboxAdminService";
import {User} from "../models/user.model";

export interface Dashboard {
  users: {total: number, admins: number, recent: User[]} | null
  invites: {email: string, role: string, created_at: Date, expires_at: Date}[] | null
  domains: {domain: string, mailboxes: number}[] | null
  mailboxes: {total: number} | null
  linkedMailboxes: {total: number, external: number} | null
  mailserver: {reachable: boolean, state?: string, health?: string | null, startedAt?: string}
  storage: {
    used: number
    top: {email: string, bytes: number}[]
    disk: {total: number, used: number, free: number}
  } | null
}

async function loadUsers(): Promise<Dashboard["users"]> {
  const connection = getConnection()
  const counts: {role: string, n: bigint}[] = await connection.query("SELECT role, COUNT(*) AS n FROM user GROUP BY role")
  const recent: User[] = await connection.query("SELECT id, username, role, created_at FROM user ORDER BY created_at DESC LIMIT 5")
  const total = counts.reduce((sum, c) => sum + Number(c.n), 0)
  const admins = Number(counts.find((c) => c.role === "admin")?.n ?? 0)
  return {total, admins, recent}
}

async function loadInvites(): Promise<Dashboard["invites"]> {
  const connection = getConnection()
  return await connection.query(
    "SELECT email, role, created_at, expires_at FROM registration WHERE used_at IS NULL AND expires_at > NOW() ORDER BY created_at DESC"
  )
}

async function loadMailboxesAndDomains(): Promise<{domains: Dashboard["domains"], mailboxes: Dashboard["mailboxes"]}> {
  const [domainRows, emails] = await Promise.all([getDomains(), (getMailboxes() as Promise<string[] | null>).catch(() => null)])

  const counts: Record<string, number> = {}
  for(const email of emails ?? []) {
    const domain = email.split("@")[1]?.toLowerCase()
    if(domain) counts[domain] = (counts[domain] ?? 0) + 1
  }

  return {
    domains: domainRows === null ? null : domainRows.map((d) => ({domain: d.domain, mailboxes: counts[d.domain] ?? 0})),
    mailboxes: emails === null ? null : {total: emails.length},
  }
}

async function loadLinkedMailboxes(): Promise<Dashboard["linkedMailboxes"]> {
  const connection = getConnection()
  const [row]: {total: bigint, external: bigint | null}[] = await connection.query(
    "SELECT COUNT(*) AS total, SUM(imap_host IS NOT NULL) AS external FROM mailbox"
  )
  return {total: Number(row.total), external: Number(row.external ?? 0)}
}

async function loadMailserver(): Promise<Dashboard["mailserver"]> {
  try {
    const res = await mailserver.get("/status")
    if(res.status !== 200) return {reachable: false}
    return {reachable: true, ...(await res.json())}
  } catch {
    return {reachable: false}
  }
}

async function loadStorage(): Promise<Dashboard["storage"]> {
  const res = await mailserver.get("/storage")
  if(res.status !== 200) throw new Error("storage request failed with " + res.status)
  const json: {mailboxes: {email: string, bytes: number}[], disk: {total: number, used: number, free: number}} = await res.json()

  const sorted = [...json.mailboxes].sort((a, b) => b.bytes - a.bytes)
  return {
    used: sorted.reduce((sum, m) => sum + m.bytes, 0),
    top: sorted.slice(0, 5),
    disk: json.disk,
  }
}

function settled<T>(result: PromiseSettledResult<T>, fallback: T, label: string): T {
  if(result.status === "fulfilled") return result.value
  console.error(`[dashboard] ${label} failed:`, result.reason)
  return fallback
}

export async function getDashboard(): Promise<Dashboard> {
  const [users, invites, mailboxData, linked, status, storage] = await Promise.allSettled([
    loadUsers(),
    loadInvites(),
    loadMailboxesAndDomains(),
    loadLinkedMailboxes(),
    loadMailserver(),
    loadStorage(),
  ])

  const {domains, mailboxes} = settled(mailboxData, {domains: null, mailboxes: null}, "mailboxes")

  return {
    users: settled(users, null, "users"),
    invites: settled(invites, null, "invites"),
    domains,
    mailboxes,
    linkedMailboxes: settled(linked, null, "linked mailboxes"),
    mailserver: settled(status, {reachable: false}, "mailserver status"),
    storage: settled(storage, null, "storage"),
  }
}
