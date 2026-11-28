import Link from "next/link";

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

export default function HomePage() {
  return (
    <div className="space-y-10">
      <section className="flex flex-col items-center gap-6 rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12">
        <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">
          Welcome to My<span className="text-sky-500">JamJar</span>
        </h1>
        <p className="max-w-xl text-slate-600">
          Keep track of projects, tasks, milestones and comments.
        </p>
        <Link
          href="/login"
          className="rounded-lg bg-sky-600 px-5 py-2.5 font-medium text-white hover:bg-sky-500"
        >
          Log in to get started
        </Link>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-sky-400 hover:shadow-md"
          >
            <h2 className="mb-2 text-xl font-semibold text-slate-900">
              {s.title}
            </h2>
            <p className="text-slate-600">{s.text}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
