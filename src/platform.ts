import {Capacitor} from "@capacitor/core";

// true inside the Android app (Capacitor), false in the browser
export const isNative = Capacitor.isNativePlatform();

// The web app is served next to the API (nginx forwards /api). The Android app runs at https://localhost,
// so it needs the full backend address, set with VITE_API_URL in .env.android.
const configured = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, "");
export const API_BASE = isNative && configured ? configured : "/api";
