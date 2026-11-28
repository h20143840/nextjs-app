import { useSyncExternalStore } from "react";
import { getToken } from "./api";

// Re-run the check whenever login state changes
function subscribe(callback) {
  window.addEventListener("auth-change", callback); // sent by saveSession / clearToken
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener("auth-change", callback);
    window.removeEventListener("storage", callback);
  };
}

// In the browser: logged in if a token exists in sessionStorage
function getSnapshot() {
  return getToken() !== null;
}

// On the server there is no sessionStorage, so assume logged out
function getServerSnapshot() {
  return false;
}

export function useIsLoggedIn() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
