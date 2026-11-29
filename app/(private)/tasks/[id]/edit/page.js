import TaskDetail from "@/components/TaskDetail";

// Same page as /tasks/[id] — TaskDetail sees "/edit" in the URL
// and opens the edit popup
export default function EditTaskPage() {
  return <TaskDetail />;
}
