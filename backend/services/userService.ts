import {User} from "../models/user.model";
import {getConnection} from "../db/database";

export async function getUsers(): Promise<User[] | null> {
  try {
    const connection = getConnection()
    const users: User[] = await connection.query("SELECT id, username, role, created_at FROM user")
    return users;
  } catch (e) {
    throw(e)
    return null
  }
}