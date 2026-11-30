"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, toList, getEmail } from "@/lib/api";
import { formatDate, isOverdue } from "@/lib/format";
import { emailOf, initials } from "@/lib/people";
import { fetchAllUsers } from "@/lib/users";
import { usePageTitle } from "@/lib/usePageTitle";
import Modal from "@/components/Modal";
import StatusBadge from "@/components/StatusBadge";

// Sort by due date, earliest first; no due date goes last
const byDueDate = (a, b) =>
  (a.due_date ?? "9999") < (b.due_date ?? "9999") ? -1 : 1;

// Users list. The API only has GET /users (no show, create, update or
// delete), so this page lists everyone; click a user to see their
// assigned tasks in a popup.
export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [myEmail, setMyEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Popup: null = closed, otherwise the user whose tasks are shown
  const [selected, setSelected] = useState(null);

  usePageTitle("Users");

  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        // Both at the same time; tasks are loaded once, for the popup
        const [allUsers, tasksJson] = await Promise.all([
          fetchAllUsers(), // every page, not just the first 50
          api.get("/tasks"),
        ]);
        if (ignore) return;
        setUsers(
          [...allUsers].sort((a, b) => (a.name ?? "").localeCompare(b.name)),
        );
        setTasks(toList(tasksJson));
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

  // Tasks for the popup: open ones first (soonest due), then done ones
  const assigned = selected
    ? tasks.filter((t) => t.assigned_to?.id === selected.id)
    : [];
  const openTasks = assigned.filter((t) => t.status !== "done").sort(byDueDate);
  const doneTasks = assigned.filter((t) => t.status === "done");
  const overdueCount = openTasks.filter((t) => isOverdue(t)).length;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title mb-0">Users</h1>
        {!loading && !error ? (
          <p className="text-sm text-muted">
            {users.length} {users.length === 1 ? "user" : "users"}
          </p>
        ) : null}
      </div>

      {loading ? (
        <p className="text-muted" role="status">
          Loading users...
        </p>
      ) : error ? (
        <p className="alert-error" role="alert">
          {error}
        </p>
      ) : users.length === 0 ? (
        <div className="empty-state">
          <p className="text-muted">No users in this workspace.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <caption className="sr-only">
              List of users. Select a name to see their tasks.
            </caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr
                  key={user.id}
                  onClick={() => setSelected(user)}
                  className="cursor-pointer"
                >
                  <td>
                    <div className="flex items-center gap-3">
                      <div
                        className="flex size-9 shrink-0 items-center justify-center bg-sky-100 text-sm font-semibold text-sky-800"
                        aria-hidden="true"
                      >
                        {initials(user.name)}
                      </div>
                      <span>
                        {/* A real button, so keyboard users can open the popup too */}
                        <button
                          type="button"
                          className="row-link text-left"
                          onClick={() => setSelected(user)}
                          aria-haspopup="dialog"
                        >
                          {user.name}
                        </button>
                        {myEmail !== "" && emailOf(user) === myEmail ? (
                          <span className="text-muted"> (you)</span>
                        ) : null}
                      </span>
                    </div>
                  </td>
                  <td className="break-all text-muted">{emailOf(user)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* The selected user's assigned tasks */}
      <Modal
        open={selected !== null}
        title={selected?.name ?? ""}
        onClose={() => setSelected(null)}
      >
        {selected ? (
          <div className="space-y-5">
            <div>
              <p className="break-all text-sm text-muted">
                {emailOf(selected)}
              </p>
              <p className="mt-1 text-sm">
                <span className="font-medium text-heading">
                  {openTasks.length} open
                </span>
                {overdueCount > 0 ? (
                  <span className="font-medium text-danger">
                    {" "}
                    · {overdueCount} overdue
                  </span>
                ) : null}
                <span className="text-muted"> · {doneTasks.length} done</span>
              </p>
            </div>

            {assigned.length === 0 ? (
              <p className="text-muted">No tasks assigned to this user.</p>
            ) : (
              [
                { title: "Open tasks", list: openTasks },
                { title: "Done", list: doneTasks },
              ].map((group) =>
                group.list.length > 0 ? (
                  <section key={group.title}>
                    <h3 className="text-sm font-medium text-heading">
                      {group.title} ({group.list.length})
                    </h3>
                    <ul className="mt-1 divide-y divide-border">
                      {group.list.map((task) => {
                        const overdue = isOverdue(task);
                        return (
                          <li
                            key={task.id}
                            className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2"
                          >
                            <StatusBadge status={task.status} />
                            <div className="min-w-0 flex-1">
                              <Link
                                href={`/tasks/${task.id}`}
                                className="row-link break-words"
                              >
                                {task.name}
                              </Link>
                              {task.project ? (
                                <p className="text-xs text-muted">
                                  {task.project.name}
                                </p>
                              ) : null}
                            </div>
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
                  </section>
                ) : null,
              )
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
