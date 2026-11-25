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
    ssl: env.db.ssl || undefined,
    connectionLimit: 5,
    namedPlaceholders: true,
    multipleStatements: true
});

// Run in order after init.sql, each one only once (tracked in _setup_log)
const MIGRATIONS = ["002_mailbox_servers", "003_mailbox_signature"];

export function getConnection(): Pool {
    return pool;
}

export function close(): void {
    pool.end();
}

export async function runSetupIfNeeded(): Promise<void> {
    await pool.query(`
    CREATE TABLE IF NOT EXISTS _setup_log (
      script_name VARCHAR(255) PRIMARY KEY,
      ran_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

    const alreadyRan = await pool.query(
    "SELECT 1 FROM _setup_log WHERE script_name = ?",
    ["init"]
    );

    if (alreadyRan.length > 0) {
        console.log("DB setup already applied, skipping");
    } else {
        await runInitialSetup();
    }

    for (const script of MIGRATIONS) {
        await runMigration(script);
    }
}

async function runMigration(name: string) {
    const ran = await pool.query("SELECT 1 FROM _setup_log WHERE script_name = ?", [name]);
    if (ran.length > 0) return;

    const sql = readFileSync(path.join(__dirname, `../db/migrations/${name}.sql`), "utf8");
    console.log(`Applying migration ${name}...`);
    await pool.query(sql);
    await pool.query("INSERT INTO _setup_log (script_name) VALUES (?)", [name]);
}

async function runInitialSetup() {

    const sqlPath = path.join(__dirname, "../db/migrations/init.sql");
    const sql = readFileSync(sqlPath, "utf8");

    console.log("Applying DB setup...");
    await pool.query(sql);
    await pool.query("INSERT INTO _setup_log (script_name) VALUES (?)", ["init"]);
    await pool.query("INSERT INTO user (id,username,password_hash,role) VALUES (:id, :username, :password_hash, :role)",
        {
            "id": randomUUID(),
            "username": "admin",
            "password_hash": await hash(env.adminPassword, 12),
            "role": "admin",
        }
    );
    if(!env.isProduction) {
      await pool.query("INSERT INTO user (id,username,password_hash,role) VALUES (:id, :username, :password_hash, :role)",
        {
          "id": randomUUID(),
          "username": "test",
          "password_hash": await hash("test", 12),
          "role": "user",
        }
      );
    }
    console.log("DB setup complete");
}