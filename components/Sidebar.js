"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Menu, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { getEmail } from "@/lib/api";
import { useIsLoggedIn } from "@/lib/useAuth";
import { fetchAllUsers } from "@/lib/users";
import { emailOf, initials } from "@/lib/people";

// Logo + name, used in the mobile top bar and the sidebar.
// alt="" because the name is written right next to it (no need to read it twice).
function Brand({ size }) {
  return (
    <>
      <Image src="/logo.svg" alt="" width={size} height={size} />
      <span>
        My<span className="text-accent">JamJar</span>
      </span>
    </>
  );
}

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

  // The logged-in user, for the card above Log out: { email, user }.
  // There is no "current user" endpoint, so we find the user whose email
  // matches the one saved at login. `user` stays null if no match is found.
  const [me, setMe] = useState(null);

  useEffect(() => {
    if (!isLoggedIn) return;
    let ignore = false;

    async function loadMe() {
      const email = getEmail()?.toLowerCase() ?? "";
      try {
        const users = await fetchAllUsers();
        if (!ignore) {
          setMe({
            email,
            user: users.find((u) => emailOf(u) === email) ?? null,
          });
        }
      } catch {
        // Couldn't load users: the card falls back to showing the email
        if (!ignore) setMe({ email, user: null });
      }
    }

    loadMe();
    return () => {
      ignore = true;
    };
  }, [isLoggedIn]);

  // Only trust `me` if it belongs to the account logged in right now
  const currentEmail = isLoggedIn ? (getEmail()?.toLowerCase() ?? "") : "";
  const myCard = me && me.email === currentEmail ? me : null;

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

  // Go to the login page FIRST, and log out there.
  // If we cleared the token here, the page you're on would flash its
  // "Please log in" card before the navigation finished.
  // The flag tells the login page to finish logging out (see app/login/page.js).
  // replace (not push): Back won't return to the page you logged out from.
  function handleLogout() {
    closeMenu();
    sessionStorage.setItem("loggingOut", "1");
    router.replace("/login");
  }

  return (
    <>
      {/* Mobile top bar: hidden from md (768px) up */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-sidebar px-4 py-3 md:hidden">
        <Link
          href="/"
          className="flex items-center gap-2 text-lg font-bold text-white"
          onClick={closeMenu}
        >
          <Brand size={28} />
        </Link>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          aria-expanded={menuOpen}
          aria-controls="sidebar"
          className="p-2 text-white hover:bg-sidebar-hover"
        >
          <Menu size={24} aria-hidden="true" />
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
            className="flex items-center gap-2 px-2 text-xl font-bold text-white"
            onClick={closeMenu}
          >
            <Brand size={32} />
          </Link>
          <button
            type="button"
            onClick={closeMenu}
            aria-label="Close menu"
            className="p-2 text-white hover:bg-sidebar-hover md:hidden"
          >
            <X size={22} aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Main" className="flex-1">
          <ul className="space-y-1">
            {links.map((link) => {
              const allowed = isLoggedIn || link.public;

              return (
                <li key={link.href}>
                  {allowed ? (
                    // .sidebar-link styles the current page automatically via aria-current
                    <Link
                      href={link.href}
                      onClick={closeMenu}
                      aria-current={isActive(link.href) ? "page" : undefined}
                      className="sidebar-link"
                    >
                      {link.label}
                    </Link>
                  ) : (
                    <span
                      aria-disabled="true"
                      title="Log in to access"
                      className="sidebar-link-locked"
                    >
                      {link.label}

                      <span className="sr-only">(log in to access)</span>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Who's logged in (initials + name + email), above the Log out button */}
        {isLoggedIn ? (
          <div className="mb-3 flex items-center gap-3 border-t border-sidebar-hover px-2 pt-4">
            <div
              className="flex size-10 shrink-0 items-center justify-center bg-sky-100 text-sm font-semibold text-sky-800"
              aria-hidden="true"
            >
              {myCard?.user ? initials(myCard.user.name) : "?"}
            </div>
            <div className="min-w-0">
              <p className="sr-only">Logged in as</p>
              <p className="truncate font-medium text-white">
                {myCard?.user?.name ?? (myCard ? "Logged in" : "Loading...")}
              </p>
              <p
                className="truncate text-xs text-sidebar-text"
                title={currentEmail}
              >
                {currentEmail}
              </p>
            </div>
          </div>
        ) : null}

        {isLoggedIn ? (
          <button
            type="button"
            onClick={handleLogout}
            className="btn-primary py-3 text-center md:py-2"
          >
            Logout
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
