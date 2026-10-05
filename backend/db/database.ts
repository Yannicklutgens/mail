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
        return;
    }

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