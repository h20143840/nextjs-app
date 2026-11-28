"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout } from "@/lib/api";
import { useIsLoggedIn } from "@/lib/useAuth";

const links = [
  { href: "/", label: "Home", public: true },
  { href: "/projects", label: "Projects" },
  { href: "/tasks", label: "Tasks" },
  { href: "/users", label: "Users" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const isLoggedIn = useIsLoggedIn();
  const [loggingOut, setLoggingOut] = useState(false);

  // Ternary: logged in = all links, logged out = public links only
  const visibleLinks = isLoggedIn ? links : links.filter((link) => link.public);

  function isActive(href) {
    return href === "/" ? pathname === "/" : pathname.startsWith(href);
  }

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
    setLoggingOut(false);
    router.push("/login");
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
          {visibleLinks.map((link) => {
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

      {/* Ternary: Logout button when logged in, Login link when not */}
      {isLoggedIn ? (
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="btn-primary py-3 text-center text-sm md:py-2 md:text-base"
        >
          {loggingOut ? "Logging out..." : "Logout"}
        </button>
      ) : (
        <Link
          href="/login"
          className="btn-primary py-3 text-center text-sm md:py-2 md:text-base"
        >
          Login
        </Link>
      )}
    </aside>
  );
}
