import ProjectOverview from "@/components/ProjectOverview";

// /projects/[id]/edit -> Overview tab with the edit popup open
// (ProjectShell opens the popup because the URL ends in /edit)
export default function EditProjectPage() {
  return <ProjectOverview />;
}
