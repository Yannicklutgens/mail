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

export async function verifyRefreshToken(token: string, userid: UUID) {
  const connection = getConnection();

  try {
    const rows = await connection.query({
      sql: "SELECT refresh_token.*, user.* FROM refresh_token INNER JOIN user ON user.id = refresh_token.user_id WHERE user.id = :userid",
      nestTables: true
    }, {
      userid
    })
    if(rows.length > 0) {
      console.log(rows[0])
      return rows[0]
    } else {
      console.log("no user with that id")
    }
  } catch (error) {
    console.log(error)
  }
  return null;
}

export function generateAccessToken(user: User): string {
  return sign({
    userid: user.id
  }, process.env.JWT_SECRET || 'secret', { expiresIn: '15m' });
}