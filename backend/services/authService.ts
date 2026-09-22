import * as database from "../db/database";
import {UserRecord, Role} from "../models/user.model"
import {compare, hash} from "bcrypt";
import {randomUUID} from "node:crypto";

export async function getUserFromUsername(username: string): Promise<UserRecord | null> {
    const connection = database.getConnection();
    try {
        const rows = await connection.query("SELECT * FROM user WHERE username = ?", [username]);
        return rows.length > 0 ? rows[0] : null;
    } catch (error) {
        throw error;
    }
}

export async function login(username: string, password: string): Promise<UserRecord | null> {
    if (!username || !password) {
        return null;
    }
    const user = await getUserFromUsername(username);
    if (!user) {
        return null;
    }
    if(await compare(password, user.password_hash)) {
        return user;
    }

    return null;
}

export async function createUser(username: string, password: string, role: Role): Promise<boolean> {
    if (!username || !password) {
        return false;
    }
    const user = await getUserFromUsername(username);
    if (user) {
        return false;
    }

    const connection = database.getConnection()
    const password_hash = await hash(password, 12)

    const id = randomUUID().toString()
    try {
        const result = await connection.query("INSERT INTO user (id,username, password_hash, role) VALUES (:id, :username, :password_hash, :role)", { id,username, password_hash, role })
        console.log(result)

        return true

    } catch (error) {
        console.log(error);
        return false
    }
}
