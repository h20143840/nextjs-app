"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { login, logout } from "@/lib/api";
import { useIsLoggedIn } from "@/lib/useAuth";

// ---------- Logging out ----------
// The Sidebar saves sessionStorage "loggingOut" = "1", then comes here.
// This page then logs out, so the page you were on never sees the token
// disappear (which used to flash its "Please log in" card).
// Read with useSyncExternalStore (like useIsLoggedIn): false on the server,
// the real value in the browser, and re-read on every "auth-change" event.
const LOGGING_OUT_KEY = "loggingOut";

function subscribe(onChange) {
  window.addEventListener("auth-change", onChange);
  return () => window.removeEventListener("auth-change", onChange);
}

function readLoggingOut() {
  return sessionStorage.getItem(LOGGING_OUT_KEY) === "1";
}

export default function LoginPage() {
  const router = useRouter();
  const isLoggedIn = useIsLoggedIn();

  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [justLoggedIn, setJustLoggedIn] = useState(false);

  const loggingOut = useSyncExternalStore(
    subscribe,
    readLoggingOut,
    () => false,
  );

  // Finish logging out here, after leaving the page you were on
  useEffect(() => {
    if (!loggingOut) return;

    async function finishLogout() {
      await logout(); // tells the API, then always clears the token
      // Only now remove the flag. Until this point the page keeps showing
      // "Logging out...", even if it re-renders in the meantime.
      sessionStorage.removeItem(LOGGING_OUT_KEY);
      // Tell useSyncExternalStore to read the flag again -> the form appears
      window.dispatchEvent(new Event("auth-change"));
    }

    finishLogout();
  }, [loggingOut]);

  // Update the field being typed in, and clear its error
  function handleChange(e) {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    setErrors({ ...errors, [name]: undefined });
  }

  // Check the form before sending it to the API
  function validate() {
    const newErrors = {};
    if (!form.email.trim()) {
      newErrors.email = "Email is required.";
    } else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      newErrors.email = "Enter a valid email address.";
    }
    if (!form.password) {
      newErrors.password = "Password is required.";
    }
    return newErrors;
  }

  async function handleSubmit(e) {
    e.preventDefault(); // stop the browser reloading the page
    setMessage("");

    const newErrors = validate();
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    setSubmitting(true);
    // Set BEFORE login(): login() saves the token, which makes isLoggedIn true
    // straight away. This keeps the form on screen (not "You are logged in")
    // until we've moved to the next page.
    setJustLoggedIn(true);
    try {
      await login(form.email.trim(), form.password);
      // replace (not push): Back after logging in won't return to /login
      router.replace("/");
      // No setSubmitting(false) here: the button keeps saying "Logging in..."
      // until the next page appears
    } catch (err) {
      setJustLoggedIn(false);
      setSubmitting(false);
      if (err.status === 401 || err.status === 422) {
        setMessage(err.message || "Email or password is incorrect.");
      } else {
        setMessage(err.message);
      }
    }
  }

  if (loggingOut) {
    return (
      <div className="card mx-auto max-w-md text-center" role="status">
        <p className="text-muted">Logging out...</p>
      </div>
    );
  }

  // Ternary: already logged in? Show a message instead of the form.
  return isLoggedIn && !justLoggedIn ? (
    <div className="card mx-auto max-w-md text-center">
      <h1 className="page-title">You are logged in</h1>
      <Link href="/" className="btn-primary">
        Go to home
      </Link>
    </div>
  ) : (
    <div className="card mx-auto max-w-md">
      <h1 className="page-title">Log in</h1>

      {message ? (
        <p role="alert" className="alert-error">
          {message}
        </p>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            className="input"
            value={form.email}
            onChange={handleChange}
            aria-invalid={errors.email ? "true" : "false"}
            aria-describedby={errors.email ? "email-error" : undefined}
          />
          {errors.email ? (
            <p id="email-error" className="error-text">
              {errors.email}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="password" className="label">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            className="input"
            value={form.password}
            onChange={handleChange}
            aria-invalid={errors.password ? "true" : "false"}
            aria-describedby={errors.password ? "password-error" : undefined}
          />
          {errors.password ? (
            <p id="password-error" className="error-text">
              {errors.password}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          className="btn-primary w-full"
          disabled={submitting}
        >
          {submitting ? "Logging in..." : "Log in"}
        </button>
      </form>
    </div>
  );
}
