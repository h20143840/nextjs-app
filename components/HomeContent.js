"use client";

import Link from "next/link";
import { useIsLoggedIn } from "@/lib/useAuth";
import Dashboard from "@/components/Dashboard";

// Home page content:
//   null  (still checking sessionStorage) -> nothing, so there's no flash
//   true  (logged in)                     -> the dashboard
//   false (logged out)                    -> the welcome box
export default function HomeContent() {
  const isLoggedIn = useIsLoggedIn();

  if (isLoggedIn === null) return null;

  return isLoggedIn ? (
    <Dashboard />
  ) : (
    <section className="card flex flex-col items-center gap-6 text-center sm:p-12">
      <h1 className="text-3xl font-bold text-heading sm:text-4xl">
        Welcome to My<span className="text-primary">JamJar</span>
      </h1>
      <p className="max-w-xl text-muted">
        Keep track of projects, tasks, milestones and comments.
      </p>
      <Link href="/login" className="btn-primary">
        Log in to get started
      </Link>
    </section>
  );
}
