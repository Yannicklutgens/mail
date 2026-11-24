const nodeEnv = process.env.NODE_ENV || "development";
const isProduction = nodeEnv === "production";

function required(name: string, devFallback?: string): string {
  const value = process.env[name];
  if (value) return value;
  if (!isProduction && devFallback !== undefined) return devFallback;
  throw new Error(`Missing required environment variable: ${name}`);
}

export const env = {
  nodeEnv,
  isProduction,
  appUrl: process.env.APPURL || "http://localhost:8080",
  // origins allowed to call the API with credentials; the Android app runs at https://localhost
  corsOrigins: (process.env.CORS_ORIGINS || "http://localhost:8080").split(",").map(o => o.trim()).filter(Boolean),

  db: {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "app_user",
    password: process.env.DB_PASSWORD || "app_password",
    database: process.env.DB_DATABASE || "app_db",
    ssl: process.env.DB_SSL === "true",
  },

  adminPassword: process.env.ADMIN_PASSWORD || "admin",
  jwtSecret: required("JWT_SECRET", "secret"),
  masterPassword: required("MASTER_PASSWORD", "masterPassword"),

  mail: {
    apiKey: required("API_KEY", "API_KEY"),
    smtp: {
      host: required("SMTP_HOST"),
      port: Number(process.env.SMTP_PORT) || 587,
    },
    imap: {
      host: required("IMAP_HOST"),
      port: Number(process.env.IMAP_PORT) || 993,
    },
    noreply: {
      username: process.env.NOREPLY_USERNAME || "Noreply",
      mail: required("NOREPLY_MAIL"),
      password: required("NOREPLY_PASSWORD"),
    }
  }
} as const;
