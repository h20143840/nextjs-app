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
    <aside className="sticky top-0 flex h-dvh w-24 shrink-0 flex-col bg-sidebar px-2 py-6 md:w-56 md:px-4">
      <Link
        href="/"
        className="mb-8 rounded px-2 text-sm font-bold text-white md:text-xl"
      >
        Project<span className="text-accent">Hub</span>
      </Link>

      <nav aria-label="Main" className="flex-1">
        <ul className="space-y-1">
          {links.map((link) => {
            const active = isActive(link.href);
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`block rounded-lg border-l-4 px-2 py-3 text-sm md:px-3 md:py-2 md:text-base ${
                    active
                      ? "border-accent bg-sidebar-hover font-semibold text-accent"
                      : "border-transparent text-sidebar-text hover:bg-sidebar-hover hover:text-white"
                  }`}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <Link
        href="/login"
        className="btn-primary py-3 text-center text-sm md:py-2 md:text-base"
      >
        Login
      </Link>
    </aside>
  );
}
