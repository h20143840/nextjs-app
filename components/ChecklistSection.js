"use client";

import { useEffect, useRef, useState } from "react";
import { api, toItem, firstErrors } from "@/lib/api";
import { Loader2, Pencil, RotateCcw, Trash2, X } from "lucide-react";
import { useConfirm } from "@/lib/useConfirm";

// Pause for a moment without freezing the page
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Most items that can be added in one go (each one is a separate POST)
const MAX_ITEMS_AT_ONCE = 20;
// How long to keep checking for a saved item before saying "refresh"
const WAIT_LIMIT_MS = 8000;

// Typed separator for adding several items in one go, e.g. "Write tests; Fix login"
const SEPARATOR = ";";

// Turn the box's text into labels: one per line and/or separated by ";".
// Bullets/numbers at the start are removed and empty parts are skipped.
function textToLabels(text) {
  return text
    .split(/\r?\n/)
    .flatMap((line) => line.split(SEPARATOR))
    .map((part) =>
      part.replace(/^\s*(?:[-*•]\s+|\d+[.)]\s+|\[[ xX]?\]\s*)/, "").trim(),
    )
    .filter(Boolean);
}

// Checklist for one task: list, tick/untick, add (one or many), rename, delete.
// Used in components/TaskDetail.js as <ChecklistSection taskId={id} />
export default function ChecklistSection({ taskId }) {
  // Loading the list
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Add form
  const [newLabel, setNewLabel] = useState("");
  const [addError, setAddError] = useState("");
  const [addNotice, setAddNotice] = useState("");
  const inputRef = useRef(null);

  // Items added but not confirmed by the API yet.
  // Each: { tempId, label, status: "queued" | "sending" | "waiting" | "slow" | "error", error, waitingSince }
  // pendingRef always has the latest list (for the async code below);
  // the state copy is only for showing it on screen.
  const [pending, setPending] = useState([]);
  const pendingRef = useRef([]);
  const queueRef = useRef([]); // pending items waiting to be POSTed, in order
  const sendingRef = useRef(false); // is the queue being sent right now?
  const checkingRef = useRef(false); // is the "check for new items" loop running?
  const knownIdsRef = useRef(new Set()); // ids of items already on screen
  const tempCounterRef = useRef(0);
  const aliveRef = useRef(true); // false after leaving the page, stops the loops

  // Inline edit (only one row at a time)
  const [editingId, setEditingId] = useState(null);
  const [editLabel, setEditLabel] = useState("");
  const [editError, setEditError] = useState("");

  // Row actions (toggle / save / delete)
  const [busyId, setBusyId] = useState(null);
  const [deletingId, setDeletingId] = useState(null); // shows the spinner on the bin
  const [actionError, setActionError] = useState("");

  const [confirm, confirmDialog] = useConfirm();

  // Scroll to the newest item when one is added (same as the comments panel)
  const listRef = useRef(null);
  const lastCountRef = useRef(0);
  const rowCount = items.length + pending.length;
  useEffect(() => {
    const list = listRef.current;
    if (list && rowCount > lastCountRef.current) {
      list.scrollTop = list.scrollHeight;
    }
    lastCountRef.current = rowCount;
  }, [rowCount]);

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
        // No "items for one task" endpoint, but Show Task includes checklist_items
        const data = await api.get(`/tasks/${taskId}`);
        if (ignore) return;
        const list = toItem(data)?.checklist_items ?? [];
        knownIdsRef.current = new Set(list.map((i) => i.id));
        setItems(list);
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

  // ---------- Pending items ----------

  // Change the pending list (keeps the ref and the on-screen state in step)
  function updatePending(change) {
    pendingRef.current = change(pendingRef.current);
    setPending(pendingRef.current);
  }

  function setPendingStatus(tempId, fields) {
    updatePending((list) =>
      list.map((p) => (p.tempId === tempId ? { ...p, ...fields } : p)),
    );
  }

  // Add labels: show them straight away as pending rows, then send them in the background
  function addLabels(labels) {
    const newEntries = labels.map((label) => {
      tempCounterRef.current += 1;
      return {
        tempId: `temp-${tempCounterRef.current}`,
        label,
        status: "queued",
      };
    });
    updatePending((list) => [...list, ...newEntries]);
    queueRef.current.push(...newEntries);
    sendQueue();
  }

  // POST queued items one at a time (not all at once, to stay under the rate limit)
  async function sendQueue() {
    if (sendingRef.current) return; // already running; it will pick up the new items
    sendingRef.current = true;
    try {
      while (queueRef.current.length > 0 && aliveRef.current) {
        const entry = queueRef.current.shift();
        setPendingStatus(entry.tempId, { status: "sending", error: "" });
        try {
          await api.post("/checklist-items", {
            task_id: taskId,
            label: entry.label,
            completed: false,
          });
          // Saved (202), but the API may not show it yet
          setPendingStatus(entry.tempId, {
            status: "waiting",
            waitingSince: Date.now(),
          });
          checkForNewItems();
        } catch (err) {
          const fieldErrors = err.errors ? firstErrors(err.errors) : {};
          setPendingStatus(entry.tempId, {
            status: "error",
            error: fieldErrors.label || err.message,
          });
        }
      }
    } finally {
      sendingRef.current = false;
    }
  }

  // The API saves in the background (202 Accepted), so keep fetching the task
  // until each "waiting" item shows up, then swap it for the real item.
  async function checkForNewItems() {
    if (checkingRef.current) return; // already running; it checks all waiting items
    checkingRef.current = true;
    try {
      while (aliveRef.current) {
        let serverItems = null;
        try {
          serverItems =
            toItem(await api.get(`/tasks/${taskId}`))?.checklist_items ?? [];
        } catch {
          // Network hiccup: just try again on the next round
        }

        if (serverItems && aliveRef.current) {
          // Items the API has that aren't on screen yet
          const fresh = serverItems.filter(
            (i) => !knownIdsRef.current.has(i.id),
          );
          const confirmed = [];
          const confirmedTempIds = new Set();

          // Match each waiting item to a fresh item with the same label (oldest first)
          for (const p of pendingRef.current) {
            if (p.status !== "waiting") continue;
            const index = fresh.findIndex((i) => i.label === p.label);
            if (index === -1) continue;
            const [item] = fresh.splice(index, 1);
            knownIdsRef.current.add(item.id);
            confirmed.push(item);
            confirmedTempIds.add(p.tempId);
          }

          if (confirmed.length > 0) {
            setItems((prev) => [...prev, ...confirmed]);
          }
          // Remove confirmed rows; give up on rows that have waited too long
          updatePending((list) =>
            list
              .filter((p) => !confirmedTempIds.has(p.tempId))
              .map((p) =>
                p.status === "waiting" &&
                Date.now() - p.waitingSince > WAIT_LIMIT_MS
                  ? { ...p, status: "slow" }
                  : p,
              ),
          );
        }

        if (!pendingRef.current.some((p) => p.status === "waiting")) break;
        await wait(1000);
      }
    } finally {
      checkingRef.current = false;
    }
  }

  function retryPending(entry) {
    setPendingStatus(entry.tempId, { status: "queued", error: "" });
    queueRef.current.push(entry);
    sendQueue();
  }

  function dismissPending(entry) {
    updatePending((list) => list.filter((p) => p.tempId !== entry.tempId));
  }

  // ---------- Add (Enter adds; one item per line and/or separated by ";") ----------
  function handleAdd(event) {
    event.preventDefault();
    const labels = textToLabels(newLabel);

    if (labels.length === 0) {
      setAddError("Enter a label for the checklist item.");
      return;
    }
    setAddError("");
    setActionError("");
    setAddNotice(
      labels.length > MAX_ITEMS_AT_ONCE
        ? `Only the first ${MAX_ITEMS_AT_ONCE} items were added. Add the rest separately.`
        : "",
    );
    addLabels(labels.slice(0, MAX_ITEMS_AT_ONCE));
    setNewLabel("");
    inputRef.current?.focus(); // ready for the next one, even after clicking the button
  }

  // Enter = add, Shift+Enter = new line
  function handleKeyDown(event) {
    // isComposing: don't submit while typing with an input method (e.g. Japanese/Chinese)
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault(); // stop the textarea adding a line break
      event.currentTarget.form.requestSubmit(); // runs handleAdd, like clicking the button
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
    const confirmed = await confirm({
      title: "Delete checklist item?",
      message: `"${item.label}" will be removed from this task.`,
    });
    if (!confirmed) return;

    setBusyId(item.id);
    setDeletingId(item.id);
    setActionError("");
    try {
      await api.delete(`/checklist-items/${item.id}`);
      // Its id stays in knownIdsRef, so it can't come back from a slow API response
      setItems((prev) => prev.filter((i) => i.id !== item.id));
    } catch (err) {
      setActionError(`Could not delete "${item.label}": ${err.message}`);
    } finally {
      setBusyId(null);
      setDeletingId(null);
    }
  }

  // ---------- Render ----------
  const doneCount = items.filter((i) => Boolean(i.completed)).length;
  const percent = items.length
    ? Math.round((doneCount / items.length) * 100)
    : 0;
  const savingCount = pending.filter((p) =>
    ["queued", "sending", "waiting"].includes(p.status),
  ).length;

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

      {/* Announces saving progress to screen readers */}
      <p className="sr-only" role="status">
        {savingCount > 0
          ? `Saving ${savingCount} checklist ${savingCount === 1 ? "item" : "items"}`
          : ""}
      </p>

      {actionError ? (
        <p className="alert-error mt-4" role="alert">
          {actionError}
        </p>
      ) : null}

      <div className="mt-4">
        {loading ? (
          <p className="loading-text" role="status">
            Loading checklist...
          </p>
        ) : loadError ? (
          <p className="alert-error" role="alert">
            {loadError}
          </p>
        ) : items.length === 0 && pending.length === 0 ? (
          <p className="text-muted">
            No checklist items yet. Add the first one below.
          </p>
        ) : (
          // About 8 rows, then the list scrolls; the add box stays visible below
          <ul
            ref={listRef}
            tabIndex={0}
            aria-label="Checklist items"
            className="max-h-[18rem] divide-y divide-border overflow-y-auto"
          >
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
                        {deletingId === item.id ? (
                          <Loader2
                            size={18}
                            aria-hidden="true"
                            className="motion-safe:animate-spin"
                          />
                        ) : (
                          <Trash2 size={18} aria-hidden="true" />
                        )}
                      </button>
                    </>
                  )}
                </li>
              );
            })}

            {/* Not confirmed by the API yet: no checkbox, edit or delete until they are */}
            {pending.map((p) => (
              <li
                key={p.tempId}
                className="flex min-h-11 flex-wrap items-center gap-3 py-2"
              >
                {p.status === "error" ? (
                  <>
                    <span className="size-5" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-body">{p.label}</p>
                      <p className="text-sm text-danger">
                        Not saved: {p.error}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => retryPending(p)}
                      aria-label={`Retry adding ${p.label}`}
                      title="Retry"
                    >
                      <RotateCcw size={18} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => dismissPending(p)}
                      aria-label={`Remove ${p.label}`}
                      title="Remove"
                    >
                      <X size={18} aria-hidden="true" />
                    </button>
                  </>
                ) : p.status === "slow" ? (
                  <>
                    <span className="size-5" aria-hidden="true" />
                    <p className="min-w-0 flex-1 break-words text-muted">
                      {p.label}
                      <span className="block text-sm">
                        Saved. Refresh the page in a moment to see it.
                      </span>
                    </p>
                  </>
                ) : (
                  <>
                    <Loader2
                      size={20}
                      aria-hidden="true"
                      className="text-muted motion-safe:animate-spin"
                    />
                    <p className="min-w-0 flex-1 break-words text-muted">
                      {p.label}
                      <span className="sr-only"> (saving)</span>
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
            <label htmlFor="new-checklist-label" className="label">
              New item
            </label>
            <textarea
              id="new-checklist-label"
              ref={inputRef}
              className="input resize-none"
              rows={Math.min(6, newLabel.split("\n").length)}
              value={newLabel}
              onChange={(event) => setNewLabel(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Write tests; Fix login bug"
              aria-invalid={addError ? "true" : "false"}
              aria-describedby={
                addError
                  ? "new-checklist-label-error new-checklist-hint"
                  : "new-checklist-hint"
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
            <p id="new-checklist-hint" className="mt-1 text-xs text-muted">
              Enter to add, Shift+Enter for a new line. One item per line, or
              separate them with ;
            </p>
          </div>
          <button type="submit" className="btn-primary sm:mt-6">
            Add item
          </button>
          {addNotice ? (
            <p className="w-full text-sm text-muted" role="status">
              {addNotice}
            </p>
          ) : null}
        </form>
      ) : null}

      {confirmDialog}
    </section>
  );
}
