import {Browser} from "@capacitor/browser";
import {openCompose} from "./stores/Compose.store.ts";

// Android app: the WebView drops target=_blank links (no new windows), so links in a mail are opened here

// handed to Android as an intent (dialer, messages, maps)
const INTENT_SCHEMES = new Set(["tel:", "sms:", "geo:"]);

export function openLinkNative(href: string) {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return;
  }

  if (url.protocol === "http:" || url.protocol === "https:") {
    // a Custom Tab inside the app, back returns to the mail
    void Browser.open({url: url.href});
  } else if (url.protocol === "mailto:") {
    openMailto(url);
  } else if (INTENT_SCHEMES.has(url.protocol)) {
    // Capacitor doesn't load non-app urls in the WebView, it starts an ACTION_VIEW intent for them
    window.location.href = url.href;
  }
  // anything else (javascript:, data:, blob:, file:, ...) is ignored
}

// mailto:a@b.nl,c@d.nl?cc=...&subject=...&body=...
function openMailto(url: URL) {
  const params = new URLSearchParams(url.search);
  const get = (name: string) => {
    for (const [key, value] of params) if (key.toLowerCase() === name) return value;
    return "";
  };
  const to = [safeDecode(url.pathname), get("to")].filter(Boolean).join(", ");
  openCompose({to, cc: get("cc"), bcc: get("bcc"), subject: get("subject"), body: get("body")});
}

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
