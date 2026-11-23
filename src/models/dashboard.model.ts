import type {User} from "./user.model.ts";

export interface Dashboard {
  users: {total: number, admins: number, recent: User[]} | null
  invites: {email: string, role: string, created_at: string, expires_at: string}[] | null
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
