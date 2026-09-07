import { createPool } from 'mariadb';
const pool = createPool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DB,
    connectionLimit: 5
});

let connection;

export async function startUp() {
    try {
        await pool.getConnection().then(conn => {
            connection = conn
            return conn
        });
    } catch (e) {
        throw e;
    }
}

export function getConnection() {
    return connection;
}

export function close() {
    connection.end();
}