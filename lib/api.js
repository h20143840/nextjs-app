const API_URL = process.env.NEXT_PUBLIC_API_URL;
const WORKSPACE_ID = process.env.NEXT_PUBLIC_WORKSPACE_ID;
const INTEGRATION_NAME = process.env.NEXT_PUBLIC_INTEGRATION_NAME;

const TOKEN_KEY = "token";
const EMAIL_KEY = "email";

// ---------- Session helpers (sessionStorage) ----------

export function getToken() {
  // sessionStorage only exists in the browser, not on the server
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(TOKEN_KEY);
}

export function getEmail() {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(EMAIL_KEY);
}

export function saveSession(token, email) {
  sessionStorage.setItem(TOKEN_KEY, token);
  // Saved so we can find "my" user in GET /users later (for the dashboard)
  sessionStorage.setItem(EMAIL_KEY, email);
  window.dispatchEvent(new Event("auth-change"));
}

export function clearToken() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(EMAIL_KEY);
  window.dispatchEvent(new Event("auth-change"));
}

// ---------- Custom error ----------
// Carries the HTTP status and any 422 validation errors,
// so forms can show "Name is required" under the right field.
export class ApiError extends Error {
  constructor(message, status, errors = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

// ---------- The main request function ----------

export async function apiFetch(
  path,
  { method = "GET", body, auth = true } = {},
) {
  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
    "Workspaces-Identifier": WORKSPACE_ID,
    "X-Integration-Name": INTEGRATION_NAME,
  };

  const token = getToken();
  if (auth && token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      cache: "no-store",
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    // fetch only throws when the request never got a reply:
    // no internet, wrong URL, or a CORS block
    throw new ApiError(
      "Could not reach the server. Check your connection and try again.",
      0,
    );
  }

  // Read the reply safely; some replies may be empty or not JSON
  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  // 401 = token missing, wrong or expired -> back to login.
  // Skipped for the login request itself (auth: false), where a 401 means a wrong password.
  if (response.status === 401 && auth) {
    clearToken();

    throw new ApiError("Your session has expired. Please log in again.", 401);
  }

  if (!response.ok) {
    throw new ApiError(
      data?.message || `Request failed (error ${response.status})`,
      response.status,
      data?.errors || {},
    );
  }

  return data;
}

// ---------- Shortcuts ----------

export const api = {
  get: (path) => apiFetch(path),
  post: (path, body) => apiFetch(path, { method: "POST", body }),
  put: (path, body) => apiFetch(path, { method: "PUT", body }),
  delete: (path) => apiFetch(path, { method: "DELETE" }),
};

// ---------- Response shape helpers ----------
// Some endpoints return a bare array [...], others { data: [...], meta }.
// These always give you the actual list or item.

export function toList(json) {
  if (Array.isArray(json)) return json;
  return json?.data ?? [];
}

export function toItem(json) {
  return json?.data ?? json;
}

// ---------- Auth ----------

export async function login(email, password) {
  const data = await apiFetch("/auth/login", {
    method: "POST",
    auth: false,
    body: { email, password, workspace_type: "project_management" },
  });
  saveSession(data.token, email);
  return data;
}

export async function logout() {
  try {
    await apiFetch("/auth/logout", { method: "POST" });
  } catch {
  } finally {
    clearToken();
  }
}

export function firstErrors(errors = {}) {
  return Object.fromEntries(
    Object.entries(errors).map(([field, messages]) => [
      field,
      Array.isArray(messages) ? messages[0] : messages,
    ]),
  );
}
