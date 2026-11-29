"use client";

import { useRouter } from "next/navigation";
import TaskForm from "@/components/TaskForm";
import { api } from "@/lib/api";
import { usePageTitle } from "@/lib/usePageTitle";

export default function NewTaskPage() {
  const router = useRouter();
  usePageTitle("New task");

  async function handleCreate(values) {
    await api.post("/tasks", values);
    const params = new URLSearchParams({
      created: values.name,
      project: values.project_id,
    });
    router.push(`/tasks?${params}`);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="page-title">New task</h1>
      <TaskForm
        onSubmit={handleCreate}
        submitLabel="Create task"
        cancelHref="/tasks"
      />
    </div>
  );
}
