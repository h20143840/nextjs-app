import ProjectShell from "@/components/ProjectShell";

// Wraps every page under /projects/[id] (Overview, Tasks, Milestones, Edit).
// The header and tab bar stay on screen; only {children} (the tab) changes.
export default function ProjectLayout({ children }) {
  return <ProjectShell>{children}</ProjectShell>;
}
