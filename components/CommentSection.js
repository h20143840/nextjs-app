"use client";

import { useEffect, useRef, useState } from "react";
import { api, toList, firstErrors, getEmail } from "@/lib/api";
import { Loader2, Pencil, Send, Trash2 } from "lucide-react";
import { useConfirm } from "@/lib/useConfirm";

// Pause for a moment without freezing the page
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// IDs are ULIDs, which sort by creation time, so comparing them = comparing dates
const oldestFirst = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// "Ms. Monique Ritchie" -> "MR"
function initials(name = "") {
  return (
    name
      .split(" ")
      .filter((word) => /^[A-Za-z]/.test(word) && !word.endsWith("."))
      .slice(0, 2)
      .map((word) => word[0].toUpperCase())
      .join("") || "?"
  );
}

// The API gives email as { address, verified }; accept a plain string too
function emailOf(user) {
  const email = user?.email;
  return (
    typeof email === "string" ? email : (email?.address ?? "")
  ).toLowerCase();
}

// Comments for a task or a project.
//   <CommentSection commentableType="task" commentableId={id} />
//   <CommentSection commentableType="project" commentableId={id} />
// className: extra classes for the outer card (e.g. to make it fill a column)
export default function CommentSection({
  commentableType,
  commentableId,
  className = "",
}) {
  // GET /comments/tasks/:id or /comments/projects/:id
  const listPath = `/comments/${commentableType}s/${commentableId}`;

  // Loading the list
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [myEmail, setMyEmail] = useState(""); // to show edit/delete on your own comments
  const knownIdsRef = useRef(new Set()); // ids already on screen

  // New comment
  const [content, setContent] = useState("");
  const [addError, setAddError] = useState("");
  const [addNotice, setAddNotice] = useState("");
  const [posting, setPosting] = useState(false);

  // Inline edit (one at a time)
  const [editingId, setEditingId] = useState(null);
  const [editContent, setEditContent] = useState("");
  const [editError, setEditError] = useState("");

  // Row actions
  const [busyId, setBusyId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [actionError, setActionError] = useState("");

  const [confirm, confirmDialog] = useConfirm();

  // Scroll the list to the newest (bottom) comment on load and when one is added
  const listRef = useRef(null);
  const lastCountRef = useRef(0);
  useEffect(() => {
    const list = listRef.current;
    if (list && comments.length > lastCountRef.current) {
      list.scrollTop = list.scrollHeight;
    }
    lastCountRef.current = comments.length;
  }, [comments.length]);

  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        const list = toList(await api.get(listPath));
        if (ignore) return;
        knownIdsRef.current = new Set(list.map((c) => c.id));
        setComments([...list].sort(oldestFirst));
        setMyEmail(getEmail()?.toLowerCase() ?? "");
        setLoadError("");
      } catch (err) {
        if (!ignore) setLoadError(err.message || "Could not load comments.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, [listPath]);

  // ---------- Add ----------
  async function handleSubmit(event) {
    event.preventDefault();
    const text = content.trim();
    if (!text) {
      setAddError("Write a comment first.");
      return;
    }

    setPosting(true);
    setAddError("");
    setAddNotice("");
    setActionError("");
    try {
      await api.post("/comments", {
        commentable_id: commentableId,
        commentable_type: commentableType, // "task" or "project" (lowercase)
        content: text,
      });
      setContent("");

      // The API saves in the background (202 Accepted) and doesn't return the
      // new comment, so fetch the list until a new comment with this text
      // appears (up to 6 times, 1 second apart).
      let found = null;
      for (let tries = 0; tries < 6 && !found; tries++) {
        if (tries > 0) await wait(1000);
        const list = toList(await api.get(listPath));
        found = list.find(
          (c) => !knownIdsRef.current.has(c.id) && c.content === text,
        );
      }

      if (found) {
        knownIdsRef.current.add(found.id);
        setComments((prev) => [...prev, found].sort(oldestFirst));
      } else {
        setAddNotice("Posted. Refresh the page in a moment to see it.");
      }
    } catch (err) {
      // The text stays in the box if the POST failed, so nothing is lost
      const fieldErrors = err.errors ? firstErrors(err.errors) : {};
      setAddError(fieldErrors.content || err.message);
    } finally {
      setPosting(false);
    }
  }

  // Ctrl+Enter (Cmd+Enter on Mac) posts; plain Enter is a new line
  function handleKeyDown(event) {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (!posting) event.currentTarget.form.requestSubmit();
    }
  }

  // ---------- Edit ----------
  function startEdit(comment) {
    setEditingId(comment.id);
    setEditContent(comment.content);
    setEditError("");
    setActionError("");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditContent("");
    setEditError("");
  }

  async function handleSaveEdit(event, comment) {
    event.preventDefault();
    const text = editContent.trim();
    if (!text) {
      setEditError("A comment can't be empty.");
      return;
    }

    setBusyId(comment.id);
    setEditError("");
    try {
      await api.put(`/comments/${comment.id}`, {
        commentable_id: commentableId,
        commentable_type: commentableType,
        content: text,
      });
      setComments((prev) =>
        prev.map((c) => (c.id === comment.id ? { ...c, content: text } : c)),
      );
      cancelEdit();
    } catch (err) {
      const fieldErrors = err.errors ? firstErrors(err.errors) : {};
      setEditError(fieldErrors.content || err.message);
    } finally {
      setBusyId(null);
    }
  }

  // Ctrl+Enter saves, Escape cancels
  function handleEditKeyDown(event) {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      event.currentTarget.form.requestSubmit();
    }
    if (event.key === "Escape") {
      event.preventDefault();
      cancelEdit();
    }
  }

  // ---------- Delete ----------
  async function handleDelete(comment) {
    const confirmed = await confirm({
      title: "Delete comment?",
      message: `This comment by ${comment.user?.name ?? "Unknown user"} will be permanently deleted.`,
    });
    if (!confirmed) return;

    setBusyId(comment.id);
    setDeletingId(comment.id);
    setActionError("");
    try {
      await api.delete(`/comments/${comment.id}`);
      // Its id stays in knownIdsRef, so it can't come back from a slow API response
      setComments((prev) => prev.filter((c) => c.id !== comment.id));
    } catch (err) {
      setActionError(`Could not delete the comment: ${err.message}`);
    } finally {
      setBusyId(null);
      setDeletingId(null);
    }
  }

  // ---------- Render ----------
  // Layout: heading at the top, comments scroll in the middle (oldest at the
  // top, newest at the bottom), and the new-comment box sits at the bottom.
  return (
    <section
      className={`card flex flex-col ${className}`}
      aria-labelledby="comments-heading"
    >
      <h2
        id="comments-heading"
        className="shrink-0 text-lg font-semibold text-heading"
      >
        Comments
        {comments.length > 0 ? (
          <span className="ml-2 text-sm font-normal text-muted">
            ({comments.length})
          </span>
        ) : null}
      </h2>

      {actionError ? (
        <p className="alert-error mt-4 shrink-0" role="alert">
          {actionError}
        </p>
      ) : null}

      {/* The scrolling part. tabIndex lets keyboard users focus it and scroll with the arrow keys. */}
      <div
        ref={listRef}
        tabIndex={0}
        role="region"
        aria-label="Comments list"
        className="mt-4 max-h-[28rem] min-h-0 flex-1 overflow-y-auto lg:max-h-none"
      >
        {loading ? (
          <p className="loading-text" role="status">
            Loading comments...
          </p>
        ) : loadError ? (
          <p className="alert-error" role="alert">
            {loadError}
          </p>
        ) : comments.length === 0 ? (
          <p className="text-muted">No comments yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {comments.map((comment) => {
              const name = comment.user?.name ?? "Unknown user";
              const mine = myEmail !== "" && emailOf(comment.user) === myEmail;
              const busy = busyId === comment.id;

              return (
                <li key={comment.id} className="flex gap-3 py-4">
                  <div
                    className="flex size-9 shrink-0 items-center justify-center bg-sky-100 text-sm font-semibold text-sky-800"
                    aria-hidden="true"
                  >
                    {initials(name)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm">
                        <span className="font-semibold text-heading">
                          {name}
                          {mine ? (
                            <span className="font-normal text-muted">
                              {" "}
                              (you)
                            </span>
                          ) : null}
                        </span>{" "}
                        {comment.created?.human ? (
                          <time
                            dateTime={comment.created.string}
                            title={comment.created.string}
                            className="text-muted"
                          >
                            · {comment.created.human}
                          </time>
                        ) : null}
                      </p>

                      {/* Admins can manage every comment */}
                      {editingId !== comment.id ? (
                        <div className="-my-2 flex shrink-0 gap-1">
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => startEdit(comment)}
                            disabled={busy}
                            aria-label={`Edit comment by ${name}`}
                            title="Edit"
                          >
                            <Pencil size={16} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn-danger"
                            onClick={() => handleDelete(comment)}
                            disabled={busy}
                            aria-label={`Delete comment by ${name}`}
                            title="Delete"
                          >
                            {deletingId === comment.id ? (
                              <Loader2
                                size={16}
                                aria-hidden="true"
                                className="motion-safe:animate-spin"
                              />
                            ) : (
                              <Trash2 size={16} aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      ) : null}
                    </div>

                    {editingId === comment.id ? (
                      <form
                        noValidate
                        onSubmit={(event) => handleSaveEdit(event, comment)}
                        className="mt-2 space-y-2"
                      >
                        <label
                          htmlFor={`edit-comment-${comment.id}`}
                          className="sr-only"
                        >
                          Edit comment by {name}
                        </label>
                        <textarea
                          id={`edit-comment-${comment.id}`}
                          rows={3}
                          className="input resize-y"
                          value={editContent}
                          onChange={(event) =>
                            setEditContent(event.target.value)
                          }
                          onKeyDown={handleEditKeyDown}
                          aria-invalid={editError ? "true" : "false"}
                          aria-describedby={
                            editError
                              ? `edit-comment-${comment.id}-error`
                              : undefined
                          }
                          autoFocus
                        />
                        {editError ? (
                          <p
                            id={`edit-comment-${comment.id}-error`}
                            className="error-text"
                            role="alert"
                          >
                            {editError}
                          </p>
                        ) : null}
                        <div className="flex flex-wrap gap-2">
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
                        </div>
                      </form>
                    ) : (
                      <p className="mt-1 whitespace-pre-line break-words text-body">
                        {comment.content}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* New comment */}
      {!loadError ? (
        <form
          noValidate
          onSubmit={handleSubmit}
          className="mt-4 shrink-0 space-y-2 border-t border-border pt-4"
        >
          <label htmlFor="new-comment" className="sr-only">
            Add a comment
          </label>
          <textarea
            id="new-comment"
            rows={2}
            className="input resize-none"
            placeholder="Add a comment..."
            value={content}
            onChange={(event) => setContent(event.target.value)}
            onKeyDown={handleKeyDown}
            aria-invalid={addError ? "true" : "false"}
            aria-describedby={
              addError
                ? "new-comment-error new-comment-hint"
                : "new-comment-hint"
            }
          />
          {addError ? (
            <p id="new-comment-error" className="error-text" role="alert">
              {addError}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p id="new-comment-hint" className="text-xs text-muted">
              Ctrl+Enter (⌘+Enter on Mac) to post
            </p>
            <button type="submit" className="btn-primary" disabled={posting}>
              {posting ? (
                <Loader2
                  size={16}
                  aria-hidden="true"
                  className="motion-safe:animate-spin"
                />
              ) : (
                <Send size={16} aria-hidden="true" />
              )}
              {posting ? "Posting..." : "Post"}
            </button>
          </div>
          {addNotice ? (
            <p className="text-sm text-muted" role="status">
              {addNotice}
            </p>
          ) : null}
        </form>
      ) : null}

      {confirmDialog}
    </section>
  );
}
