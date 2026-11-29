"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, toList } from "@/lib/api";
import { formatDate, isOverdue } from "@/lib/format";
import StatusBadge from "@/components/StatusBadge";
import Modal from "@/components/Modal";
import TaskForm, {
  applyTaskUpdate,
  taskToFormValues,
} from "@/components/TaskForm";
import { useRowLink } from "@/lib/useRowLink";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { useConfirm } from "@/lib/useConfirm";

export default function TasksPage() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  // Edit popup: null = closed, otherwise the task being edited
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const handleRowClick = useRowLink();
  const [confirm, confirmDialog] = useConfirm();

  useEffect(() => {
    let ignore = false;
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    async function load() {
      // Details of a just-created task, passed from /tasks/new as ?created=...&project=...
      const params = new URLSearchParams(window.location.search);
      const createdName = params.get("created");
      const createdProject = params.get("project");
      const hasCreated = (list) =>
        list.some(
          (t) =>
            t.name === createdName &&
            (!createdProject || t.project?.id === createdProject),
        );

      try {
        let list = toList(await api.get("/tasks"));

        // The API saves in the background (202 Accepted), so the new task
        // may not be in the list yet. Check again, once a second, up to 5 times.
        let tries = 0;
        while (createdName && !hasCreated(list) && tries < 5 && !ignore) {
          setTasks(list);
          setLoading(false);
          setNotice(
            `Creating "${createdName}"... it may take a moment to appear.`,
          );
          await wait(1000);
          tries += 1;
          list = toList(await api.get("/tasks"));
        }

        if (ignore) return;
        setTasks(list);

        if (createdName) {
          setNotice(
            hasCreated(list)
              ? `"${createdName}" was created.`
              : `"${createdName}" is still being processed. Refresh the page in a moment.`,
          );
          // Remove ?created=... so a refresh doesn't show the message again
          window.history.replaceState(null, "", "/tasks");
        }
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
    const confirmed = await confirm({
      title: "Delete task?",
      message: `"${task.name}" will be permanently deleted. This cannot be undone.`,
    });
    if (!confirmed) return;

    setDeletingId(task.id);
    setDeleteError("");
    setNotice("");
    try {
      await api.delete(`/tasks/${task.id}`);
      // Functional update: start from the current list, not the one from before the popup
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeletingId(null);
    }
  }

  function openEdit(task) {
    setNotice("");
    setEditing(task);
  }

  // If this throws (e.g. 422), TaskForm shows the errors and the popup stays open
  async function handleUpdate(values, chosen) {
    await api.put(`/tasks/${editing.id}`, values);
    // The API saves in the background (202), so a refetch now would bring back
    // the OLD task. Update the row ourselves; `chosen` has the project/user names.
    setTasks((prev) =>
      prev.map((t) =>
        t.id === editing.id ? applyTaskUpdate(t, values, chosen) : t,
      ),
    );
    setEditing(null);
    setNotice(`"${values.name}" was updated.`);
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title mb-0">Tasks</h1>
        <Link href="/tasks/new" className="btn-primary">
          + New task
        </Link>
      </div>

      {notice ? (
        <p className="alert-success" role="status">
          {notice}
        </p>
      ) : null}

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
        <div className="empty-state">
          <p className="mb-4 text-muted">No tasks yet.</p>
          <Link href="/tasks/new" className="btn-primary">
            Create your first task
          </Link>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <caption className="sr-only">List of tasks</caption>
            <thead>
              <tr>
                <th scope="col">Task</th>
                <th scope="col">Status</th>
                <th scope="col" className="hidden md:table-cell">
                  Project
                </th>
                <th scope="col" className="hidden lg:table-cell">
                  Assigned to
                </th>
                <th scope="col" className="hidden sm:table-cell">
                  Due
                </th>
                <th scope="col" className="text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => {
                const overdue = isOverdue(task);
                return (
                  <tr
                    key={task.id}
                    onClick={(e) => handleRowClick(e, `/tasks/${task.id}`)}
                    className="cursor-pointer"
                  >
                    <td>
                      <Link href={`/tasks/${task.id}`} className="row-link">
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
                    <td>
                      <StatusBadge status={task.status} />
                    </td>
                    <td className="hidden md:table-cell">
                      {task.project ? (
                        <Link
                          href={`/projects/${task.project.id}`}
                          className="link"
                        >
                          {task.project.name}
                        </Link>
                      ) : (
                        <span className="text-muted">None</span>
                      )}
                    </td>
                    <td className="hidden text-muted lg:table-cell">
                      {task.assigned_to?.name ?? "Unassigned"}
                    </td>
                    <td className="hidden whitespace-nowrap sm:table-cell">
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
                    <td>
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(task)}
                          className="icon-btn"
                          aria-haspopup="dialog"
                          aria-label={`Edit ${task.name}`}
                          title="Edit"
                        >
                          <Pencil size={18} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(task)}
                          disabled={deletingId === task.id}
                          className="icon-btn-danger"
                          aria-label={`Delete ${task.name}`}
                          title="Delete"
                        >
                          {deletingId === task.id ? (
                            <Loader2
                              size={18}
                              aria-hidden="true"
                              className="motion-safe:animate-spin"
                            />
                          ) : (
                            <Trash2 size={18} aria-hidden="true" />
                          )}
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

      <Modal
        open={editing !== null}
        title="Edit task"
        onClose={() => setEditing(null)}
      >
        {editing ? (
          <TaskForm
            inModal
            initialValues={taskToFormValues(editing)}
            onSubmit={handleUpdate}
            onCancel={() => setEditing(null)}
            submitLabel="Save changes"
          />
        ) : null}
      </Modal>

      {confirmDialog}
    </div>
  );
}
