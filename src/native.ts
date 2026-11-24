import {App} from "@capacitor/app";
import {isNative} from "./platform.ts";
import {initNetwork} from "./stores/Network.store.ts";
import {initAppLock} from "./stores/AppLock.store.ts";

// Android app setup, does nothing in the browser
export function initNative() {
  if (!isNative) return;
  initNetwork();
  initAppLock();

  // hardware back button: back in the app's history, close the app on the first page
  App.addListener("backButton", ({canGoBack}) => {
    if (canGoBack) window.history.back();
    else App.exitApp();
  });
}
