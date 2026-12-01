"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, toList, getEmail } from "@/lib/api";
import { formatDate, isOverdue } from "@/lib/format";
import StatusSelect, { saveTaskStatus } from "@/components/StatusSelect";
import Modal from "@/components/Modal";
import TaskForm, {
  applyTaskUpdate,
  taskToFormValues,
} from "@/components/TaskForm";
import { useRowLink } from "@/lib/useRowLink";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useConfirm } from "@/lib/useConfirm";
import { STATUS_OPTIONS, statusLabel } from "@/lib/taskStatus";
import { emailOf } from "@/lib/people";
import { waitForNewItem } from "@/lib/waitForNewItem";

// ---------- Filters ----------
// Kept in the URL (e.g. /tasks?status=todo&assigned=me&overdue=1),
// so refresh, Back and shared links keep the same filters.
const NO_FILTERS = { status: "", project: "", assigned: "", overdue: false };

function filtersFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return {
    status: params.get("status") ?? "",
    project: params.get("project") ?? "",
    assigned: params.get("assigned") ?? "",
    overdue: params.get("overdue") === "1",
  };
}

function filtersToUrl(filters, sort = NO_SORT) {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.project) params.set("project", filters.project);
  if (filters.assigned) params.set("assigned", filters.assigned);
  if (filters.overdue) params.set("overdue", "1");
  if (sort.key) {
    params.set("sort", sort.key);
    if (sort.direction === "desc") params.set("dir", "desc");
  }
  const query = params.toString();
  return query ? `/tasks?${query}` : "/tasks";
}

// ---------- Sorting ----------
// Click a column heading to sort by it; click it again to reverse.
// Also kept in the URL: /tasks?sort=due or /tasks?sort=due&dir=desc
const NO_SORT = { key: "", direction: "asc" };

// Order of statuses: To do -> In progress -> Done (from STATUS_OPTIONS)
const statusRank = (status) =>
  STATUS_OPTIONS.findIndex((option) => option.value === status);

// What each column sorts by. null = no value (e.g. no due date):
// those always go to the bottom, whichever direction you sort.
const SORT_VALUES = {
  name: (t) => t.name?.toLowerCase() ?? null,
  status: (t) => statusRank(t.status),
  project: (t) => t.project?.name?.toLowerCase() ?? null,
  assigned: (t) => t.assigned_to?.name?.toLowerCase() ?? null,
  due: (t) => t.due_date?.slice(0, 10) ?? null, // YYYY-MM-DD sorts like a date
};

function sortFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const key = params.get("sort");
  if (!SORT_VALUES[key]) return NO_SORT;
  return { key, direction: params.get("dir") === "desc" ? "desc" : "asc" };
}

function sortTasks(list, sort) {
  if (!sort.key) return list; // no sort chosen: the API's order
  const valueOf = SORT_VALUES[sort.key];
  const flip = sort.direction === "desc" ? -1 : 1;
  return [...list].sort((a, b) => {
    const va = valueOf(a);
    const vb = valueOf(b);
    if (va === null && vb === null) return 0;
    if (va === null) return 1; // empty values last
    if (vb === null) return -1;
    const result = typeof va === "number" ? va - vb : va.localeCompare(vb);
    return result * flip;
  });
}

// A column heading you can click to sort.
// aria-sort tells screen readers which way the column is sorted.
function SortHeader({ label, sortKey, sort, onSort, className = "" }) {
  const active = sort.key === sortKey;
  const ascending = sort.direction === "asc";
  return (
    <th
      scope="col"
      className={className}
      aria-sort={active ? (ascending ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className="inline-flex items-center gap-1 font-semibold uppercase tracking-wide hover:text-primary-hover"
        title={
          active
            ? `Sorted ${ascending ? "ascending" : "descending"}. Click to reverse`
            : `Sort by ${label}`
        }
      >
        {label}
        {/* The little triangle: faint when this column isn't sorted */}
        <span
          aria-hidden="true"
          className={`text-[10px] ${active ? "" : "opacity-30"}`}
        >
          {active && !ascending ? "▲" : "▼"}
        </span>
      </button>
    </th>
  );
}

// Sorted, de-duplicated { id, name } list (for the dropdowns)
function uniqueByName(items) {
  const map = new Map();
  for (const item of items) if (item?.id) map.set(item.id, item.name ?? "");
  return [...map]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export default function TasksPage() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [savingStatusId, setSavingStatusId] = useState(null);
  const [statusError, setStatusError] = useState("");

  // Popup: null = closed, "new" = creating, otherwise the task being edited
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const handleRowClick = useRowLink();
  const [confirm, confirmDialog] = useConfirm();

  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = useState(NO_SORT);
  const [myEmail, setMyEmail] = useState(""); // for the "Me" filter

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
        const list = toList(await api.get("/tasks"));
        if (ignore) return;
        setTasks(list);
        setFilters(filtersFromUrl());
        setSort(sortFromUrl());
        setMyEmail(getEmail()?.toLowerCase() ?? "");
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
      // With a status filter on, the row disappears: say where it went
      if (filters.status && filters.status !== status) {
        setNotice(`"${task.name}" moved to ${statusLabel(status)}.`);
      }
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

  // Change one or more filters, and put them in the URL (no new history entry)
  function updateFilters(changes) {
    const next = { ...filters, ...changes };
    setFilters(next);
    window.history.replaceState(null, "", filtersToUrl(next, sort));
  }

  // Click a heading: sort by it (A→Z first), or reverse it if already sorted
  function handleSort(key) {
    const next =
      sort.key === key
        ? { key, direction: sort.direction === "asc" ? "desc" : "asc" }
        : { key, direction: "asc" };
    setSort(next);
    window.history.replaceState(null, "", filtersToUrl(filters, next));
  }

  function clearFilters() {
    updateFilters(NO_FILTERS);
  }

  // ---------- Create (in a popup) ----------
  // If this throws (e.g. 422), TaskForm shows the errors and the popup stays open
  async function handleCreate(values) {
    const knownIds = new Set(tasks.map((t) => t.id));
    await api.post("/tasks", values);
    setEditing(null);
    setNotice(`Creating "${values.name}"... it may take a moment to appear.`);

    // The API saves in the background (202) and doesn't return the new task
    const found = await waitForNewItem({
      fetchList: async () => toList(await api.get("/tasks")),
      knownIds,
      isMatch: (t) =>
        t.name === values.name && t.project?.id === values.project_id,
      isAlive: () => aliveRef.current,
    });
    if (!aliveRef.current) return;

    if (found) {
      setTasks((prev) => [...prev, found]);
      setNotice(`"${values.name}" was created.`);
    } else {
      setNotice(
        `"${values.name}" was saved. Refresh the page in a moment to see it.`,
      );
    }
  }

  function openCreate() {
    setNotice("");
    setEditing("new");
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

  // ---------- Apply the filters ----------
  const projectOptions = uniqueByName(tasks.map((t) => t.project));
  const meAsAssignee =
    tasks
      .map((t) => t.assigned_to)
      .find((u) => u && myEmail !== "" && emailOf(u) === myEmail) ?? null;

  // Everyone else who has tasks: you're left out because "Me" already covers you
  const assigneeOptions = uniqueByName(
    tasks
      .map((t) => t.assigned_to)
      .filter((u) => !meAsAssignee || u?.id !== meAsAssignee.id),
  );
  const filtersActive =
    filters.status || filters.project || filters.assigned || filters.overdue;

  function matchesAssigned(task) {
    if (!filters.assigned) return true;
    if (filters.assigned === "me")
      return myEmail !== "" && emailOf(task.assigned_to) === myEmail;
    if (filters.assigned === "none") return !task.assigned_to;
    return task.assigned_to?.id === filters.assigned;
  }

  const shownTasks = sortTasks(
    tasks.filter(
      (t) =>
        (!filters.status || t.status === filters.status) &&
        (!filters.project || t.project?.id === filters.project) &&
        matchesAssigned(t) &&
        (!filters.overdue || isOverdue(t)),
    ),
    sort,
  );

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title mb-0">Tasks</h1>
        <button
          type="button"
          className="btn-primary"
          onClick={openCreate}
          aria-haspopup="dialog"
        >
          <Plus size={16} aria-hidden="true" />
          New task
        </button>
      </div>

      {notice ? (
        <p className="alert-success" role="status">
          {notice}
        </p>
      ) : null}

      {statusError ? (
        <p className="alert-error" role="alert">
          {statusError}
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
          <button
            type="button"
            className="btn-primary"
            onClick={openCreate}
            aria-haspopup="dialog"
          >
            Create your first task
          </button>
        </div>
      ) : (
        <>
          {/* Filter bar */}
          <section aria-label="Filter tasks" className="mb-4">
            <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end">
              <div>
                <label htmlFor="filter-status" className="label">
                  Status
                </label>
                <select
                  id="filter-status"
                  className="input sm:w-40"
                  value={filters.status}
                  onChange={(e) => updateFilters({ status: e.target.value })}
                >
                  <option value="">All</option>
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="filter-project" className="label">
                  Project
                </label>
                <select
                  id="filter-project"
                  className="input sm:w-48"
                  value={filters.project}
                  onChange={(e) => updateFilters({ project: e.target.value })}
                >
                  <option value="">All</option>
                  {projectOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="filter-assigned" className="label">
                  Assigned to
                </label>
                <select
                  id="filter-assigned"
                  className="input sm:w-48"
                  value={filters.assigned}
                  onChange={(e) => updateFilters({ assigned: e.target.value })}
                >
                  <option value="">Anyone</option>
                  <option value="me">
                    Me{meAsAssignee ? ` (${meAsAssignee.name})` : ""}
                  </option>
                  <option value="none">Unassigned</option>
                  {assigneeOptions.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex min-h-11 items-center gap-2 sm:min-h-[42px]">
                <input
                  id="filter-overdue"
                  type="checkbox"
                  className="size-5 accent-primary"
                  checked={filters.overdue}
                  onChange={(e) => updateFilters({ overdue: e.target.checked })}
                />
                <label
                  htmlFor="filter-overdue"
                  className="text-sm font-medium text-heading"
                >
                  Overdue only
                </label>
              </div>

              {filtersActive ? (
                <button
                  type="button"
                  className="btn-secondary col-span-2 sm:col-span-1"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              ) : null}
            </div>

            {/* role="status": screen readers hear the new count as filters change */}
            <p className="mt-3 text-sm text-muted" role="status">
              {filtersActive
                ? `Showing ${shownTasks.length} of ${tasks.length} tasks`
                : `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`}
            </p>
          </section>

          {shownTasks.length === 0 ? (
            <div className="empty-state">
              <p className="mb-4 text-muted">No tasks match these filters.</p>
              <button
                type="button"
                className="btn-secondary"
                onClick={clearFilters}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <caption className="sr-only">List of tasks</caption>
                <thead>
                  <tr>
                    <SortHeader
                      label="Task"
                      sortKey="name"
                      sort={sort}
                      onSort={handleSort}
                    />
                    <SortHeader
                      label="Status"
                      sortKey="status"
                      sort={sort}
                      onSort={handleSort}
                    />
                    <SortHeader
                      label="Project"
                      sortKey="project"
                      sort={sort}
                      onSort={handleSort}
                      className="hidden md:table-cell"
                    />
                    <SortHeader
                      label="Assigned to"
                      sortKey="assigned"
                      sort={sort}
                      onSort={handleSort}
                      className="hidden lg:table-cell"
                    />
                    <SortHeader
                      label="Due"
                      sortKey="due"
                      sort={sort}
                      onSort={handleSort}
                      className="hidden sm:table-cell"
                    />
                    <th scope="col" className="text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shownTasks.map((task) => {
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
                          <StatusSelect
                            task={task}
                            onChange={(status) =>
                              handleStatusChange(task, status)
                            }
                            disabled={savingStatusId === task.id}
                          />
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
                                overdue
                                  ? "font-medium text-danger"
                                  : "text-muted"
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
        </>
      )}

      {/* Create / edit popup */}
      <Modal
        open={editing !== null}
        title={editing === "new" ? "New task" : "Edit task"}
        onClose={() => setEditing(null)}
      >
        {editing === "new" ? (
          <TaskForm
            inModal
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
    </div>
  );
}
