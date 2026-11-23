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
  if(exitCode !== 0) return false
  return waitForUser(email, true)
}

export async function deleteUser(email: string): Promise<boolean> {
  const { exitCode } = await execInContainer(['setup', 'email', 'del', email])
  if(exitCode !== 0) return false
  return waitForUser(email, false)
}

/** docker-mailserver applies account changes asynchronously (polls every ~2s); wait until Dovecot sees them. */
async function waitForUser(email: string, shouldExist: boolean, timeoutMs = 10_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs
  while(Date.now() < deadline) {
    const { exitCode } = await execInContainer(['doveadm', 'user', email])
    if((exitCode === 0) === shouldExist) return true
    await new Promise((r) => setTimeout(r, 500))
  }
  return false
}

export async function updateUser(email: string, password: string): Promise<boolean> {
  const { exitCode } = await execInContainer(['setup', 'email', 'update', email], {
    stdin: password + "\n" + password + "\n",
  })
  return exitCode === 0
}


const OPENDKIM_DIR = "/tmp/docker-mailserver/opendkim"

export async function registerDomain(domain: string, selector = "mail"): Promise<DkimRecord> {
  await execLines(['setup', 'config', 'dkim', 'domain', domain, 'selector', selector])
  return readDkim(domain, selector)
}

/** Reads the DKIM TXT record docker-mailserver generated for a domain. Throws when the key file is missing. */
export async function readDkim(domain: string, selector = "mail"): Promise<DkimRecord> {
  const name = `${selector}._domainkey.${domain}`

  const lines = await execLines(['cat', `${OPENDKIM_DIR}/keys/${domain}/${selector}.txt`])
  const zone = lines.join(" ")
  const value = [...zone.matchAll(/"([^"]*)"/g)].map((m) => m[1]).join("")

  return { name, value }
}

/** Removes a domain's DKIM keys and its KeyTable/SigningTable entries. Domain must already be validated. */
export async function deleteDomain(domain: string): Promise<boolean> {
  const { exitCode } = await execInContainer(['rm', '-rf', `${OPENDKIM_DIR}/keys/${domain}`])
  if(exitCode !== 0) return false

  // Match "<selector>._domainkey.<domain>" followed by a space or end of line, so subdomains are left alone
  const escaped = domain.replace(/[.]/g, "\\.")
  const pattern = `/\\._domainkey\\.${escaped}( |$)/d`
  for(const file of ['KeyTable', 'SigningTable']) {
    const res = await execInContainer(['sed', '-i', '-E', pattern, `${OPENDKIM_DIR}/${file}`])
    if(res.exitCode !== 0) return false
  }
  return true
}
