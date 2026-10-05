import {createHash, randomBytes, scryptSync} from "node:crypto";
import {createCipheriv, createDecipheriv} from "crypto";
import {env} from "../config/env";

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function encrypt(plaintext: string) {
  const masterPassword = env.masterPassword
  const salt = randomBytes(16);
  const iv = randomBytes(12);                       // never reuse an IV with the same key
  const key = scryptSync(masterPassword, salt, 32); // derive 256-bit key
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  // salt | iv | tag | ciphertext -> single base64 string
  return Buffer.concat([salt, iv, tag, data]).toString('base64');
}

export function decrypt(payload: string) {
  const masterPassword = env.masterPassword
  const buf = Buffer.from(payload, 'base64');
  const salt = buf.subarray(0, 16);
  const iv = buf.subarray(16, 28);
  const tag = buf.subarray(28, 44);
  const data = buf.subarray(44);
  const key = scryptSync(masterPassword, salt, 32);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  // throws if the master password is wrong or the data was modified
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}
