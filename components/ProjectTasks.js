"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { api, toList } from "@/lib/api";
import { formatDate, isOverdue } from "@/lib/format";
import { useRowLink } from "@/lib/useRowLink";
import { waitForNewItem } from "@/lib/waitForNewItem";
import { useConfirm } from "@/lib/useConfirm";
import StatusSelect, { saveTaskStatus } from "@/components/StatusSelect";
import Modal from "@/components/Modal";
import TaskForm, {
  EMPTY_TASK,
  applyTaskUpdate,
  taskToFormValues,
} from "@/components/TaskForm";

// IDs are ULIDs, which sort by creation time
const oldestFirst = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// The tasks of one project, with a progress bar. Tasks can be created (with this
// project already chosen), edited, deleted and have their status changed, all
// without leaving this tab.
// Used on the Tasks tab: app/(private)/projects/[id]/tasks/page.js
export default function ProjectTasks({ projectId }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Popup: null = closed, "new" = creating, otherwise the task being edited
  const [editing, setEditing] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [notice, setNotice] = useState("");
  const [savingStatusId, setSavingStatusId] = useState(null);
  const [statusError, setStatusError] = useState("");

  const handleRowClick = useRowLink();
  const [confirm, confirmDialog] = useConfirm();

  // Stops "waiting for the new task" after leaving the page
  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        const list = toList(await api.get(`/tasks/projects/${projectId}`));
        if (!ignore) setTasks([...list].sort(oldestFirst));
      } catch (err) {
        if (!ignore) setError(err.message || "Could not load tasks.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, [projectId]);

  // If this throws (e.g. 422), TaskForm shows the errors and the popup stays open
  async function handleCreate(values) {
    const knownIds = new Set(tasks.map((t) => t.id));
    await api.post("/tasks", values);
    setEditing(null);

    // The project was changed in the form, so the task belongs somewhere else
    if (values.project_id !== projectId) {
      setNotice(`"${values.name}" was created in another project.`);
      return;
    }

    setNotice(`Creating "${values.name}"... it may take a moment to appear.`);

    // The API saves in the background (202) and doesn't return the new task
    const found = await waitForNewItem({
      fetchList: async () =>
        toList(await api.get(`/tasks/projects/${projectId}`)),
      knownIds,
      isMatch: (t) => t.name === values.name,
      isAlive: () => aliveRef.current,
    });
    if (!aliveRef.current) return;

    if (found) {
      setTasks((prev) => [...prev, found].sort(oldestFirst));
      setNotice(`"${values.name}" was created.`);
    } else {
      setNotice(
        `"${values.name}" was saved. Refresh the page in a moment to see it.`,
      );
    }
  }

  // ---------- Edit (in a popup) ----------
  // If this throws (e.g. 422), TaskForm shows the errors and the popup stays open
  async function handleUpdate(values, chosen) {
    const task = editing;
    await api.put(`/tasks/${task.id}`, values);
    setEditing(null);

    // Moved to another project: it no longer belongs on this tab
    if (values.project_id !== projectId) {
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      setNotice(`"${values.name}" was moved to another project.`);
      return;
    }

    // The API saves in the background (202), so a refetch now would bring back
    // the OLD task. Update the row ourselves; `chosen` has the project/user names.
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id ? applyTaskUpdate(t, values, chosen) : t,
      ),
    );
    setNotice(`"${values.name}" was updated.`);
  }

  // ---------- Delete ----------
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
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
    } catch (err) {
      setDeleteError(`Could not delete "${task.name}": ${err.message}`);
    } finally {
      setDeletingId(null);
    }
  }

  // ---------- Change status from the badge dropdown ----------
  // Shows the new status straight away, and puts it back if the save fails
  async function handleStatusChange(task, status) {
    const previous = task.status;
    setStatusError("");
    setNotice("");
    setSavingStatusId(task.id);
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status } : t)),
    );
    try {
      await saveTaskStatus(task, status);
    } catch (err) {
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, status: previous } : t)),
      );
      setStatusError(
        `Could not change the status of "${task.name}": ${err.message}`,
      );
    } finally {
      setSavingStatusId(null);
    }
  }

  const doneCount = tasks.filter((t) => t.status === "done").length;
  const percent = tasks.length
    ? Math.round((doneCount / tasks.length) * 100)
    : 0;

  return (
    <section className="card" aria-labelledby="project-tasks-heading">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2
            id="project-tasks-heading"
            className="text-lg font-semibold text-heading"
          >
            Tasks
          </h2>
          {tasks.length > 0 ? (
            <p className="text-sm text-muted">
              {doneCount} of {tasks.length} done
            </p>
          ) : null}
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setNotice("");
            setEditing("new");
          }}
          aria-haspopup="dialog"
        >
          <Plus size={16} aria-hidden="true" />
          New task
        </button>
      </div>

      {tasks.length > 0 ? (
        <div className="mt-3 h-2 w-full bg-border" aria-hidden="true">
          <div
            className="h-2 bg-primary motion-safe:transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
      ) : null}

      {notice ? (
        <p className="alert-success mt-4" role="status">
          {notice}
        </p>
      ) : null}

      {statusError ? (
        <p className="alert-error mt-4" role="alert">
          {statusError}
        </p>
      ) : null}

      {deleteError ? (
        <p className="alert-error mt-4" role="alert">
          {deleteError}
        </p>
      ) : null}

      <div className="mt-4">
        {loading ? (
          <p className="loading-text" role="status">
            Loading tasks...
          </p>
        ) : error ? (
          <p className="alert-error" role="alert">
            {error}
          </p>
        ) : tasks.length === 0 ? (
          <p className="text-muted">No tasks in this project yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {tasks.map((task) => {
              const overdue = isOverdue(task);
              return (
                <li
                  key={task.id}
                  onClick={(e) => handleRowClick(e, `/tasks/${task.id}`)}
                  className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-2 py-3 hover:bg-page focus-within:bg-page"
                >
                  <StatusSelect
                    task={task}
                    onChange={(status) => handleStatusChange(task, status)}
                    disabled={savingStatusId === task.id}
                  />
                  <Link
                    href={`/tasks/${task.id}`}
                    className="row-link min-w-0 flex-1 break-words"
                  >
                    {task.name}
                  </Link>
                  <span className="text-sm text-muted">
                    {task.assigned_to?.name ?? "Unassigned"}
                  </span>
                  {task.due_date ? (
                    <span
                      className={`whitespace-nowrap text-sm ${overdue ? "font-medium text-danger" : "text-muted"}`}
                    >
                      {formatDate(task.due_date)}
                      {overdue ? " (overdue)" : ""}
                    </span>
                  ) : null}
                  <div className="ml-auto flex gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setNotice("");
                        setEditing(task);
                      }}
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
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Create / edit popup (new tasks start in this project) */}
      <Modal
        open={editing !== null}
        title={editing === "new" ? "New task" : "Edit task"}
        onClose={() => setEditing(null)}
      >
        {editing === "new" ? (
          <TaskForm
            inModal
            initialValues={{ ...EMPTY_TASK, project_id: projectId }}
            onSubmit={handleCreate}
            onCancel={() => setEditing(null)}
            submitLabel="Create task"
          />
        ) : editing ? (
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
    </section>
  );
}
