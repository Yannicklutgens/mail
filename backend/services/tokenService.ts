import { sign } from "jsonwebtoken";
import {UserRecord, User} from "../models/user.model";
import { getConnection } from "../db/database";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import {RefreshToken} from "../models/refresh-token.model";

export function generateRefreshToken(user: User): string {
  const token = randomBytes(32).toString('hex')

  const token_hash = hashToken(token)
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

  return token
}

export async function verifyRefreshToken(token: string): Promise<{user: UserRecord, token_new: string} | null> {
  const connection = getConnection();

  const token_hash = hashToken(token);

  try {
    const rows: {refresh_token: RefreshToken, user: UserRecord}[] = await connection.query({
      sql: "SELECT refresh_token.*, user.* FROM refresh_token INNER JOIN user ON user.id = refresh_token.user_id WHERE refresh_token.token_hash = :token_hash",
      nestTables: true
    }, {
      token_hash
    })
    if(rows.length > 0) {
      const user: UserRecord = rows[0].user;
      const refresh_token: RefreshToken = rows[0].refresh_token;

      if(refresh_token.expires_at.getTime() > Date.now()) {
        // Refresh token is not expired

        // Rotate refresh token
        const token_new = randomBytes(32).toString('hex')
        await connection.query("UPDATE refresh_token SET token_hash = :token_hash, expires_at = :expires_at WHERE id = :token_id", {
          "token_hash": hashToken(token_new),
          "expires_at": new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          "token_id": refresh_token.id
        })

        return {user, token_new}
      } else {
        // Remove refresh token when expired
        await connection.query("DELETE FROM refresh_token WHERE id = :token_id", {
          token_id: refresh_token.id
        })
      }

    } else {
      console.log("no valid refresh token found")
    }
  } catch (error) {
    console.log(error)
  }
  return null;
}

export async function invalidateRefreshToken(token: string) {
  try {

    const connection = getConnection();

    await connection.query("UPDATE refresh_token SET revoked_at = :now WHERE token_hash = :token_hash", {
      "now": new Date(),
      "token_hash": hashToken(token)
    })
    return true;
  } catch (error) {
    console.log(error)
    return false
  }
}

export function generateAccessToken(user: User): string {
  return sign({
    userid: user.id,
    role: user.role
  }, process.env.JWT_SECRET || 'secret', { expiresIn: '15m' });
}
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}