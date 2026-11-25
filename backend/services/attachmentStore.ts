import {randomUUID} from "node:crypto";

// Files uploaded in the compose window, kept in memory until a draft save or send picks them up.
// After the first draft save the frontend references the attachment in the draft instead,
// so these only need to live for a short while.
const TTL = 2 * 60 * 60 * 1000
const USER_LIMIT = 100 * 1024 * 1024
export const MAX_UPLOAD_SIZE = 25 * 1024 * 1024

interface StoredUpload {
  userid: string
  filename: string
  contentType: string
  content: Buffer
  expires: number
}

const uploads = new Map<string, StoredUpload>()

setInterval(() => {
  const now = Date.now()
  for(const [id, upload] of uploads) {
    if(upload.expires < now) uploads.delete(id)
  }
}, 10 * 60 * 1000).unref()

function userUsage(userid: string) {
  let total = 0
  for(const upload of uploads.values()) {
    if(upload.userid === userid) total += upload.content.length
  }
  return total
}

// the id, or null when the user has too much uploaded already
export function storeUpload(userid: string, filename: string, contentType: string, content: Buffer) {
  if(userUsage(userid) + content.length > USER_LIMIT) return null
  const id = randomUUID()
  uploads.set(id, {userid, filename, contentType, content, expires: Date.now() + TTL})
  return id
}

export function getUpload(userid: string, id: string) {
  const upload = uploads.get(id)
  if(!upload || upload.userid !== userid || upload.expires < Date.now()) return null
  upload.expires = Date.now() + TTL
  return upload
}
