import {useSyncExternalStore} from "react";
import {Network} from "@capacitor/network";
import {API_BASE, isNative} from "../platform.ts";

// Online = the phone has a connection AND the server answered the last request.
// Only used by the Android app; in the browser this is always true.

// tooltip for actions that are disabled while offline
export const OFFLINE_LABEL = "Not available offline";

let connected = true;
let serverReachable = true;
let online = true;

const listeners = new Set<() => void>();
const reconnectListeners = new Set<() => void>();

function update() {
  const next = connected && serverReachable;
  if (next === online) return;
  online = next;
  listeners.forEach(l => l());
  if (online) reconnectListeners.forEach(l => l());
  if (!online) startProbe();
}

export function isOnline() {
  return online;
}

// the phone itself has no connection, requests can be skipped right away
export function isDeviceOffline() {
  return !connected;
}

// called by the API client after every request
export function reportServerReachable(reachable: boolean) {
  if (!isNative || serverReachable === reachable) return;
  serverReachable = reachable;
  update();
}

// called once the connection is back, e.g. to reload what came from the offline cache
export function onReconnect(listener: () => void) {
  reconnectListeners.add(listener);
  return () => reconnectListeners.delete(listener);
}

// While the server is unreachable but the phone is online, check every 15s whether it's back.
// Any HTTP answer counts, even a 404.
let probeTimer: ReturnType<typeof setInterval> | null = null;
function startProbe() {
  if (probeTimer) return;
  probeTimer = setInterval(async () => {
    if (online) {
      clearInterval(probeTimer!);
      probeTimer = null;
      return;
    }
    if (!connected) return;
    try {
      await fetch(API_BASE + "/", {method: "HEAD"});
      reportServerReachable(true);
    } catch {
      // still down
    }
  }, 15000);
}

export function initNetwork() {
  if (!isNative) return;
  Network.getStatus().then(status => {
    connected = status.connected;
    update();
  });
  Network.addListener("networkStatusChange", status => {
    connected = status.connected;
    // a new connection: give the server another chance
    if (connected) serverReachable = true;
    update();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useOnline() {
  return useSyncExternalStore(subscribe, isOnline);
}
