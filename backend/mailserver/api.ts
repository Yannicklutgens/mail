import {env} from "../config/env";

async function request(
    method: string,
    path: string,
    body?: unknown
): Promise<Response> {

  let headers: any = {}

  if(body !== undefined) {
    headers["Content-Type"] = "application/json"
  }
  const token = env.mail.apiKey;
  headers["Authorization"] = `Bearer ${token}`

  return await fetch(`http://mailserver-manager:3000${path}`, {
    method,
    credentials: "include",
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export const mailserver = {
  get: (path: string) => request("GET", path),
  post: (path: string, body?: unknown) => request("POST", path, body),
  put: (path: string, body?: unknown) => request("PUT", path, body),
  patch: (path: string, body?: unknown) => request("PATCH", path, body),
  delete: (path: string) => request("DELETE", path),
};
