"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, toList } from "@/lib/api";
import Modal from "@/components/Modal";
import ProjectForm from "@/components/ProjectForm";
import { useRowLink } from "@/lib/useRowLink";

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  // Edit popup: null = closed, otherwise the project being edited
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const [reloadKey, setReloadKey] = useState(0); // bump to refetch the list
  const handleRowClick = useRowLink();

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
  }, [reloadKey]);

  async function handleDelete(project) {
    const confirmed = window.confirm(
      `Delete "${project.name}"? This cannot be undone.`,
    );
    if (!confirmed) return;

    setDeletingId(project.id);
    setDeleteError("");
    setNotice("");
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

  function openEdit(project) {
    setNotice("");
    setEditing(project);
  }

  // If this throws (e.g. 422), ProjectForm catches it and shows the errors,
  // and the popup stays open
  async function handleUpdate(values) {
    await api.put(`/projects/${editing.id}`, values);
    setEditing(null);
    setNotice(`"${values.name}" was updated.`);
    // API only returns { message }, so fetch the list again
    setReloadKey((key) => key + 1);
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title mb-0">Projects</h1>
        <Link href="/projects/new" className="btn-primary">
          + New project
        </Link>
      </div>

      {notice ? (
        <p className="alert-success" role="status">
          {notice}
        </p>
      ) : null}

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
        <div className="empty-state">
          <p className="mb-4 text-muted">No projects yet.</p>
          <Link href="/projects/new" className="btn-primary">
            Create your first project
          </Link>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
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
                <tr
                  key={project.id}
                  onClick={(e) => handleRowClick(e, `/projects/${project.id}`)}
                  className="cursor-pointer hover:bg-page focus-within:bg-page"
                >
                  <td className="px-4 py-3">
                    <Link href={`/projects/${project.id}`} className="row-link">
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
                      <button
                        type="button"
                        onClick={() => openEdit(project)}
                        className="action-link"
                        aria-haspopup="dialog"
                        aria-label={`Edit ${project.name}`}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(project)}
                        disabled={deletingId === project.id}
                        className="action-danger"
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

      <Modal
        open={editing !== null}
        title="Edit project"
        onClose={() => setEditing(null)}
      >
        {editing ? (
          <ProjectForm
            inModal
            initialValues={{
              name: editing.name ?? "",
              description: editing.description ?? "",
            }}
            onSubmit={handleUpdate}
            onCancel={() => setEditing(null)}
            submitLabel="Save changes"
          />
        ) : null}
      </Modal>
    </div>
  );
}
