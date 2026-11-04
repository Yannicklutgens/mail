import {api} from "../api/client.ts";
import type {LoginError, LoginSuccess} from "../models/response/login.model.ts";
import {useSyncExternalStore} from "react";
import type {AuthState} from "../models/state.model.ts";
import {Role} from "../models/user.model.ts";
import {resetMessages} from "../stores/Messages.store.ts";

let state: AuthState = {
  user: null,
  status: "loading"
};

let access_token: string | null = null;

const listeners = new Set<() => void>();

function setState(next: AuthState) {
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
    resetMessages()
    setState({user: null, status: "unauthenticated"})
  }
}

export async function getRegistrationRequest(token: string): Promise<boolean> {
  try {
    const req = await api.get("/auth/registration/" + token);
    return req.status === 200;
  } catch (e) {
    return false
  }
}

export async function register(token: string, username: string, password: string) {
  if(username.trim() == "" || password.trim() == "") {
    throw new Error("Username or password cannot be empty")
  }
  const req = await api.post("/auth/registration/" + token, {
    username, password
  });

  if(req.status === 200) {
    return true;
  } else if (req.status === 409) {
    throw new Error("Username is already taken")
  } else {
    throw new Error("Something went wrong")
  }

}

let bootstrapPromise: Promise<boolean> | null = null;

export function bootstrap(): Promise<boolean> {
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      const res = await api.post("/auth/me");
      if (res.ok) {
        const data: LoginSuccess = await res.json();
        access_token = data.access_token;
        console.log(access_token)
        setState({ user: data.user, status: "authenticated" });
        return true;
      } else {
        access_token = null;
        setState({ user: null, status: "unauthenticated" });
        return false;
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
  [Role.USER]: "/mail/"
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