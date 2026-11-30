"use client"; // error.js must be a client component (it uses the reset button)

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

// Shown automatically by Next.js when a page crashes while rendering
// (an unexpected JavaScript error). The sidebar and layout stay on screen;
// only the broken page is replaced by this.
//   error: the Error that was thrown
//   reset: tries to render the page again
export default function Error({ error, reset }) {
  useEffect(() => {
    // Keep the details in the console for debugging
    console.error(error);
  }, [error]);

  return (
    <div className="card mx-auto max-w-md text-center" role="alert">
      <AlertTriangle
        size={40}
        aria-hidden="true"
        className="mx-auto mb-4 text-danger"
      />
      <h1 className="page-title">Something went wrong</h1>
      <p className="mb-6 text-muted">
        This page hit an unexpected error. You can try again, or go back to the
        dashboard.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" className="btn-primary" onClick={() => reset()}>
          <RotateCcw size={16} aria-hidden="true" />
          Try again
        </button>
        <Link href="/" className="btn-secondary">
          Go to the dashboard
        </Link>
      </div>
    </div>
  );
}
