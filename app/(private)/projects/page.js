"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, toList } from "@/lib/api";

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        const json = await api.get("/projects");
        if (!ignore) setProjects(toList(json));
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

  async function handleDelete(project) {
    const confirmed = window.confirm(
      `Delete "${project.name}"? This cannot be undone.`,
    );
    if (!confirmed) return;

    setDeletingId(project.id);
    setDeleteError("");
    try {
      await api.delete(`/projects/${project.id}`);
      // Remove it from the table without reloading the whole list
      setProjects(projects.filter((p) => p.id !== project.id));
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="page-title mb-0">Projects</h1>
        <Link href="/projects/new" className="btn-primary">
          + New project
        </Link>
      </div>

      {deleteError ? (
        <p className="alert-error" role="alert">
          {deleteError}
        </p>
      ) : null}

      {loading ? (
        <p className="text-muted" role="status">
          Loading projects...
        </p>
      ) : error ? (
        <p className="alert-error" role="alert">
          {error}
        </p>
      ) : projects.length === 0 ? (
        <div className="card text-center">
          <p className="mb-4 text-muted">No projects yet.</p>
          <Link href="/projects/new" className="btn-primary">
            Create your first project
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">List of projects</caption>
            <thead className="border-b border-border bg-page text-xs uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Name
                </th>
                <th scope="col" className="hidden px-4 py-3 sm:table-cell">
                  Description
                </th>
                <th scope="col" className="hidden px-4 py-3 md:table-cell">
                  Created
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {projects.map((project) => (
                <tr key={project.id} className="hover:bg-page">
                  <td className="px-4 py-3">
                    <Link
                      href={`/projects/${project.id}`}
                      className="font-medium text-heading hover:text-primary hover:underline"
                    >
                      {project.name}
                    </Link>
                    {/* On phones the Created column is hidden, so show it under the name */}
                    <p className="mt-1 text-xs text-muted md:hidden">
                      Created {project.created?.human}
                    </p>
                  </td>
                  <td className="hidden max-w-xs px-4 py-3 text-muted sm:table-cell">
                    <p className="truncate">
                      {project.description || "No description"}
                    </p>
                  </td>
                  <td className="hidden whitespace-nowrap px-4 py-3 text-muted md:table-cell">
                    {project.created?.human}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Link
                        href={`/projects/${project.id}/edit`}
                        className="rounded-lg px-3 py-1.5 font-medium text-primary hover:bg-sky-50"
                        aria-label={`Edit ${project.name}`}
                      >
                        Edit
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(project)}
                        disabled={deletingId === project.id}
                        className="rounded-lg px-3 py-1.5 font-medium text-danger hover:bg-red-50 disabled:opacity-50"
                        aria-label={`Delete ${project.name}`}
                      >
                        {deletingId === project.id ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
