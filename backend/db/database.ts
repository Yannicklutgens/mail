import { createPool, Pool, PoolConnection } from "mariadb";
import { readFileSync } from "fs";
import * as path from "path";
import {randomUUID} from "node:crypto";
import {hash} from "bcrypt";
import { env } from "../config/env";

const pool: Pool = createPool({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
    connectionLimit: 5,
    namedPlaceholders: true,
    multipleStatements: true
});

let connection: PoolConnection;

export async function startUp(): Promise<void> {
    try {
        await pool.getConnection().then(async (conn) => {
            connection = conn;
            await runSetupIfNeeded()
            return conn;
        });
    } catch (e) {
        throw e;
    }
}

export function getConnection(): PoolConnection {
    return connection;
}

export function close(): void {
    connection.end();
}

async function runSetupIfNeeded(): Promise<void> {
    await connection.query(`
    CREATE TABLE IF NOT EXISTS _setup_log (
      script_name VARCHAR(255) PRIMARY KEY,
      ran_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

    const alreadyRan = await connection.query(
    "SELECT 1 FROM _setup_log WHERE script_name = ?",
    ["init"]
    );

    if (alreadyRan.length > 0) {
        console.log("DB setup already applied, skipping");
        return;
    }

    const sqlPath = path.join(__dirname, "../db/migrations/init.sql");
    const sql = readFileSync(sqlPath, "utf8");

    console.log("Applying DB setup...");
    await connection.query(sql);
    await connection.query("INSERT INTO _setup_log (script_name) VALUES (?)", ["init"]);
    await connection.query("INSERT INTO user (id,username,password_hash,role) VALUES (:id, :username, :password_hash, :role)",
        {
            "id": randomUUID(),
            "username": "admin",
            "password_hash": await hash(env.adminPassword, 12),
            "role": "admin",
        }
    );
    console.log("DB setup complete");
}