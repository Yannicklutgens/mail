import {api, isOfflineResponse} from "../api/client.ts";
import type {LoginError, LoginSuccess} from "../models/response/login.model.ts";
import {useSyncExternalStore} from "react";
import type {AuthState} from "../models/state.model.ts";
import {Role, type User} from "../models/user.model.ts";
import {resetMessages} from "../stores/Messages.store.ts";
import {Preferences} from "@capacitor/preferences";
import {isNative} from "../platform.ts";
import {clearOfflineData, setOfflineUser} from "../offline/db.ts";
import {markUnlocked} from "../stores/AppLock.store.ts";

let state: AuthState = {
  user: null,
  status: "loading"
};

let access_token: string | null = null;

const listeners = new Set<() => void>();

function setState(next: AuthState) {
  state = next;
  setOfflineUser(next.user?.id ?? null);
  listeners.forEach((l) => l());
}

// Android app: the refresh token can't be a cookie there (other origin), so it's kept with the
// last user in the app's private storage. The user is also what lets the app start offline.
const SESSION_KEY = "session";
interface StoredSession { refresh_token: string; user: User }

async function loadSession(): Promise<StoredSession | null> {
  if(!isNative) return null;
  const {value} = await Preferences.get({key: SESSION_KEY});
  return value ? JSON.parse(value) : null;
}

async function saveSession(data: LoginSuccess) {
  if(!isNative || !data.refresh_token) return;
  await Preferences.set({key: SESSION_KEY, value: JSON.stringify({refresh_token: data.refresh_token, user: data.user})});
}

async function clearSession() {
  if(!isNative) return;
  await Preferences.remove({key: SESSION_KEY});
  await clearOfflineData();
}

export async function login(username: string, password: string) {
  if(username.trim() === "" || password.trim() === "") {
    return false;
  }

  const res = await api.post("/auth/login", {username, password})

  if(res.status === 200) {
    const loginResponse: LoginSuccess = await res.json()
    await saveSession(loginResponse)
    // just typed the password, no need for the app lock right away
    markUnlocked()
    setState({ user: loginResponse.user, status: "authenticated"})
    access_token = loginResponse.access_token
    return true;
  } else if(isOfflineResponse(res)) {
    throw new Error("You're offline");
  } else {
    const loginErrorResponse: LoginError = await res.json()
    throw new Error(loginErrorResponse.message);
  }
}

export async function logout() {
  try {
    const session = await loadSession();
    await api.post("/auth/logout", session ? {refresh_token: session.refresh_token} : undefined);
  } catch {

  } finally {
    access_token = null;
    await clearSession()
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
      const session = await loadSession();
      const res = await api.post("/auth/me", session ? {refresh_token: session.refresh_token} : undefined);
      if (res.ok) {
        const data: LoginSuccess = await res.json();
        // the refresh token is replaced on every use
        await saveSession(data);
        access_token = data.access_token;
        setState({ user: data.user, status: "authenticated" });
        return true;
      } else if (isOfflineResponse(res) && session) {
        // Android app without a connection: carry on with the saved user and the offline cache.
        // The first request once online gets a 401 and comes back here for a real token.
        access_token = null;
        if (state.user?.id !== session.user.id) setState({ user: session.user, status: "authenticated" });
        return false;
      } else {
        access_token = null;
        if (session) await clearSession();
        setState({ user: null, status: "unauthenticated" });
        return false;
      }
    })().catch(async (error) => {
      // Never stay on "Loading...": an unexpected answer (not JSON, a broken proxy) is handled like no server.
      // A saved session (Android app) is kept, the user gets the offline cache; otherwise the login page.
      console.log("bootstrap failed:", error);
      access_token = null;
      const session = await loadSession().catch(() => null);
      if (session) {
        if (state.user?.id !== session.user.id) setState({ user: session.user, status: "authenticated" });
      } else {
        setState({ user: null, status: "unauthenticated" });
      }
      return false;
    }).finally(() => {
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