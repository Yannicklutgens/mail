import {Role} from "../models/user.model"
import {randomBytes, randomUUID} from "node:crypto";
import {getConnection} from "../db/database";
import {Registration} from "../models/registration.model";
import {hashToken} from "../utils/hash";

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
