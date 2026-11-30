"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { api, toList } from "@/lib/api";
import { formatDate, todayString } from "@/lib/format";
import { useConfirm } from "@/lib/useConfirm";
import { useProject } from "@/components/ProjectShell";
import Modal from "@/components/Modal";
import MilestoneForm, {
  milestoneToFormValues,
} from "@/components/MilestoneForm";

// Pause for a moment without freezing the page
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Order: open milestones first (earliest due date first, no date last),
// then completed ones (most recently completed first)
function sortMilestones(list) {
  return [...list].sort((a, b) => {
    if (!a.completed_at !== !b.completed_at) return a.completed_at ? 1 : -1;
    if (a.completed_at) return a.completed_at < b.completed_at ? 1 : -1;
    return (a.due_date ?? "9999") < (b.due_date ?? "9999") ? -1 : 1;
  });
}

// Milestones tab: list, tick to complete, add/edit in a popup, delete.
// Gets the project (and its workspace id) from ProjectShell via useProject().
export default function MilestoneSection() {
  const { project } = useProject();
  const listPath = `/milestones/projects/${project.id}`;
  const workspaceId = project.workspace?.id; // the API needs this on create/update

  const [milestones, setMilestones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const knownIdsRef = useRef(new Set()); // ids already on screen

  // Popup: null = closed, "new" = adding, or the milestone being edited
  const [editing, setEditing] = useState(null);
  const [addingTitle, setAddingTitle] = useState(""); // shows "Adding..." row
  const [notice, setNotice] = useState("");

  const [busyId, setBusyId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [actionError, setActionError] = useState("");

  const [confirm, confirmDialog] = useConfirm();

  // Stops the "wait for new milestone" loop after leaving the page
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
        const list = toList(await api.get(listPath));
        if (ignore) return;
        knownIdsRef.current = new Set(list.map((m) => m.id));
        setMilestones(sortMilestones(list));
        setLoadError("");
      } catch (err) {
        if (!ignore) setLoadError(err.message || "Could not load milestones.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, [listPath]);

  // Everything PUT needs: the API expects the whole milestone
  function fullBody(milestone, changes) {
    return {
      project_id: project.id,
      workspace_id: workspaceId,
      title: milestone.title,
      description: milestone.description ?? "",
      due_date: milestone.due_date ? milestone.due_date.slice(0, 10) : null,
      completed_at: milestone.completed_at ?? null,
      ...changes,
    };
  }

  // ---------- Add ----------
  // If this throws (e.g. 422), MilestoneForm shows the errors and the popup stays open
  async function handleCreate(values) {
    await api.post("/milestones", {
      project_id: project.id,
      workspace_id: workspaceId,
      completed_at: null,
      ...values,
    });
    setEditing(null);
    setNotice("");
    setAddingTitle(values.title);

    // The API saves in the background (202) and doesn't return the new
    // milestone, so check the list until it appears (up to 6 times, 1s apart)
    let found = null;
    for (let tries = 0; tries < 6 && !found && aliveRef.current; tries++) {
      if (tries > 0) await wait(1000);
      try {
        const list = toList(await api.get(listPath));
        found = list.find(
          (m) => !knownIdsRef.current.has(m.id) && m.title === values.title,
        );
      } catch {
        // Network hiccup: try again next round
      }
    }
    if (!aliveRef.current) return;

    setAddingTitle("");
    if (found) {
      knownIdsRef.current.add(found.id);
      setMilestones((prev) => sortMilestones([...prev, found]));
      setNotice(`"${values.title}" was added.`);
    } else {
      setNotice(
        `"${values.title}" was saved. Refresh the page in a moment to see it.`,
      );
    }
  }

  // ---------- Edit ----------
  async function handleUpdate(values) {
    const milestone = editing;
    await api.put(`/milestones/${milestone.id}`, fullBody(milestone, values));
    // The API saves in the background (202), so show the new values ourselves
    setMilestones((prev) =>
      sortMilestones(
        prev.map((m) => (m.id === milestone.id ? { ...m, ...values } : m)),
      ),
    );
    setEditing(null);
    setNotice(`"${values.title}" was updated.`);
  }

  // ---------- Complete / reopen ----------
  async function handleToggle(milestone) {
    const completedAt = milestone.completed_at
      ? null
      : new Date().toISOString();

    setBusyId(milestone.id);
    setActionError("");
    setNotice("");
    // Optimistic update: tick straight away, undo if the API fails
    setMilestones((prev) =>
      sortMilestones(
        prev.map((m) =>
          m.id === milestone.id ? { ...m, completed_at: completedAt } : m,
        ),
      ),
    );
    try {
      await api.put(
        `/milestones/${milestone.id}`,
        fullBody(milestone, { completed_at: completedAt }),
      );
    } catch (err) {
      setMilestones((prev) =>
        sortMilestones(
          prev.map((m) =>
            m.id === milestone.id
              ? { ...m, completed_at: milestone.completed_at }
              : m,
          ),
        ),
      );
      setActionError(`Could not update "${milestone.title}": ${err.message}`);
    } finally {
      setBusyId(null);
    }
  }

  // ---------- Delete ----------
  async function handleDelete(milestone) {
    const confirmed = await confirm({
      title: "Delete milestone?",
      message: `"${milestone.title}" will be permanently deleted. This cannot be undone.`,
    });
    if (!confirmed) return;

    setBusyId(milestone.id);
    setDeletingId(milestone.id);
    setActionError("");
    setNotice("");
    try {
      await api.delete(`/milestones/${milestone.id}`);
      setMilestones((prev) => prev.filter((m) => m.id !== milestone.id));
    } catch (err) {
      setActionError(`Could not delete "${milestone.title}": ${err.message}`);
    } finally {
      setBusyId(null);
      setDeletingId(null);
    }
  }

  // ---------- Render ----------
  const today = todayString();
  const completedCount = milestones.filter((m) => m.completed_at).length;
  const percent = milestones.length
    ? Math.round((completedCount / milestones.length) * 100)
    : 0;

  return (
    <section className="card" aria-labelledby="milestones-heading">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2
            id="milestones-heading"
            className="text-lg font-semibold text-heading"
          >
            Milestones
          </h2>
          {milestones.length > 0 ? (
            <p className="text-sm text-muted">
              {completedCount} of {milestones.length} completed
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
          disabled={!workspaceId}
        >
          <Plus size={16} aria-hidden="true" />
          New milestone
        </button>
      </div>

      {milestones.length > 0 ? (
        <div className="mt-3 h-2 w-full bg-border" aria-hidden="true">
          <div
            className="h-2 bg-primary motion-safe:transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
      ) : null}

      {!workspaceId ? (
        <p className="alert-error mt-4" role="alert">
          This project has no workspace, so milestones can&apos;t be added.
        </p>
      ) : null}

      {notice ? (
        <p className="alert-success mt-4" role="status">
          {notice}
        </p>
      ) : null}

      {actionError ? (
        <p className="alert-error mt-4" role="alert">
          {actionError}
        </p>
      ) : null}

      <div className="mt-4">
        {loading ? (
          <p className="loading-text" role="status">
            Loading milestones...
          </p>
        ) : loadError ? (
          <p className="alert-error" role="alert">
            {loadError}
          </p>
        ) : milestones.length === 0 && !addingTitle ? (
          <p className="text-muted">
            No milestones yet. Add one to mark key dates for this project.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {/* Saved but not confirmed by the API yet */}
            {addingTitle ? (
              <li className="flex min-h-11 items-center gap-3 py-3">
                <Loader2
                  size={20}
                  aria-hidden="true"
                  className="text-muted motion-safe:animate-spin"
                />
                <p className="text-muted">
                  {addingTitle}
                  <span className="sr-only"> (adding)</span>
                </p>
              </li>
            ) : null}

            {milestones.map((m) => {
              const done = Boolean(m.completed_at);
              const overdue =
                !done && m.due_date && m.due_date.slice(0, 10) < today;
              const busy = busyId === m.id;

              return (
                <li key={m.id} className="flex items-start gap-3 py-3">
                  <input
                    type="checkbox"
                    id={`milestone-${m.id}`}
                    className="mt-1 size-5 shrink-0 accent-primary"
                    checked={done}
                    onChange={() => handleToggle(m)}
                    disabled={busy}
                  />

                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor={`milestone-${m.id}`}
                      className={`block break-words font-medium ${done ? "text-muted line-through" : "text-heading"}`}
                    >
                      {m.title}
                    </label>

                    <p className="mt-0.5 text-sm">
                      {done ? (
                        <span className="text-muted">
                          Completed {formatDate(m.completed_at.slice(0, 10))}
                        </span>
                      ) : m.due_date ? (
                        <span
                          className={
                            overdue ? "font-medium text-danger" : "text-muted"
                          }
                        >
                          Due {formatDate(m.due_date)}
                          {overdue ? " (overdue)" : ""}
                        </span>
                      ) : (
                        <span className="text-muted">No due date</span>
                      )}
                    </p>

                    {m.description ? (
                      <p className="mt-1 whitespace-pre-line break-words text-sm text-body">
                        {m.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="-my-1 flex shrink-0 gap-1">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => {
                        setNotice("");
                        setEditing(m);
                      }}
                      disabled={busy}
                      aria-haspopup="dialog"
                      aria-label={`Edit ${m.title}`}
                      title="Edit"
                    >
                      <Pencil size={18} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn-danger"
                      onClick={() => handleDelete(m)}
                      disabled={busy}
                      aria-label={`Delete ${m.title}`}
                      title="Delete"
                    >
                      {deletingId === m.id ? (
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

      {/* Add / edit popup */}
      <Modal
        open={editing !== null}
        title={editing === "new" ? "New milestone" : "Edit milestone"}
        onClose={() => setEditing(null)}
      >
        {editing === "new" ? (
          <MilestoneForm
            onSubmit={handleCreate}
            onCancel={() => setEditing(null)}
            submitLabel="Add milestone"
          />
        ) : editing ? (
          <MilestoneForm
            initialValues={milestoneToFormValues(editing)}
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
