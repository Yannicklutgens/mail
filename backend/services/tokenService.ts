import { sign } from "jsonwebtoken";
import { User } from "../models/user.model";
import { getConnection } from "../db/database";
import {randomBytes, randomUUID, UUID} from "node:crypto";
import {hash} from "bcrypt";

export function generateRefreshToken(user: User): string {
  const token = randomBytes(32).toString('hex')

  hash(token, 12).then(token_hash => {
    try {
      const connection = getConnection();
      connection.query("INSERT INTO refresh_token (id, user_id, token_hash, expires_at) VALUES (:id, :user_id, :token_hash, :expires_at)", {
        "id": randomUUID(),
        "user_id": user.id,
        "token_hash": token_hash,
        "expires_at": new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      })
    } catch(error) {
      console.log(error)
    }
  })
  return token
}

export function verifyRefreshToken(token: string): User | null {
  return null;
}

export function generateAccessToken(user: User): string {
  return sign({
    userid: user.id,
    role: user.role
  }, process.env.JWT_SECRET || 'secret', { expiresIn: '15m' });
}