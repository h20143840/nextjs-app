import Link from "next/link";
import { FileQuestion } from "lucide-react";

export const metadata = {
  title: "Page not found",
};

// Shown automatically by Next.js for any URL that doesn't match a page
// (e.g. /projcts or /tasks/123/oops). Server component: no "use client".
export default function NotFound() {
  return (
    <div className="card mx-auto max-w-md text-center">
      <FileQuestion
        size={40}
        aria-hidden="true"
        className="mx-auto mb-4 text-muted"
      />
      <h1 className="page-title">Page not found</h1>
      <p className="mb-6 text-muted">
        The page you&apos;re looking for doesn&apos;t exist or has moved.
      </p>
      <Link href="/" className="btn-primary">
        Go to the dashboard
      </Link>
    </div>
  );
}
