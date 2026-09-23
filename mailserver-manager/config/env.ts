const nodeEnv = process.env.NODE_ENV || "development";
const isProduction = nodeEnv === "production";


function required(name: string, devFallback?: string): string {
  const value = process.env[name];
  if (value) return value;
  if (!isProduction && devFallback !== undefined) return devFallback;
  throw new Error(`Missing required environment variable: ${name}`);
}
export const env = {
  apiKey: required("API_KEY", "API_KEY"),
  socketPath: process.env.SOCKET_PATH || "/var/run/docker.sock",
  mailContainer: process.env.MAIL_CONTAINER || "mailserver"
}