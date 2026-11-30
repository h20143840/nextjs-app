"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { api, toList } from "@/lib/api";
import { formatDate, isOverdue } from "@/lib/format";
import { useRowLink } from "@/lib/useRowLink";
import { waitForNewItem } from "@/lib/waitForNewItem";
import StatusBadge from "@/components/StatusBadge";
import Modal from "@/components/Modal";
import TaskForm, { EMPTY_TASK } from "@/components/TaskForm";

// IDs are ULIDs, which sort by creation time
const oldestFirst = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// The tasks of one project, with a progress bar and a "New task" popup
// that has this project already chosen. You stay on this tab after creating.
// Used on the Tasks tab: app/(private)/projects/[id]/tasks/page.js
export default function ProjectTasks({ projectId }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [creating, setCreating] = useState(false); // New task popup open?
  const [notice, setNotice] = useState("");

  const handleRowClick = useRowLink();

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
    setCreating(false);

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
            setCreating(true);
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
                  <StatusBadge status={task.status} />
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
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* New task popup, with this project already selected */}
      <Modal
        open={creating}
        title="New task"
        onClose={() => setCreating(false)}
      >
        <TaskForm
          inModal
          initialValues={{ ...EMPTY_TASK, project_id: projectId }}
          onSubmit={handleCreate}
          onCancel={() => setCreating(false)}
          submitLabel="Create task"
        />
      </Modal>
    </section>
  );
}
