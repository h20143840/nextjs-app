import { Loader2 } from "lucide-react";

// Shown automatically by Next.js while a page's code is loading during
// navigation (it wraps each page in a <Suspense> boundary for us).
// The sidebar and layout stay on screen; only the page area shows this.
export default function Loading() {
  return (
    <div className="flex items-center gap-3 text-muted" role="status">
      <Loader2
        size={20}
        aria-hidden="true"
        className="motion-safe:animate-spin"
      />
      <span>Loading...</span>
    </div>
  );
}
