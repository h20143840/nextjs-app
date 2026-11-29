"use client";

import { useEffect, useState } from "react";
import { api, toItem, firstErrors } from "@/lib/api";
import { Pencil, Trash2 } from "lucide-react";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Checklist for one task: list, tick/untick, add, rename, delete.
// Used on app/(private)/tasks/[id]/page.js as <ChecklistSection taskId={id} />
export default function ChecklistSection({ taskId }) {
  // Loading the list
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Add form
  const [newLabel, setNewLabel] = useState("");
  const [addError, setAddError] = useState("");
  const [adding, setAdding] = useState(false);
  const [addNotice, setAddNotice] = useState("");

  // Inline edit (only one row at a time)
  const [editingId, setEditingId] = useState(null);
  const [editLabel, setEditLabel] = useState("");
  const [editError, setEditError] = useState("");

  // Row actions (toggle / save / delete)
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        // No "items for one task" endpoint, but Show Task includes checklist_items
        const data = await api.get(`/tasks/${taskId}`);
        if (ignore) return;
        const task = toItem(data);
        setItems(task?.checklist_items ?? []);
        setLoadError("");
      } catch (err) {
        if (!ignore)
          setLoadError(err.message || "Could not load the checklist.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, [taskId]);

  // ---------- Add ----------
  async function handleAdd(event) {
    event.preventDefault();
    const label = newLabel.trim();
    if (!label) {
      setAddError("Enter a label for the checklist item.");
      return;
    }

    setAdding(true);
    setAddError("");
    setAddNotice("");
    setActionError("");
    try {
      await api.post("/checklist-items", {
        task_id: taskId,
        label,
        completed: false,
      });
      setNewLabel("");

      // The API saves in the background (202 Accepted), so the new item may
      // not be there yet. Count items with this label now, then check again
      // (up to 6 times, 1 second apart) until there is one more.
      const countBefore = items.filter((i) => i.label === label).length;
      let latest = items;
      let found = false;

      for (let tries = 0; tries < 6 && !found; tries++) {
        if (tries > 0) await wait(1000);
        const task = toItem(await api.get(`/tasks/${taskId}`));
        latest = task?.checklist_items ?? [];
        found = latest.filter((i) => i.label === label).length > countBefore;
      }

      setItems(latest);
      if (!found) {
        setAddNotice(
          `"${label}" was saved but hasn't appeared yet. Refresh the page in a moment.`,
        );
      }
    } catch (err) {
      const fieldErrors = err.errors ? firstErrors(err.errors) : {};
      setAddError(fieldErrors.label || fieldErrors.task_id || err.message);
    } finally {
      setAdding(false);
    }
  }

  // ---------- Toggle completed ----------
  async function handleToggle(item) {
    const newValue = !item.completed; // works for 0/1 and true/false

    setBusyId(item.id);
    setActionError("");
    // Optimistic update: tick the box straight away, undo it if the API fails
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, completed: newValue } : i)),
    );
    try {
      await api.put(`/checklist-items/${item.id}`, {
        task_id: taskId,
        label: item.label,
        completed: newValue,
      });
    } catch (err) {
      setItems((prev) =>
        prev.map((i) =>
          i.id === item.id ? { ...i, completed: item.completed } : i,
        ),
      );
      setActionError(`Could not update "${item.label}": ${err.message}`);
    } finally {
      setBusyId(null);
    }
  }

  // ---------- Edit label ----------
  function startEdit(item) {
    setEditingId(item.id);
    setEditLabel(item.label);
    setEditError("");
    setActionError("");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditLabel("");
    setEditError("");
  }

  async function handleSaveEdit(event, item) {
    event.preventDefault();
    const label = editLabel.trim();
    if (!label) {
      setEditError("Label cannot be empty.");
      return;
    }

    setBusyId(item.id);
    setEditError("");
    try {
      await api.put(`/checklist-items/${item.id}`, {
        task_id: taskId,
        label,
        completed: Boolean(item.completed),
      });
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, label } : i)),
      );
      cancelEdit();
    } catch (err) {
      const fieldErrors = err.errors ? firstErrors(err.errors) : {};
      setEditError(fieldErrors.label || err.message);
    } finally {
      setBusyId(null);
    }
  }

  // ---------- Delete ----------
  async function handleDelete(item) {
    if (!window.confirm(`Delete checklist item "${item.label}"?`)) return;

    setBusyId(item.id);
    setActionError("");
    try {
      await api.delete(`/checklist-items/${item.id}`);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
    } catch (err) {
      setActionError(`Could not delete "${item.label}": ${err.message}`);
    } finally {
      setBusyId(null);
    }
  }

  // ---------- Render ----------
  const doneCount = items.filter((i) => Boolean(i.completed)).length;
  const percent = items.length
    ? Math.round((doneCount / items.length) * 100)
    : 0;

  return (
    <section className="card" aria-labelledby="checklist-heading">
      <div className="flex items-center justify-between gap-4">
        <h2
          id="checklist-heading"
          className="text-lg font-semibold text-heading"
        >
          Checklist
        </h2>
        {items.length > 0 ? (
          <p className="text-sm text-muted">
            {doneCount} of {items.length} done
          </p>
        ) : null}
      </div>

      {items.length > 0 ? (
        <div className="mt-2 h-2 w-full bg-border" aria-hidden="true">
          <div
            className="h-2 bg-primary motion-safe:transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
      ) : null}

      {actionError ? (
        <p className="alert-error mt-4" role="alert">
          {actionError}
        </p>
      ) : null}

      <div className="mt-4">
        {loading ? (
          <p className="loading-text">Loading checklist...</p>
        ) : loadError ? (
          <p className="alert-error" role="alert">
            {loadError}
          </p>
        ) : items.length === 0 ? (
          <p className="empty-state">
            No checklist items yet. Add the first one below.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((item) => {
              const done = Boolean(item.completed);
              const busy = busyId === item.id;

              return (
                <li
                  key={item.id}
                  className="flex min-h-11 flex-wrap items-center gap-3 py-2"
                >
                  {editingId === item.id ? (
                    <form
                      noValidate
                      onSubmit={(event) => handleSaveEdit(event, item)}
                      className="flex w-full flex-wrap items-start gap-2"
                    >
                      <label htmlFor={`edit-${item.id}`} className="sr-only">
                        Edit label
                      </label>
                      <div className="min-w-0 flex-1">
                        <input
                          id={`edit-${item.id}`}
                          className="input"
                          value={editLabel}
                          onChange={(event) => setEditLabel(event.target.value)}
                          aria-invalid={editError ? "true" : "false"}
                          aria-describedby={
                            editError ? `edit-${item.id}-error` : undefined
                          }
                          autoFocus
                        />
                        {editError ? (
                          <p
                            id={`edit-${item.id}-error`}
                            className="error-text"
                            role="alert"
                          >
                            {editError}
                          </p>
                        ) : null}
                      </div>
                      <button
                        type="submit"
                        className="btn-primary"
                        disabled={busy}
                      >
                        {busy ? "Saving..." : "Save"}
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={cancelEdit}
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <>
                      <input
                        type="checkbox"
                        id={`check-${item.id}`}
                        className="size-5 accent-primary"
                        checked={done}
                        onChange={() => handleToggle(item)}
                        disabled={busy}
                      />
                      <label
                        htmlFor={`check-${item.id}`}
                        className={`min-w-0 flex-1 break-words ${done ? "text-muted line-through" : "text-body"}`}
                      >
                        {item.label}
                      </label>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => startEdit(item)}
                        disabled={busy}
                        aria-label={`Edit checklist item ${item.label}`}
                        title="Edit"
                      >
                        <Pencil size={18} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-btn-danger"
                        onClick={() => handleDelete(item)}
                        disabled={busy}
                        aria-label={`Delete checklist item ${item.label}`}
                        title="Delete"
                      >
                        <Trash2 size={18} aria-hidden="true" />
                      </button>
                    </>
                  )}
                </li>
              );
            })}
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
            <label htmlFor="new-checklist-label" className="label">
              New item
            </label>
            <input
              id="new-checklist-label"
              className="input"
              value={newLabel}
              onChange={(event) => setNewLabel(event.target.value)}
              placeholder="e.g. Write unit tests"
              aria-invalid={addError ? "true" : "false"}
              aria-describedby={
                addError ? "new-checklist-label-error" : undefined
              }
            />
            {addError ? (
              <p
                id="new-checklist-label-error"
                className="error-text"
                role="alert"
              >
                {addError}
              </p>
            ) : null}
          </div>
          <button
            type="submit"
            className="btn-primary sm:mt-6"
            disabled={adding}
          >
            {adding ? "Adding..." : "Add item"}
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
