import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // The Android app can't use the relative /api of the website: without the backend address it would
  // call its own local file server and hang on "Loading...". Refuse to build it without one.
  if (mode === 'android' && !loadEnv(mode, process.cwd()).VITE_API_URL) {
    throw new Error('Set VITE_API_URL in .env.android (see .env.android.example) before building the Android app')
  }

  return {
    plugins: [react()],
  }
})
