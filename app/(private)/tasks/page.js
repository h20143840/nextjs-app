"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, toList } from "@/lib/api";
import { formatDate, isOverdue } from "@/lib/format";
import StatusBadge from "@/components/StatusBadge";

export default function TasksPage() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        const json = await api.get("/tasks");
        if (!ignore) setTasks(toList(json));
      } catch (err) {
        if (!ignore) setError(err.message);
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, []);

  async function handleDelete(task) {
    const confirmed = window.confirm(
      `Delete "${task.name}"? This cannot be undone.`,
    );
    if (!confirmed) return;

    setDeletingId(task.id);
    setDeleteError("");
    try {
      await api.delete(`/tasks/${task.id}`);
      setTasks(tasks.filter((t) => t.id !== task.id));
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="page-title mb-0">Tasks</h1>
        <Link href="/tasks/new" className="btn-primary">
          + New task
        </Link>
      </div>

      {deleteError ? (
        <p className="alert-error" role="alert">
          {deleteError}
        </p>
      ) : null}

      {loading ? (
        <p className="text-muted" role="status">
          Loading tasks...
        </p>
      ) : error ? (
        <p className="alert-error" role="alert">
          {error}
        </p>
      ) : tasks.length === 0 ? (
        <div className="card text-center">
          <p className="mb-4 text-muted">No tasks yet.</p>
          <Link href="/tasks/new" className="btn-primary">
            Create your first task
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">List of tasks</caption>
            <thead className="border-b border-border bg-page text-xs uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Task
                </th>
                <th scope="col" className="px-4 py-3">
                  Status
                </th>
                <th scope="col" className="hidden px-4 py-3 md:table-cell">
                  Project
                </th>
                <th scope="col" className="hidden px-4 py-3 lg:table-cell">
                  Assigned to
                </th>
                <th scope="col" className="hidden px-4 py-3 sm:table-cell">
                  Due
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {tasks.map((task) => {
                const overdue = isOverdue(task);
                return (
                  <tr key={task.id} className="hover:bg-page">
                    <td className="px-4 py-3">
                      <Link
                        href={`/tasks/${task.id}`}
                        className="font-medium text-heading hover:text-primary hover:underline"
                      >
                        {task.name}
                      </Link>
                      {/* Shown on phones, where the Due column is hidden */}
                      {task.due_date ? (
                        <p
                          className={`mt-1 text-xs sm:hidden ${overdue ? "font-medium text-danger" : "text-muted"}`}
                        >
                          Due {formatDate(task.due_date)}
                          {overdue ? " (overdue)" : ""}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={task.status} />
                    </td>
                    <td className="hidden px-4 py-3 md:table-cell">
                      {task.project ? (
                        <Link
                          href={`/projects/${task.project.id}`}
                          className="text-primary hover:underline"
                        >
                          {task.project.name}
                        </Link>
                      ) : (
                        <span className="text-muted">None</span>
                      )}
                    </td>
                    <td className="hidden px-4 py-3 text-muted lg:table-cell">
                      {task.assigned_to?.name ?? "Unassigned"}
                    </td>
                    <td className="hidden whitespace-nowrap px-4 py-3 sm:table-cell">
                      {task.due_date ? (
                        <span
                          className={
                            overdue ? "font-medium text-danger" : "text-muted"
                          }
                        >
                          {formatDate(task.due_date)}
                          {overdue ? (
                            <span className="block text-xs">Overdue</span>
                          ) : null}
                        </span>
                      ) : (
                        <span className="text-muted">None</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link
                          href={`/tasks/${task.id}/edit`}
                          className="rounded-lg px-3 py-1.5 font-medium text-primary hover:bg-sky-50"
                          aria-label={`Edit ${task.name}`}
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(task)}
                          disabled={deletingId === task.id}
                          className="rounded-lg px-3 py-1.5 font-medium text-danger hover:bg-red-50 disabled:opacity-50"
                          aria-label={`Delete ${task.name}`}
                        >
                          {deletingId === task.id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
