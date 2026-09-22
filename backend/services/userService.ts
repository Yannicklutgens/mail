import {User, UserRecord} from "../models/user.model";
import * as database from "../db/database";
import {getConnection} from "../db/database";
import {UUID} from "node:crypto";

export async function getUserRecordFromID(userID: UUID): Promise<UserRecord | null> {
    const connection = database.getConnection();
    try {
        const rows = await connection.query("SELECT * FROM user WHERE id = ?", [userID]);
        return rows.length > 0 ? rows[0] : null;
    } catch (error) {
        throw error;
    }
}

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

export async function getUserFromID(id: UUID): Promise<User | null> {
  try {
    const connection = getConnection()
    const user: User[] = await connection.query("SELECT id, username, role, created_at FROM user WHERE id = :id", {
      id
    })
    return user[0];
  } catch (e) {
    console.log(e)
    return null
  }
}

export async function updateUser(user: User) {
  try {
    const connection = getConnection()
    await connection.query("UPDATE user SET username = :username, role = :role WHERE id = :id", user)
    return true
  } catch (e) {
    console.log(e)
    return false
  }
}

export async function deleteUser(id: string) {
  try {
    const connection = getConnection()
    await connection.query("DELETE FROM user WHERE id = :id", {
      id
    })
    return true
  } catch (e) {
    console.log(e)
    return false
  }
}