"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, toList, getEmail } from "@/lib/api";
import { formatDate, isOverdue, todayString } from "@/lib/format";
import { STATUS_OPTIONS } from "@/lib/taskStatus";
import { emailOf } from "@/lib/people";
import StatusBadge from "@/components/StatusBadge";

// How many rows each list shows
const LIST_LIMIT = 5;

// "2026-11-30" + 7 days -> "2026-12-07" (local time, same format as todayString)
function addDays(dateString, days) {
  const date = new Date(`${dateString}T00:00:00`);
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Sort by due date, earliest first; no due date goes last
const byDueDate = (a, b) =>
  (a.due_date ?? "9999") < (b.due_date ?? "9999") ? -1 : 1;

// IDs are ULIDs, which sort by creation time: newest first
const newestFirst = (a, b) => (a.id < b.id ? 1 : -1);

// A dashboard card with a heading and an optional "View all" link
function Panel({ id, title, href, linkLabel = "View all", children }) {
  return (
    <section className="card" aria-labelledby={id}>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 id={id} className="text-lg font-semibold text-heading">
          {title}
        </h2>
        {href ? (
          <Link href={href} className="link text-sm">
            {linkLabel}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

// One task row: status, name (link), due date
function TaskRow({ task, today }) {
  const overdue = isOverdue(task);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
      <StatusBadge status={task.status} />
      <Link
        href={`/tasks/${task.id}`}
        className="row-link min-w-0 flex-1 break-words"
      >
        {task.name}
      </Link>
      {task.due_date ? (
        <span
          className={`whitespace-nowrap text-sm ${overdue ? "font-medium text-danger" : "text-muted"}`}
        >
          {task.due_date.slice(0, 10) === today
            ? "Due today"
            : formatDate(task.due_date)}
          {overdue ? " (overdue)" : ""}
        </span>
      ) : null}
    </li>
  );
}

// Logged-in home page: totals, my tasks, what needs attention, progress,
// milestones and recent comments. All data loads at once with Promise.all.
export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        const [projects, tasks, milestones, comments, users] =
          await Promise.all([
            api.get("/projects"),
            api.get("/tasks"),
            api.get("/milestones"),
            api.get("/comments"),
            api.get("/users"),
          ]);
        if (ignore) return;
        setData({
          projects: toList(projects),
          tasks: toList(tasks),
          milestones: toList(milestones),
          comments: toList(comments),
          users: toList(users),
          myEmail: getEmail()?.toLowerCase() ?? "",
        });
      } catch (err) {
        if (!ignore) setError(err.message || "Could not load the dashboard.");
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, []);

  if (error) {
    return (
      <p className="alert-error" role="alert">
        {error}
      </p>
    );
  }

  if (!data) {
    return (
      <p className="loading-text" role="status">
        Loading dashboard...
      </p>
    );
  }

  // ---------- Work out the numbers ----------
  const { projects, tasks, milestones, comments, users, myEmail } = data;
  const today = todayString();
  const weekEnd = addDays(today, 7);

  // No "current user" endpoint: find me by matching my login email
  const me = users.find((u) => myEmail && emailOf(u) === myEmail) ?? null;

  const openTasks = tasks.filter((t) => t.status !== "done");
  const overdueTasks = openTasks.filter((t) => isOverdue(t)).sort(byDueDate);
  const dueThisWeek = openTasks
    .filter((t) => {
      const due = t.due_date?.slice(0, 10);
      return due && due >= today && due <= weekEnd;
    })
    .sort(byDueDate);
  const myTasks = me
    ? openTasks.filter((t) => t.assigned_to?.id === me.id).sort(byDueDate)
    : [];

  // Tasks by status, in the app's usual order (To do, In progress, Done)
  const statusCounts = STATUS_OPTIONS.map((option) => ({
    ...option,
    count: tasks.filter((t) => t.status === option.value).length,
  }));
  const maxStatusCount = Math.max(1, ...statusCounts.map((s) => s.count));

  // Progress per project (projects with the most open tasks first)
  const projectProgress = projects
    .map((p) => {
      const projectTasks = tasks.filter((t) => t.project?.id === p.id);
      const done = projectTasks.filter((t) => t.status === "done").length;
      return { project: p, total: projectTasks.length, done };
    })
    .sort((a, b) => b.total - b.done - (a.total - a.done));

  // Upcoming milestones (not completed), with their project's name
  const projectNames = new Map(projects.map((p) => [p.id, p.name]));
  const upcomingMilestones = milestones
    .filter((m) => !m.completed_at)
    .sort(byDueDate);

  // Recent comments, with a link to what they're on
  const taskNames = new Map(tasks.map((t) => [t.id, t.name]));
  const recentComments = [...comments].sort(newestFirst).slice(0, LIST_LIMIT);

  const stats = [
    { label: "Projects", value: projects.length, href: "/projects" },
    { label: "Open tasks", value: openTasks.length, href: "/tasks" },
    {
      label: "Overdue",
      value: overdueTasks.length,
      href: "/tasks",
      danger: overdueTasks.length > 0,
    },
    { label: "Due this week", value: dueThisWeek.length, href: "/tasks" },
  ];

  // ---------- Render ----------
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title mb-1">Dashboard</h1>
        <p className="text-muted">
          {me ? `Welcome back, ${me.name}.` : "Your workspace at a glance."}
        </p>
      </div>

      {/* Headline numbers */}
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="card p-4">
            <dt className="text-sm text-muted">{stat.label}</dt>
            <dd
              className={`mt-1 text-3xl font-bold ${stat.danger ? "text-danger" : "text-heading"}`}
            >
              <Link href={stat.href} className="hover:underline">
                {stat.value}
                <span className="sr-only"> (view {stat.label})</span>
              </Link>
            </dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* ---------- Left column ---------- */}
        <div className="space-y-6">
          <Panel id="my-tasks-heading" title="My tasks" href="/tasks">
            {!me ? (
              <p className="text-sm text-muted">
                Couldn&apos;t match your login email to a user, so your tasks
                can&apos;t be shown.
              </p>
            ) : myTasks.length === 0 ? (
              <p className="text-sm text-muted">
                No open tasks assigned to you.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {myTasks.slice(0, LIST_LIMIT).map((task) => (
                  <TaskRow key={task.id} task={task} today={today} />
                ))}
              </ul>
            )}
            {myTasks.length > LIST_LIMIT ? (
              <p className="mt-2 text-sm text-muted">
                and {myTasks.length - LIST_LIMIT} more
              </p>
            ) : null}
          </Panel>

          <Panel id="attention-heading" title="Needs attention">
            {overdueTasks.length === 0 && dueThisWeek.length === 0 ? (
              <p className="text-sm text-muted">
                Nothing overdue or due in the next 7 days.
              </p>
            ) : (
              <div className="space-y-4">
                {overdueTasks.length > 0 ? (
                  <div>
                    <h3 className="text-sm font-medium text-danger">
                      Overdue ({overdueTasks.length})
                    </h3>
                    <ul className="divide-y divide-border">
                      {overdueTasks.slice(0, LIST_LIMIT).map((task) => (
                        <TaskRow key={task.id} task={task} today={today} />
                      ))}
                    </ul>
                  </div>
                ) : null}
                {dueThisWeek.length > 0 ? (
                  <div>
                    <h3 className="text-sm font-medium text-heading">
                      Due in the next 7 days ({dueThisWeek.length})
                    </h3>
                    <ul className="divide-y divide-border">
                      {dueThisWeek.slice(0, LIST_LIMIT).map((task) => (
                        <TaskRow key={task.id} task={task} today={today} />
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            )}
          </Panel>

          <Panel
            id="progress-heading"
            title="Project progress"
            href="/projects"
          >
            {projectProgress.length === 0 ? (
              <p className="text-sm text-muted">No projects yet.</p>
            ) : (
              <ul className="space-y-4">
                {projectProgress
                  .slice(0, LIST_LIMIT)
                  .map(({ project, total, done }) => {
                    const percent = total
                      ? Math.round((done / total) * 100)
                      : 0;
                    return (
                      <li key={project.id}>
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                          <Link
                            href={`/projects/${project.id}`}
                            className="row-link"
                          >
                            {project.name}
                          </Link>
                          <span className="text-sm text-muted">
                            {total === 0
                              ? "No tasks"
                              : `${done} of ${total} done (${percent}%)`}
                          </span>
                        </div>
                        <div
                          className="mt-1 h-2 w-full bg-border"
                          aria-hidden="true"
                        >
                          <div
                            className="h-2 bg-primary"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
              </ul>
            )}
          </Panel>
        </div>

        {/* ---------- Right column ---------- */}
        <div className="space-y-6">
          <Panel id="status-heading" title="Tasks by status">
            {tasks.length === 0 ? (
              <p className="text-sm text-muted">No tasks yet.</p>
            ) : (
              // Each bar is labelled with its status and count, so the
              // numbers never rely on colour alone
              <ul className="space-y-3">
                {statusCounts.map((s) => (
                  <li key={s.value}>
                    <div className="flex justify-between text-sm">
                      <span className="text-body">{s.label}</span>
                      <span className="font-medium text-heading">
                        {s.count}
                      </span>
                    </div>
                    <div
                      className="mt-1 h-2 w-full bg-border"
                      aria-hidden="true"
                      title={`${s.label}: ${s.count}`}
                    >
                      <div
                        className="h-2 bg-primary"
                        style={{
                          width: `${(s.count / maxStatusCount) * 100}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel id="milestones-heading" title="Upcoming milestones">
            {upcomingMilestones.length === 0 ? (
              <p className="text-sm text-muted">No upcoming milestones.</p>
            ) : (
              <ul className="divide-y divide-border">
                {upcomingMilestones.slice(0, LIST_LIMIT).map((m) => {
                  const due = m.due_date?.slice(0, 10);
                  const overdue = due && due < today;
                  return (
                    <li key={m.id} className="py-2">
                      <Link
                        href={`/projects/${m.project_id}/milestones`}
                        className="row-link break-words"
                      >
                        {m.title}
                      </Link>
                      <p className="flex flex-wrap justify-between gap-x-3 text-sm text-muted">
                        <span>{projectNames.get(m.project_id) ?? ""}</span>
                        <span
                          className={
                            overdue ? "font-medium text-danger" : undefined
                          }
                        >
                          {due ? formatDate(m.due_date) : "No due date"}
                          {overdue ? " (overdue)" : ""}
                        </span>
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel id="comments-heading" title="Recent comments">
            {recentComments.length === 0 ? (
              <p className="text-sm text-muted">No comments yet.</p>
            ) : (
              <ul className="divide-y divide-border">
                {recentComments.map((c) => {
                  const isTask = c.commentable?.type?.toLowerCase() === "task";
                  const targetId = c.commentable?.id;
                  const href = isTask
                    ? `/tasks/${targetId}`
                    : `/projects/${targetId}`;
                  const targetName = isTask
                    ? taskNames.get(targetId)
                    : projectNames.get(targetId);
                  return (
                    <li key={c.id} className="py-2 text-sm">
                      <p className="text-muted">
                        <span className="font-medium text-heading">
                          {c.user?.name ?? "Someone"}
                        </span>{" "}
                        on{" "}
                        <Link href={href} className="link">
                          {targetName ?? (isTask ? "a task" : "a project")}
                        </Link>
                        {c.created?.human ? ` · ${c.created.human}` : ""}
                      </p>
                      <p className="mt-0.5 line-clamp-2 break-words text-body">
                        {c.content}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
