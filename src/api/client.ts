import {bootstrap, getAccessToken} from "../services/authService.ts";
import {API_BASE, isNative} from "../platform.ts";
import {isDeviceOffline, reportServerReachable} from "../stores/Network.store.ts";

async function request(
    method: string,
    path: string,
    body?: unknown,
    long = false
): Promise<Response> {
  const res = await send(method, path, body, long)

  if(res.status === 401 && !path.startsWith("/auth/")) {
    if(await bootstrap()) return await send(method, path, body, long);
  }
  return res;
}

async function send(
  method: string,
  path: string,
  body?: unknown,
  // file uploads and downloads: a big file over mobile data takes a while
  long = false
): Promise<Response> {
  let headers: any = {}

  // a Blob is sent as is (file uploads), anything else as json
  const raw = body instanceof Blob
  if(body !== undefined) {
    headers["Content-Type"] = raw ? "application/octet-stream" : "application/json"
  }
  const token = getAccessToken();
  if(token !== null) {
    headers["Authorization"] = `Bearer ${token}`
  }

  if(isNative) {
    // lets the backend hand the refresh token over in the body instead of a cookie
    headers["X-Client"] = "native"
    // no connection at all: don't wait for the request to time out.
    // Changes are never queued, the UI disables them while offline.
    if(isDeviceOffline()) return offlineResponse()
  }

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      credentials: "include",
      headers,
      body: raw ? body : body !== undefined ? JSON.stringify(body) : undefined,
      // app: an unreachable server shouldn't keep a request (and the screen) waiting for minutes
      signal: isNative ? AbortSignal.timeout(long ? FILE_TIMEOUT : REQUEST_TIMEOUT) : undefined,
    });
    reportServerReachable(true)
    return res
  } catch (error) {
    // network error or timeout: no connection or the server is down
    if(!isNative) throw error
    reportServerReachable(false)
    return offlineResponse()
  }
}

const REQUEST_TIMEOUT = 15000
const FILE_TIMEOUT = 120000

// Stand-in response for a request that couldn't reach the server (Android app only), see isOfflineResponse
const offlineResponses = new WeakSet<Response>()

function offlineResponse() {
  const res = new Response(JSON.stringify({message: "You're offline"}), {
    status: 503,
    headers: {"Content-Type": "application/json"},
  })
  offlineResponses.add(res)
  return res
}

export function isOfflineResponse(res: Response) {
  return offlineResponses.has(res)
}

export const api = {
  get: (path: string) => request("GET", path),
  post: (path: string, body?: unknown) => request("POST", path, body),
  put: (path: string, body?: unknown) => request("PUT", path, body),
  patch: (path: string, body?: unknown) => request("PATCH", path, body),
  delete: (path: string) => request("DELETE", path),
  upload: (path: string, file: Blob) => request("POST", path, file, true),
  download: (path: string) => request("GET", path, undefined, true),
};
