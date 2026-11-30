"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, toList } from "@/lib/api";
import { formatDate, isOverdue, todayString } from "@/lib/format";
import { useProject } from "@/components/ProjectShell";
import CommentSection from "@/components/CommentSection";

// How many overdue tasks to list on the overview
const OVERDUE_SHOWN = 3;

// Overview tab: description and a summary on the left, comments on the right.
// Used by /projects/[id] and /projects/[id]/edit.
export default function ProjectOverview() {
  const { project } = useProject();

  const [tasks, setTasks] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        // Both at the same time
        const [tasksJson, milestonesJson] = await Promise.all([
          api.get(`/tasks/projects/${project.id}`),
          api.get(`/milestones/projects/${project.id}`),
        ]);
        if (ignore) return;
        setTasks(toList(tasksJson));
        setMilestones(toList(milestonesJson));
      } catch (err) {
        if (!ignore) setError(err.message || "Could not load the summary.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, [project.id]);

  // ---------- Summary numbers ----------
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const percent = tasks.length
    ? Math.round((doneCount / tasks.length) * 100)
    : 0;

  const overdueTasks = tasks
    .filter((t) => isOverdue(t))
    .sort((a, b) => (a.due_date < b.due_date ? -1 : 1)); // most overdue first

  // Next milestone: not completed, earliest due date first (no due date = last)
  const today = todayString();
  const nextMilestone = milestones
    .filter((m) => !m.completed_at)
    .sort((a, b) =>
      (a.due_date ?? "9999") < (b.due_date ?? "9999") ? -1 : 1,
    )[0];
  const milestoneOverdue =
    nextMilestone?.due_date && nextMilestone.due_date.slice(0, 10) < today;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="space-y-6">
        {/* About */}
        <section className="card" aria-labelledby="about-heading">
          <h2 id="about-heading" className="text-lg font-semibold text-heading">
            About
          </h2>
          <p className="description mt-2">
            {project.description || (
              <span className="text-muted">No description</span>
            )}
          </p>
          <dl className="details">
            <div>
              <dt>Created</dt>
              <dd>{project.created?.human}</dd>
            </div>
          </dl>
        </section>

        {/* Summary */}
        <section className="card" aria-labelledby="summary-heading">
          <h2
            id="summary-heading"
            className="text-lg font-semibold text-heading"
          >
            Summary
          </h2>

          {loading ? (
            <p className="loading-text mt-2" role="status">
              Loading summary...
            </p>
          ) : error ? (
            <p className="alert-error mt-2" role="alert">
              {error}
            </p>
          ) : (
            <div className="mt-4 space-y-6">
              {/* Progress */}
              <div>
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="text-sm font-medium text-heading">Progress</h3>
                  <p className="text-sm text-muted">
                    {doneCount} of {tasks.length} tasks done
                  </p>
                </div>
                <div className="mt-2 h-2 w-full bg-border" aria-hidden="true">
                  <div
                    className="h-2 bg-primary motion-safe:transition-all"
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>

              {/* Overdue */}
              <div>
                <h3 className="text-sm font-medium text-heading">
                  Overdue tasks
                  {overdueTasks.length > 0 ? (
                    <span className="ml-2 font-semibold text-danger">
                      {overdueTasks.length}
                    </span>
                  ) : null}
                </h3>
                {overdueTasks.length === 0 ? (
                  <p className="mt-1 text-sm text-muted">No overdue tasks.</p>
                ) : (
                  <ul className="mt-2 space-y-1 text-sm">
                    {overdueTasks.slice(0, OVERDUE_SHOWN).map((task) => (
                      <li
                        key={task.id}
                        className="flex flex-wrap justify-between gap-x-4"
                      >
                        <Link href={`/tasks/${task.id}`} className="link">
                          {task.name}
                        </Link>
                        <span className="font-medium text-danger">
                          {formatDate(task.due_date)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {overdueTasks.length > OVERDUE_SHOWN ? (
                  <p className="mt-1 text-sm text-muted">
                    and {overdueTasks.length - OVERDUE_SHOWN} more
                  </p>
                ) : null}
              </div>

              {/* Next milestone */}
              <div>
                <h3 className="text-sm font-medium text-heading">
                  Next milestone
                </h3>
                {nextMilestone ? (
                  <p className="mt-1 flex flex-wrap justify-between gap-x-4 text-sm">
                    <span className="text-body">{nextMilestone.title}</span>
                    <span
                      className={
                        milestoneOverdue
                          ? "font-medium text-danger"
                          : "text-muted"
                      }
                    >
                      {nextMilestone.due_date
                        ? formatDate(nextMilestone.due_date)
                        : "No due date"}
                      {milestoneOverdue ? " (overdue)" : ""}
                    </span>
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-muted">
                    No upcoming milestones.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-4 text-sm">
                <Link href={`/projects/${project.id}/tasks`} className="link">
                  View all tasks
                </Link>
                <Link
                  href={`/projects/${project.id}/milestones`}
                  className="link"
                >
                  View milestones
                </Link>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Comments: same height as the left column on lg (see TaskDetail) */}
      <div className="lg:relative lg:min-h-96">
        <CommentSection
          commentableType="project"
          commentableId={project.id}
          className="lg:absolute lg:inset-0"
        />
      </div>
    </div>
  );
}
