import { createPool, Pool, PoolConnection } from "mariadb";
import { readFileSync } from "fs";
import * as path from "path";
import {randomUUID} from "node:crypto";
import {hash} from "bcrypt";

const pool: Pool = createPool({
    host: process.env.DB_HOST || "localhost",
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306,
    user: process.env.DB_USER || "app_user",
    password: process.env.DB_PASSWORD || "app_password",
    database: process.env.DB_DB || "app_db",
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
            "password_hash": await hash(process.env.ADMIN_PASSWORD || "admin", 12),
            "role": "admin",
        }
    );
    console.log("DB setup complete");
}