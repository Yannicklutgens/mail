import { getAccessToken } from "../services/authService.ts";

async function request(
    method: string,
    path: string,
    body?: unknown
): Promise<Response> {

  let headers: any = {}

  if(body !== undefined) {
    headers["Content-Type"] = "application/json"
  }
  const token = getAccessToken();
  if(token !== null) {
    headers["Authorization"] = `Bearer ${token}`
  }

  return await fetch(`/api${path}`, {
    method,
    credentials: "include",
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export const api = {
  get: (path: string) => request("GET", path),
  post: (path: string, body?: unknown) => request("POST", path, body),
  put: (path: string, body?: unknown) => request("PUT", path, body),
  patch: (path: string, body?: unknown) => request("PATCH", path, body),
  delete: (path: string) => request("DELETE", path),
};
