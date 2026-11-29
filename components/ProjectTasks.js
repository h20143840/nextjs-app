"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, Plus, RotateCcw, X } from "lucide-react";
import { api, toList } from "@/lib/api";
import { formatDate, isOverdue } from "@/lib/format";
import { splitItems } from "@/lib/splitItems";
import { usePendingQueue } from "@/lib/usePendingQueue";
import { useRowLink } from "@/lib/useRowLink";
import StatusBadge from "@/components/StatusBadge";

// Most tasks that can be added in one go (each one is a separate POST)
const MAX_AT_ONCE = 20;

// IDs are ULIDs, which sort by creation time
const oldestFirst = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// The tasks of one project, with quick add (several at once).
// Used in components/ProjectDetail.js as <ProjectTasks projectId={id} />
export default function ProjectTasks({ projectId }) {
  const listPath = `/tasks/projects/${projectId}`;

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const knownIdsRef = useRef(new Set()); // ids already on screen

  // Quick add
  const [text, setText] = useState("");
  const [addError, setAddError] = useState("");
  const [addNotice, setAddNotice] = useState("");
  const inputRef = useRef(null);

  const handleRowClick = useRowLink();

  // New tasks show at once as pending rows, are POSTed one at a time,
  // then swapped for the real tasks when the API has saved them (202)
  const { pending, add, retry, dismiss } = usePendingQueue({
    knownIdsRef,
    send: (data) =>
      api.post("/tasks", {
        project_id: projectId,
        name: data.name,
        description: "",
        status: "todo",
        due_date: null,
        assigned_to: null,
      }),
    fetchLatest: async () => toList(await api.get(listPath)),
    isMatch: (data, task) => task.name === data.name,
    onConfirmed: (newTasks) =>
      setTasks((prev) => [...prev, ...newTasks].sort(oldestFirst)),
  });

  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        const list = toList(await api.get(listPath));
        if (ignore) return;
        knownIdsRef.current = new Set(list.map((t) => t.id));
        setTasks([...list].sort(oldestFirst));
        setLoadError("");
      } catch (err) {
        if (!ignore) setLoadError(err.message || "Could not load tasks.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, [listPath]);

  // Scroll to the newest row when tasks are added
  const listRef = useRef(null);
  const lastCountRef = useRef(0);
  const rowCount = tasks.length + pending.length;
  useEffect(() => {
    const list = listRef.current;
    if (list && rowCount > lastCountRef.current) {
      list.scrollTop = list.scrollHeight;
    }
    lastCountRef.current = rowCount;
  }, [rowCount]);

  // ---------- Quick add ----------
  function handleAdd(event) {
    event.preventDefault();
    const names = splitItems(text);
    if (names.length === 0) {
      setAddError("Enter a task name.");
      return;
    }
    setAddError("");
    setAddNotice(
      names.length > MAX_AT_ONCE
        ? `Only the first ${MAX_AT_ONCE} tasks were added. Add the rest separately.`
        : "",
    );
    add(names.slice(0, MAX_AT_ONCE).map((name) => ({ name })));
    setText("");
    inputRef.current?.focus();
  }

  // Enter = add, Shift+Enter = new line
  function handleKeyDown(event) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      event.currentTarget.form.requestSubmit();
    }
  }

  // ---------- Render ----------
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const percent = tasks.length
    ? Math.round((doneCount / tasks.length) * 100)
    : 0;
  const savingCount = pending.filter((p) =>
    ["queued", "sending", "waiting"].includes(p.status),
  ).length;

  return (
    <section className="card" aria-labelledby="project-tasks-heading">
      <div className="flex flex-wrap items-center justify-between gap-4">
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

      {tasks.length > 0 ? (
        <div className="mt-2 h-2 w-full bg-border" aria-hidden="true">
          <div
            className="h-2 bg-primary motion-safe:transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
      ) : null}

      {/* Announces saving progress to screen readers */}
      <p className="sr-only" role="status">
        {savingCount > 0
          ? `Adding ${savingCount} ${savingCount === 1 ? "task" : "tasks"}`
          : ""}
      </p>

      <div className="mt-4">
        {loading ? (
          <p className="loading-text" role="status">
            Loading tasks...
          </p>
        ) : loadError ? (
          <p className="alert-error" role="alert">
            {loadError}
          </p>
        ) : tasks.length === 0 && pending.length === 0 ? (
          <p className="text-muted">
            No tasks in this project yet. Add some below.
          </p>
        ) : (
          // About 6 rows, then the list scrolls; the add box stays visible below
          <ul
            ref={listRef}
            tabIndex={0}
            aria-label="Tasks in this project"
            className="max-h-[22rem] divide-y divide-border overflow-y-auto"
          >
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

            {/* Not confirmed by the API yet: not clickable until they are */}
            {pending.map((p) => (
              <li
                key={p.tempId}
                className="flex min-h-11 flex-wrap items-center gap-3 px-2 py-3"
              >
                {p.status === "error" ? (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-body">{p.data.name}</p>
                      <p className="text-sm text-danger">
                        Not added: {p.error}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => retry(p)}
                      aria-label={`Retry adding ${p.data.name}`}
                      title="Retry"
                    >
                      <RotateCcw size={18} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => dismiss(p)}
                      aria-label={`Remove ${p.data.name}`}
                      title="Remove"
                    >
                      <X size={18} aria-hidden="true" />
                    </button>
                  </>
                ) : p.status === "slow" ? (
                  <p className="min-w-0 flex-1 break-words text-muted">
                    {p.data.name}
                    <span className="block text-sm">
                      Added. Refresh the page in a moment to see it.
                    </span>
                  </p>
                ) : (
                  <>
                    <Loader2
                      size={18}
                      aria-hidden="true"
                      className="text-muted motion-safe:animate-spin"
                    />
                    <p className="min-w-0 flex-1 break-words text-muted">
                      {p.data.name}
                      <span className="sr-only"> (adding)</span>
                    </p>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {!loadError ? (
        <form
          noValidate
          onSubmit={handleAdd}
          className="mt-4 flex flex-wrap items-start gap-2"
        >
          <div className="min-w-0 flex-1">
            <label htmlFor="new-project-tasks" className="label">
              Quick add tasks
            </label>
            <textarea
              id="new-project-tasks"
              ref={inputRef}
              className="input resize-none"
              rows={Math.min(6, text.split("\n").length)}
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Design homepage; Set up database"
              aria-invalid={addError ? "true" : "false"}
              aria-describedby={
                addError
                  ? "new-project-tasks-error new-project-tasks-hint"
                  : "new-project-tasks-hint"
              }
            />
            {addError ? (
              <p
                id="new-project-tasks-error"
                className="error-text"
                role="alert"
              >
                {addError}
              </p>
            ) : null}
            <p id="new-project-tasks-hint" className="mt-1 text-xs text-muted">
              Enter to add, Shift+Enter for a new line. One task per line, or
              separate them with ; New tasks start as &quot;To do&quot;.
            </p>
          </div>
          <button type="submit" className="btn-primary sm:mt-6">
            <Plus size={16} aria-hidden="true" />
            Add
          </button>
          {addNotice ? (
            <p className="w-full text-sm text-muted" role="status">
              {addNotice}
            </p>
          ) : null}
        </form>
      ) : null}
    </section>
  );
}
