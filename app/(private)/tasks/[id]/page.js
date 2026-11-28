"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { api, toItem } from "@/lib/api";
import { formatDate, isOverdue } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";
import StatusBadge from "@/components/StatusBadge";

export default function TaskDetailPage() {
  const { id } = useParams();
  const router = useRouter();

  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  usePageTitle(task?.name);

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

  async function handleDelete() {
    const confirmed = window.confirm(
      `Delete "${task.name}"? This cannot be undone.`,
    );
    if (!confirmed) return;

    setDeleting(true);
    setDeleteError("");
    try {
      await api.delete(`/tasks/${id}`);
      router.push("/tasks");
    } catch (err) {
      setDeleteError(err.message);
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <p className="text-muted" role="status">
        Loading task...
      </p>
    );
  }

  if (error) {
    return error.status === 404 ? (
      <div className="card mx-auto max-w-md text-center">
        <h1 className="page-title">Task not found</h1>
        <p className="mb-6 text-muted">
          It may have been deleted, or the link is wrong.
        </p>
        <Link href="/tasks" className="btn-primary">
          Back to tasks
        </Link>
      </div>
    ) : (
      <p className="alert-error" role="alert">
        {error.message}
      </p>
    );
  }

  const overdue = isOverdue(task);

  return (
    <div className="space-y-6">
      <Link href="/tasks" className="text-sm text-primary hover:underline">
        &larr; All tasks
      </Link>

      {deleteError ? (
        <p className="alert-error" role="alert">
          {deleteError}
        </p>
      ) : null}

      <section className="card">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="page-title mb-2">{task.name}</h1>
            <StatusBadge status={task.status} />
          </div>
          <div className="flex gap-2">
            <Link href={`/tasks/${id}/edit`} className="btn-secondary">
              Edit
            </Link>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="btn-danger"
            >
              {deleting ? "Deleting..." : "Delete"}
            </button>
          </div>
        </div>

        <p className="whitespace-pre-line text-body">
          {task.description || (
            <span className="text-muted">No description</span>
          )}
        </p>

        <dl className="mt-6 grid gap-4 border-t border-border pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-muted">Project</dt>
            <dd className="font-medium">
              {task.project ? (
                <Link
                  href={`/projects/${task.project.id}`}
                  className="text-primary hover:underline"
                >
                  {task.project.name}
                </Link>
              ) : (
                <span className="text-heading">None</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Assigned to</dt>
            <dd className="font-medium text-heading">
              {task.assigned_to?.name ?? "Unassigned"}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Due date</dt>
            <dd
              className={`font-medium ${overdue ? "text-danger" : "text-heading"}`}
            >
              {task.due_date ? formatDate(task.due_date) : "None"}
              {overdue ? " (overdue)" : ""}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Created</dt>
            <dd className="font-medium text-heading">{task.created?.human}</dd>
          </div>
        </dl>

        {task.tags?.length ? (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Tags">
            {task.tags.map((tag) => (
              <li
                key={tag.id}
                className="rounded-full bg-page px-2.5 py-0.5 text-xs text-muted"
              >
                {tag.name}
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {/* Step 7: ChecklistSection and CommentSection go here */}
    </div>
  );
}
