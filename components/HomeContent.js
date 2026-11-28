"use client";

import Link from "next/link";
import { useIsLoggedIn } from "@/lib/useAuth";

const sections = [
  {
    href: "/projects",
    title: "Projects",
    text: "Create projects and manage their milestones and comments.",
  },
  {
    href: "/tasks",
    title: "Tasks",
    text: "Assign tasks, set due dates and tick off checklist items.",
  },
  {
    href: "/users",
    title: "Users",
    text: "See who is in the workspace and what they are working on.",
  },
];

export default function HomeContent() {
  const isLoggedIn = useIsLoggedIn();

  return (
    <div className="space-y-10">
      <section className="card flex flex-col items-center gap-6 text-center sm:p-12">
        <h1 className="text-3xl font-bold text-heading sm:text-4xl">
          Welcome to Project<span className="text-primary">Hub</span>
        </h1>
        <p className="max-w-xl text-muted">
          {isLoggedIn
            ? "Choose a section below to get started."
            : "Keep track of projects, tasks, milestones and comments."}
        </p>
        {isLoggedIn ? null : (
          <Link href="/login" className="btn-primary">
            Log in to get started
          </Link>
        )}
      </section>

      {isLoggedIn ? (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sections.map((s) => (
            <Link
              key={s.href}
              href={s.href}
              className="card motion-safe:transition hover:border-accent hover:shadow-md"
            >
              <h2 className="mb-2 text-xl font-semibold text-heading">
                {s.title}
              </h2>
              <p className="text-muted">{s.text}</p>
            </Link>
          ))}
        </section>
      ) : null}
    </div>
  );
}
