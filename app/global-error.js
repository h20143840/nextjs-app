"use client"; // must be a client component

import "@/styles/globals.css";

// Last-resort error page: only used if the ROOT layout itself crashes
// (then error.js can't help, because it lives inside that layout).
// It replaces the whole page, so it needs its own <html> and <body>.
export default function GlobalError({ reset }) {
  return (
    <html lang="en-AU">
      <body className="flex min-h-dvh items-center justify-center bg-page p-6">
        <div className="card max-w-md text-center" role="alert">
          <h1 className="page-title">Something went wrong</h1>
          <p className="mb-6 text-muted">
            The app hit an unexpected error. Please try again.
          </p>
          <button type="button" className="btn-primary" onClick={() => reset()}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
