import * as database from "../db/database";
import {UserRecord, User, Role} from "../models/user.model"
import {compare, hash} from "bcrypt";
import {randomUUID, UUID} from "node:crypto";
import {getConnection} from "../db/database";
import {Registration} from "../models/registration.model";

async function getUserFromID(userID: UUID): Promise<User | null> {
    const connection = database.getConnection();
    try {
        const rows = await connection.query("SELECT * FROM user WHERE id = ?", [userID]);
        return rows.length > 0 ? rows[0] : null;
    } catch (error) {
        throw error;
    }
}

async function getUserFromUsername(username: string): Promise<UserRecord | null> {
    const connection = database.getConnection();
    try {
        const rows = await connection.query("SELECT * FROM user WHERE username = ?", [username]);
        return rows.length > 0 ? rows[0] : null;
    } catch (error) {
        throw error;
    }
}

async function login(username: string, password: string): Promise<UserRecord | null> {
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

export async function createRegistration(username: string, email: string, role: Role): Promise<Registration | null> {
    const registration: Registration = {
        id: randomUUID(),
        username,
        email,
        role,
        created_at: new Date(),
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
        used_at: null
    }
    try {
        const connection = getConnection()
        await connection.query("INSERT INTO registration (id, username, email, role, created_at, expires_at, used_at) VALUES (:id, :username, :email, :role, :created_at, :expires_at, :used_at)", registration)

        return registration;

    } catch (error) {
        console.log(error)
    }

    return null;
}

export const authService = {
    getUserFromID,
    login,
    createUser
};