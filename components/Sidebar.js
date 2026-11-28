"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout } from "@/lib/api";
import { useIsLoggedIn } from "@/lib/useAuth";

const links = [
  { href: "/", label: "Dashboard", public: true },
  { href: "/projects", label: "Projects" },
  { href: "/tasks", label: "Tasks" },
  { href: "/users", label: "Users" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const isLoggedIn = useIsLoggedIn();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  function isActive(href) {
    return href === "/" ? pathname === "/" : pathname.startsWith(href);
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  // While the mobile menu is open: Escape closes it, and the page behind can't scroll
  useEffect(() => {
    if (!menuOpen) return;

    function handleKey(e) {
      if (e.key === "Escape") setMenuOpen(false);
    }

    window.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  async function handleLogout() {
    closeMenu();
    setLoggingOut(true);
    await logout();
    setLoggingOut(false);
    router.push("/login");
  }

  return (
    <>
      {/* Mobile top bar: hidden from md (768px) up */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-sidebar px-4 py-3 md:hidden">
        <Link
          href="/"
          className="rounded text-lg font-bold text-white"
          onClick={closeMenu}
        >
          My<span className="text-accent">JamJar</span>
        </Link>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          aria-expanded={menuOpen}
          aria-controls="sidebar"
          className="rounded-lg p-2 text-2xl leading-none text-white hover:bg-sidebar-hover"
        >
          ☰
        </button>
      </header>

      {/* Dark backdrop behind the open menu; tap it to close */}
      {menuOpen ? (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 md:hidden"
          onClick={closeMenu}
          aria-hidden="true"
        />
      ) : null}

      {/* The sidebar: slides in on mobile, always visible from md up */}
      <aside
        id="sidebar"
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-sidebar px-4 py-6 transition-[transform,visibility] duration-200 motion-reduce:transition-none md:sticky md:top-0 md:z-auto md:visible md:h-dvh md:w-56 md:shrink-0 md:translate-x-0 ${
          menuOpen ? "visible translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        <div className="mb-8 flex items-center justify-between">
          <Link
            href="/"
            className="rounded px-2 text-xl font-bold text-white"
            onClick={closeMenu}
          >
            My<span className="text-accent">JamJar</span>
          </Link>
          <button
            type="button"
            onClick={closeMenu}
            aria-label="Close menu"
            className="rounded-lg p-2 text-xl leading-none text-white hover:bg-sidebar-hover md:hidden"
          >
            ✕
          </button>
        </div>

        <nav aria-label="Main" className="flex-1">
          <ul className="space-y-1">
            {links.map((link) => {
              const active = isActive(link.href);
              const allowed = isLoggedIn || link.public;

              return (
                <li key={link.href}>
                  {allowed ? (
                    <Link
                      href={link.href}
                      onClick={closeMenu}
                      aria-current={active ? "page" : undefined}
                      className={`block rounded-lg border-l-4 px-3 py-3 md:py-2 ${
                        active
                          ? "border-accent bg-sidebar-hover font-semibold text-accent"
                          : "border-transparent text-sidebar-text hover:bg-sidebar-hover hover:text-white"
                      }`}
                    >
                      {link.label}
                    </Link>
                  ) : (
                    <span
                      aria-disabled="true"
                      title="Log in to access"
                      className="flex cursor-not-allowed items-center justify-between rounded-lg border-l-4 border-transparent px-3 py-3 text-slate-500 md:py-2"
                    >
                      {link.label}
                      <span className="text-xs" aria-hidden="true"></span>
                      <span className="sr-only">(log in to access)</span>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        {isLoggedIn ? (
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="btn-primary py-3 text-center md:py-2"
          >
            {loggingOut ? "Logging out..." : "Logout"}
          </button>
        ) : (
          <Link
            href="/login"
            onClick={closeMenu}
            className="btn-primary py-3 text-center md:py-2"
          >
            Login
          </Link>
        )}
      </aside>
    </>
  );
}
