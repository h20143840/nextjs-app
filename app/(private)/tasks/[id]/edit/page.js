"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import TaskForm from "@/components/TaskForm";
import { api, toItem } from "@/lib/api";
import { usePageTitle } from "@/lib/usePageTitle";

export default function EditTaskPage() {
  const { id } = useParams();
  const router = useRouter();

  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  usePageTitle(task ? `Edit ${task.name}` : null);

  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        const json = await api.get(`/tasks/${id}`);
        if (!ignore) setTask(toItem(json));
      } catch (err) {
        if (!ignore) setError(err);
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, [id]);

  async function handleUpdate(values) {
    await api.put(`/tasks/${id}`, values);
    router.push(`/tasks/${id}`);
  }

  if (loading) {
    return (
      <p className="text-muted" role="status">
        Loading task...
      </p>
    );
  }

  if (error) {
    return (
      <div className="card mx-auto max-w-md text-center">
        <p className="alert-error" role="alert">
          {error.status === 404 ? "Task not found." : error.message}
        </p>
        <Link href="/tasks" className="btn-primary">
          Back to tasks
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="page-title">Edit task</h1>
      <TaskForm
        initialValues={{
          project_id: task.project?.id ?? "",
          name: task.name ?? "",
          description: task.description ?? "",
          status: task.status ?? "todo",
          due_date: task.due_date ? task.due_date.slice(0, 10) : "",
          assigned_to: task.assigned_to?.id ?? "",
        }}
        onSubmit={handleUpdate}
        submitLabel="Save changes"
        cancelHref={`/tasks/${id}`}
      />
    </div>
  );
}
