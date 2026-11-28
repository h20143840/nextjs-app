import { useEffect } from "react";

// Sets the browser tab title from a client component, e.g. "Website Redesign | ProjectHub"
export function usePageTitle(title) {
  useEffect(() => {
    if (title) {
      document.title = `${title} | ProjectHub`;
    }
  }, [title]);
}
