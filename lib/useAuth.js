import { useSyncExternalStore } from "react";
import { getToken } from "./api";

function subscribe(callback) {
  window.addEventListener("auth-change", callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener("auth-change", callback);
    window.removeEventListener("storage", callback);
  };
}

function getSnapshot() {
  return getToken() !== null;
}

function getServerSnapshot() {
  return null;
}

export function useIsLoggedIn() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
