import {useSyncExternalStore} from "react";
import {App} from "@capacitor/app";
import {Preferences} from "@capacitor/preferences";
import {BiometricAuth} from "@aparajita/capacitor-biometric-auth";
import {isNative} from "../platform.ts";

// Android app: a saved session (refresh token + offline mail) only opens after fingerprint/face or the
// device PIN, on every start and every return from the background. A fresh password login skips it.
// In the browser the app is never locked.

interface AppLockState {
  locked: boolean
  // the phone has no fingerprint/face and no screen lock, so there's nothing to check against
  unprotected: boolean
  error: string | null
}

let state: AppLockState = {locked: isNative, unprotected: false, error: null}
const listeners = new Set<() => void>()

function setState(next: Partial<AppLockState>) {
  state = {...state, ...next}
  listeners.forEach(l => l())
}

// the system prompt can pause and resume the app (the PIN screen is its own activity),
// which must not lock it again or start a second prompt
let prompting = false
let promptEndedAt = 0
const PROMPT_SETTLE_MS = 1500

const NOTICE_KEY = "app_lock_notice_shown"

export function markUnlocked() {
  setState({locked: false, error: null})
}

export async function unlock() {
  if (!isNative || prompting || !state.locked) return
  prompting = true
  try {
    const check = await BiometricAuth.checkBiometry()
    if (!check.isAvailable && !check.deviceIsSecure) {
      // nothing to unlock with: open, but tell the user once
      const {value} = await Preferences.get({key: NOTICE_KEY})
      if (!value) await Preferences.set({key: NOTICE_KEY, value: "1"})
      setState({locked: false, unprotected: !value, error: null})
      return
    }

    await BiometricAuth.authenticate({
      reason: "Unlock Mail",
      androidTitle: "Unlock Mail",
      androidSubtitle: "Use your fingerprint, face or screen lock",
      cancelTitle: "Cancel",
      allowDeviceCredential: true,
    })
    setState({locked: false, error: null})
  } catch (error) {
    const code = (error as {code?: string})?.code
    // cancelling just keeps the lock screen, other errors are shown
    const cancelled = code === "userCancel" || code === "appCancel" || code === "systemCancel"
    setState({error: cancelled ? null : (error as Error)?.message ?? "Couldn't unlock"})
  } finally {
    prompting = false
    promptEndedAt = Date.now()
  }
}

export function dismissUnprotectedNotice() {
  setState({unprotected: false})
}

export function initAppLock() {
  if (!isNative) return
  App.addListener("appStateChange", ({isActive}) => {
    if (prompting || Date.now() - promptEndedAt < PROMPT_SETTLE_MS) return
    if (!isActive) setState({locked: true, error: null})
  })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useAppLock() {
  return useSyncExternalStore(subscribe, () => state)
}
