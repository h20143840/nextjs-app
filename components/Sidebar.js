"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Home" },
  { href: "/projects", label: "Projects" },
  { href: "/tasks", label: "Tasks" },
  { href: "/users", label: "Users" },
];

export default function Sidebar() {
  const pathname = usePathname();

  function isActive(href) {
    return href === "/" ? pathname === "/" : pathname.startsWith(href);
  }

  return (
    <aside className="sticky top-0 flex h-screen w-24 shrink-0 flex-col bg-slate-900 px-2 py-6 md:w-56 md:px-4">
      <Link
        href="/"
        className="mb-8 px-2 text-xs font-bold text-white md:text-xl"
      >
        My<span className="text-sky-400">JamJar</span>
      </Link>

      <nav className="flex-1">
        <ul className="space-y-1">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className={`block rounded-lg border-l-4 px-2 py-2 text-xs md:px-3 md:text-base ${
                  isActive(link.href)
                    ? "border-sky-400 bg-slate-800 font-semibold text-sky-400"
                    : "border-transparent text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <Link
        href="/login"
        className="block rounded-lg bg-sky-500 px-2 py-2 text-center text-xs font-medium text-white hover:bg-sky-400 md:text-base"
      >
        Login
      </Link>
    </aside>
  );
}
