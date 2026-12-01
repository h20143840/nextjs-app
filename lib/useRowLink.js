"use client";

import { useRouter } from "next/navigation";

// Makes a whole table row clickable (mouse convenience).
// The name cell still has a real <Link>, which is what keyboard
// and screen reader users use.
//
// Usage:
//   const handleRowClick = useRowLink();
//   <tr onClick={(e) => handleRowClick(e, `/projects/${project.id}`)}>
export function useRowLink() {
  const router = useRouter();

  return function handleRowClick(event, href) {
    // Let links and buttons inside the row (name, project, Edit, Delete) do their own job
    if (event.target.closest("a, button, select, input, label")) return;

    // Don't navigate if the user was selecting text to copy
    if (window.getSelection()?.toString()) return;

    // Ctrl/Cmd + click opens a new tab, like a normal link
    if (event.ctrlKey || event.metaKey) {
      window.open(href, "_blank");
      return;
    }

    router.push(href);
  };
}
