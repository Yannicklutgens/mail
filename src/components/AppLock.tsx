import {useEffect} from "react";
import {App} from "@capacitor/app";
import {Alert, Button} from "@jannes64/ui";
import {dismissUnprotectedNotice, unlock, useAppLock} from "../stores/AppLock.store.ts";
import {useAuth} from "../services/authService.ts";
import {isNative} from "../platform.ts";
import "./AppLock.css";

// Covers the whole app while a saved session is locked (Android app only), see AppLock.store.
// Nothing of the app is rendered underneath, so no mail shows behind it.
export default function AppLock({children}: {children: React.ReactNode}) {
  const {locked, unprotected, error} = useAppLock()
  const {status} = useAuth()
  const showLock = isNative && locked && status === "authenticated"

  // ask right away when the lock appears, and again whenever the app comes back to the front
  useEffect(() => {
    if (!showLock) return
    unlock()
    const listener = App.addListener("resume", () => unlock())
    return () => { listener.then(l => l.remove()) }
  }, [showLock])

  if (showLock) {
    return (
      <div className="app-lock">
        <img src="/favicon.svg" alt="" className="app-lock-logo" />
        <h1>Mail is locked</h1>
        <p className="muted">Unlock with your fingerprint, face or screen lock.</p>
        {error && <p className="error-text">{error}</p>}
        <Button variant="primary" icon="lock-open" onClick={() => unlock()}>Unlock</Button>
      </div>
    )
  }

  return <>
    {unprotected && (
      <Alert tone="warning" className="app-lock-notice">
        This phone has no screen lock, so the app can't be locked. Set up a fingerprint or PIN to protect your mail.
        <Button borderless icon="close" label="Dismiss" onClick={dismissUnprotectedNotice} />
      </Alert>
    )}
    {children}
  </>
}
