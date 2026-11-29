import ProjectDetail from "@/components/ProjectDetail";

// Same page as /projects/[id] — ProjectDetail sees "/edit" in the URL
// and opens the edit popup
export default function EditProjectPage() {
  return <ProjectDetail />;
}
