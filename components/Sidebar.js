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
    <aside className="sticky top-0 flex h-screen w-24 shrink-0 flex-col bg-sidebar px-2 py-6 md:w-56 md:px-4">
      <Link
        href="/"
        className="mb-8 px-2 text-xs font-bold text-white md:text-xl"
      >
        My<span className="text-accent">JamJar</span>
      </Link>

      <nav className="flex-1">
        <ul className="space-y-1">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className={`block rounded-lg border-l-4 px-2 py-2 text-xs md:px-3 md:text-base ${
                  isActive(link.href)
                    ? "border-accent bg-sidebar-hover font-semibold text-accent"
                    : "border-transparent text-sidebar-text hover:bg-sidebar-hover hover:text-white"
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
        className="btn-primary text-center text-xs md:text-base"
      >
        Login
      </Link>
    </aside>
  );
}
