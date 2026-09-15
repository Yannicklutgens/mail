import {api} from "../api/client.ts";
import type {LoginError, LoginSuccess} from "../models/response/login.model.ts";
import {useSyncExternalStore} from "react";
import type {State} from "../models/state.model.ts";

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
    localStorage.setItem("refresh_token", loginResponse.refresh_token)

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
    const refresh_token = localStorage.getItem("refresh_token");
    await api.post("/auth/logout", {refresh_token});
  } catch {

  } finally {
    localStorage.removeItem("refresh_token")
    access_token = null;
    setState({user: null, status: "unauthenticated"})
  }
}
export async function bootstrap(): Promise<void> {
  const refresh_token = localStorage.getItem("refresh_token");
  if (refresh_token === null) {
    setState({ user: null, status: "unauthenticated" }); // ← now notifies listeners
    return;
  }
  const res = await api.post("/auth/me", {refresh_token});
  if (res.ok) {
    const data: LoginSuccess = await res.json();
    setState({ user: data.user, status: "authenticated" });
    access_token = data.access_token;
    localStorage.setItem("refresh_token", data.refresh_token)
  } else {
    setState({ user: null, status: "unauthenticated" });
    access_token = null;
    localStorage.removeItem("refresh_token")
  }
}

export function getAccessToken(): string | null {
  return access_token;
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