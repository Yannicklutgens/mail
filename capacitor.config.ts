import type { CapacitorConfig } from "@capacitor/cli";

// Android app: wraps the normal Vite build (dist/), it does NOT load the website (no server.url).
// The backend address comes from VITE_API_URL in .env.android, see .env.android.example.
const config: CapacitorConfig = {
  appId: "nl.jannes64.mail",
  appName: "Mail",
  webDir: "dist",
  server: {
    // the app runs at https://localhost, add that to CORS_ORIGINS on the backend
    androidScheme: "https",
  },
};

export default config;
