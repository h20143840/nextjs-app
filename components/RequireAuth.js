"use client";

import Link from "next/link";
import { useIsLoggedIn } from "@/lib/useAuth";

export default function RequireAuth({ children }) {
  const isLoggedIn = useIsLoggedIn();

  if (isLoggedIn === null) {
    return (
      <p className="text-muted" role="status">
        Loading...
      </p>
    );
  }

  return isLoggedIn ? (
    children
  ) : (
    <div className="card mx-auto max-w-md text-center">
      <h1 className="page-title">Please log in</h1>
      <p className="mb-6 text-muted">
        <p className="mb-6 text-muted">
          You need to be logged in to view this page. If you were logged in,
          your session may have expired.
        </p>
      </p>
      <Link href="/login" className="btn-primary">
        Log in
      </Link>
    </div>
  );
}
