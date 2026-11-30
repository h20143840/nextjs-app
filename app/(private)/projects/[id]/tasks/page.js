import ProjectTasks from "@/components/ProjectTasks";

// /projects/[id]/tasks -> Tasks tab
// Server component: params is a Promise here, so it's awaited
export default async function ProjectTasksPage({ params }) {
  const { id } = await params;
  return <ProjectTasks projectId={id} />;
}
