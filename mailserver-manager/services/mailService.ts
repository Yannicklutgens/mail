import {execInContainer, execLines} from "../docker";
import {DkimRecord} from "../models/dkim-record.model";

export async function getUsers(): Promise<string[]> {
  return execLines(['doveadm', 'user', '*'])
}

export async function testAuth(email: string, password: string): Promise<boolean> {
  const { exitCode } = await execInContainer(['doveadm', 'auth', 'test', email], {
    stdin: password + "\n",
  })
  return exitCode === 0
}

export async function createUser(email: string, password: string): Promise<boolean> {
  const { exitCode } = await execInContainer(['setup', 'email', 'add', email], {
    stdin: password + "\n" + password + "\n",
  })
  return exitCode === 0
}

export async function deleteUser(email: string): Promise<boolean> {
  const { exitCode } = await execInContainer(['setup', 'email', 'del', email])
  return exitCode === 0
}

export async function updateUser(email: string, password: string): Promise<boolean> {
  const { exitCode } = await execInContainer(['setup', 'email', 'update', email], {
    stdin: password + "\n" + password + "\n",
  })
  return exitCode === 0
}


export async function registerDomain(domain: string, selector = "mail"): Promise<DkimRecord> {
  await execLines(['setup', 'config', 'dkim', 'domain', domain, 'selector', selector])

  const name = `${selector}._domainkey.${domain}`

  const [firstLine, ...rest] = await execLines([
    'cat', `/tmp/docker-mailserver/opendkim/keys/${domain}/${selector}.txt`,
  ])
  const zone = [firstLine, ...rest].join(" ")
  const value = [...zone.matchAll(/"([^"]*)"/g)].map((m) => m[1]).join("")

  return { name, value }
}