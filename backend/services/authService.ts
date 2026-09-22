import * as database from "../db/database";
import {UserRecord, User, Role} from "../models/user.model"
import {compare, hash} from "bcrypt";
import {randomBytes, randomUUID, UUID} from "node:crypto";
import {getConnection} from "../db/database";
import {Registration} from "../models/registration.model";
import {hashToken} from "./tokenService";

export async function getUserFromID(userID: UUID): Promise<UserRecord | null> {
    const connection = database.getConnection();
    try {
        const rows = await connection.query("SELECT * FROM user WHERE id = ?", [userID]);
        return rows.length > 0 ? rows[0] : null;
    } catch (error) {
        throw error;
    }
}

export async function getUserFromUsername(username: string): Promise<UserRecord | null> {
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

export async function createRegistration(email: string, role: Role): Promise<string | null> {
    const token = randomBytes(32).toString('hex')
    const registration: Registration = {
        id: randomUUID(),
        email,
        role: role || Role.USER,
        token_hash: hashToken(token),
        created_at: new Date(),
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
        used_at: null
    }
    try {
        const connection = getConnection()
        await connection.query("INSERT INTO registration (id, email, role, token_hash, created_at, expires_at, used_at) VALUES (:id, :email, :role, :token_hash, :created_at, :expires_at, :used_at)", registration)

        return token;

    } catch (error) {
        console.log(error)
    }

    return null;
}

export async function getRegistration(token: string): Promise<Registration | false | null> {
    const token_hash = hashToken(token)
    try {
        const connection = getConnection();
        const result = await connection.query("SELECT * FROM registration WHERE token_hash = :token_hash", {
            token_hash
        })

        if(result.length == 0) {
            return false
        } else {
            const registration = result[0] as Registration
            if(registration.used_at !== null) return false;
            if(registration.expires_at.getTime() < Date.now()) return false;
            return registration;
        }
    } catch (error) {
        console.log(error)
        return null
    }
}

export async function invalidateRegistrationToken(token: string) {
    const token_hash = hashToken(token);
    try {
        const connection = getConnection();
        await connection.query("UPDATE registration SET used_at = :used_at WHERE token_hash = :token_hash", {
            used_at: new Date(),
            token_hash
        })
        return true;
    } catch (error) {
        console.log(error)
        return false
    }
}

export const authService = {
    login,
    createUser
};