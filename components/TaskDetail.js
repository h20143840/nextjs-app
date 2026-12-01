"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { api, toItem } from "@/lib/api";
import { formatDate, isOverdue } from "@/lib/format";
import { usePageTitle } from "@/lib/usePageTitle";
import StatusSelect, { saveTaskStatus } from "@/components/StatusSelect";
import ChecklistSection from "@/components/ChecklistSection";
import CommentSection from "@/components/CommentSection";
import Modal from "@/components/Modal";
import Breadcrumbs from "@/components/Breadcrumbs";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { useConfirm } from "@/lib/useConfirm";
import TaskForm, {
  applyTaskUpdate,
  taskToFormValues,
} from "@/components/TaskForm";

// Shared by /tasks/[id] and /tasks/[id]/edit.
// The edit popup is open whenever the URL ends in /edit.
export default function TaskDetail() {
  const { id } = useParams();
  const router = useRouter();
  const pathname = usePathname();

  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [notice, setNotice] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);
  const [statusError, setStatusError] = useState("");

  // The URL is the "state" for the popup
  const editOpen = pathname.endsWith("/edit");
  // true if we added /edit ourselves (Edit button), false if the page loaded at /edit
  const openedHere = useRef(false);

  // Styled confirm popup (hooks must be above the early returns below)
  const [confirm, confirmDialog] = useConfirm();

  usePageTitle(task ? (editOpen ? `Edit ${task.name}` : task.name) : null);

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

  function openEdit() {
    setNotice("");
    openedHere.current = true;
    // Change the URL without leaving the page (Next.js keeps usePathname in sync)
    window.history.pushState(null, "", `/tasks/${id}/edit`);
  }

  function closeEdit() {
    if (!editOpen) return; // already closed (e.g. browser Back was pressed)
    if (openedHere.current) {
      // Undo our pushState, so Back/Forward history stays tidy
      openedHere.current = false;
      window.history.back();
    } else {
      // Page was loaded at /edit: swap the URL, don't leave the site
      window.history.replaceState(null, "", `/tasks/${id}`);
    }
  }

  async function handleDelete() {
    const confirmed = await confirm({
      title: "Delete task?",
      message: `"${task.name}" will be permanently deleted. This cannot be undone.`,
    });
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

  // If this throws (e.g. 422), TaskForm shows the errors and the popup stays open
  async function handleUpdate(values, chosen) {
    await api.put(`/tasks/${id}`, values);
    // The API saves in the background (202), so a refetch now would bring back
    // the OLD task. Show the new values ourselves; `chosen` has the project/user names.
    setTask((prev) => applyTaskUpdate(prev, values, chosen));
    closeEdit();
    setNotice("Task updated.");
  }

  // Change status from the badge dropdown: shown straight away, undone if the save fails
  async function handleStatusChange(status) {
    const previous = task.status;
    setStatusError("");
    setNotice("");
    setSavingStatus(true);
    setTask((prev) => ({ ...prev, status }));
    try {
      await saveTaskStatus(task, status);
    } catch (err) {
      setTask((prev) => ({ ...prev, status: previous }));
      setStatusError(`Could not change the status: ${err.message}`);
    } finally {
      setSavingStatus(false);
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
      <Breadcrumbs
        items={
          task.project
            ? [
                { label: "Projects", href: "/projects" },
                {
                  label: task.project.name,
                  href: `/projects/${task.project.id}`,
                },
                { label: "Tasks", href: `/projects/${task.project.id}/tasks` },
                { label: task.name },
              ]
            : [{ label: "Tasks", href: "/tasks" }, { label: task.name }]
        }
      />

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

      {/* Two columns from lg: task + checklist on the left, comments on the right.
          On smaller screens they stack, so comments come after the checklist.
          On lg the comments card is positioned "absolute" inside its column, so it
          doesn't add height: it fills exactly the height of the left column and
          scrolls inside. min-h stops it getting too short for a small task. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-6">
          <section className="card">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="page-title mb-2">{task.name}</h1>
                <StatusSelect
                  task={task}
                  onChange={handleStatusChange}
                  disabled={savingStatus}
                />
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={openEdit}
                  className="icon-btn"
                  aria-haspopup="dialog"
                  aria-label={`Edit ${task.name}`}
                  title="Edit"
                >
                  <Pencil size={20} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="icon-btn-danger"
                  aria-label={`Delete ${task.name}`}
                  title="Delete"
                >
                  {deleting ? (
                    <Loader2
                      size={20}
                      aria-hidden="true"
                      className="motion-safe:animate-spin"
                    />
                  ) : (
                    <Trash2 size={20} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <p className="description">
              {task.description || (
                <span className="text-muted">No description</span>
              )}
            </p>

            <dl className="details">
              <div>
                <dt>Project</dt>
                <dd>
                  {task.project ? (
                    <Link
                      href={`/projects/${task.project.id}`}
                      className="link"
                    >
                      {task.project.name}
                    </Link>
                  ) : (
                    <span className="text-heading">None</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Assigned to</dt>
                <dd>{task.assigned_to?.name ?? "Unassigned"}</dd>
              </div>
              <div>
                <dt>Due date</dt>
                <dd className={overdue ? "overdue" : undefined}>
                  {task.due_date ? formatDate(task.due_date) : "None"}
                  {overdue ? " (overdue)" : ""}
                </dd>
              </div>
              <div>
                <dt>Created</dt>
                <dd>{task.created?.human}</dd>
              </div>
            </dl>

            {task.tags?.length ? (
              <ul className="mt-4 flex flex-wrap gap-2" aria-label="Tags">
                {task.tags.map((tag) => (
                  <li
                    key={tag.id}
                    className="border border-border bg-page px-2 py-0.5 text-xs text-muted"
                  >
                    {tag.name}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <ChecklistSection taskId={id} />
        </div>

        <div className="lg:relative lg:min-h-96">
          <CommentSection
            commentableType="task"
            commentableId={id}
            className="lg:absolute lg:inset-0"
          />
        </div>
      </div>

      <Modal open={editOpen} title="Edit task" onClose={closeEdit}>
        <TaskForm
          inModal
          initialValues={taskToFormValues(task)}
          onSubmit={handleUpdate}
          onCancel={closeEdit}
          submitLabel="Save changes"
        />
      </Modal>

      {confirmDialog}
    </div>
  );
}
