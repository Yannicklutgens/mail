import {env} from "../config/env";
import {execLines, getDocker} from "../docker";

export interface MailserverStatus {
  state: string           // running, restarting, exited, ...
  health: string | null   // healthy, starting, unhealthy, or null without a healthcheck
  startedAt: string
}

export interface StorageInfo {
  mailboxes: {email: string, bytes: number}[]
  disk: {total: number, used: number, free: number}
}

const MAIL_DIR = "/var/mail"

export async function getMailserverStatus(): Promise<MailserverStatus> {
  const info = await getDocker().getContainer(env.mailContainer).inspect()
  return {
    state: info.State.Status,
    health: info.State.Health?.Status ?? null,
    startedAt: info.State.StartedAt,
  }
}

export async function getStorage(): Promise<StorageInfo> {
  // Fixed command, no user input; the glob needs a shell. "|| true" because du exits 1 when there are no mailboxes yet.
  const duLines = await execLines(['sh', '-c', `du -sb ${MAIL_DIR}/*/* 2>/dev/null || true`])
  const mailboxes = duLines.flatMap((line) => {
    const [size, path] = line.split(/\s+/, 2)
    const parts = path?.slice(MAIL_DIR.length + 1).split("/") ?? []
    if(parts.length !== 2) return []
    return [{email: `${parts[1]}@${parts[0]}`, bytes: Number(size)}]
  })

  // Filesystem 1B-blocks Used Available Use% Mounted on
  const dfLines = await execLines(['df', '-B1', MAIL_DIR])
  const [, total, used, free] = dfLines[dfLines.length - 1].split(/\s+/)

  return {
    mailboxes,
    disk: {total: Number(total), used: Number(used), free: Number(free)},
  }
}
