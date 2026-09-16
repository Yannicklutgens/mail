import {api} from "../api/client.ts";
import type {LoginError, LoginSuccess} from "../models/response/login.model.ts";
import {useSyncExternalStore} from "react";
import type {State} from "../models/state.model.ts";
import {Role} from "../models/user.model.ts";

let state: State = {
  user: null,
  status: "loading"
};

let access_token: string | null = null;

const listeners = new Set<() => void>();

function setState(next: State) {
  state = next;
  listeners.forEach((l) => l());
}


export async function login(username: string, password: string) {
  if(username.trim() === "" || password.trim() === "") {
    return false;
  }

  const res = await api.post("/auth/login", {username, password})


  if(res.status === 200) {
    const loginResponse: LoginSuccess = await res.json()
    console.log(loginResponse)
    setState({ user: loginResponse.user, status: "authenticated"})
    access_token = loginResponse.access_token

    // const test = await api.post("/auth/me", {refresh_token: loginResponse.refresh_token})
    // console.log(await test.json())
    return true;
  } else {
    const loginErrorResponse: LoginError = await res.json()
    throw new Error(loginErrorResponse.message);
  }
}

export async function logout() {
  try {
    await api.post("/auth/logout");
  } catch {

  } finally {
    access_token = null;
    setState({user: null, status: "unauthenticated"})
  }
}
// Shared in-flight request: parallel callers (e.g. StrictMode double effects) must not
// send the same refresh token twice, since the first request rotates it
let bootstrapPromise: Promise<void> | null = null;

export function bootstrap(): Promise<void> {
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      const res = await api.post("/auth/me");
      if (res.ok) {
        const data: LoginSuccess = await res.json();
        access_token = data.access_token;
        setState({ user: data.user, status: "authenticated" });
      } else {
        access_token = null;
        setState({ user: null, status: "unauthenticated" });
      }
    })().finally(() => {
      bootstrapPromise = null;
    });
  }
  return bootstrapPromise;
}

export function getAccessToken(): string | null {
  return access_token;
}

const roleHomes: Record<Role, string> = {
  [Role.ADMIN]: "/admin",
  [Role.USER]: "/"
}

export function getRoleHome(role: Role): string {
  return roleHomes[role] ?? "/login"
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return state;
}
export function useAuth() {
  return useSyncExternalStore(subscribe, getSnapshot);
}