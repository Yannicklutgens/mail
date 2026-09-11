import * as database from "../db/database";
import {User} from "../models/user.model"
import {compare, hash} from "bcrypt";
import {randomUUID, UUID} from "node:crypto";

async function getUserFromID(userID: UUID): Promise<User | null> {
    const connection = database.getConnection();
    try {
        const rows = await connection.query("SELECT * FROM user WHERE id = ?", [userID]);
        return rows.length > 0 ? rows[0] : null;
    } catch (error) {
        throw error;
    }
}

async function getUserFromUsername(username: string): Promise<User | null> {
    const connection = database.getConnection();
    try {
        const rows = await connection.query("SELECT * FROM user WHERE username = ?", [username]);
        return rows.length > 0 ? rows[0] : null;
    } catch (error) {
        throw error;
    }
}

async function login(username: string, password: string): Promise<boolean> {
    if (!username || !password) {
        return false;
    }
    const user = await getUserFromUsername(username);
    if (!user) {
        return false;
    }

    return await compare(password, user.password_hash);
}

async function createUser(username: string, password: string): Promise<boolean> {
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
        const result = await connection.query("INSERT INTO user (id,username, password_hash) VALUES (:id, :username, :password_hash)", { id,username, password_hash })
        console.log(result)

        return true

    } catch (error) {
        console.log(error);
        return false
    }
}

export const authService = {
    login,
    createUser
};