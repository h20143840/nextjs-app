"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, toList } from "@/lib/api";
import Modal from "@/components/Modal";
import ProjectForm from "@/components/ProjectForm";
import { useRowLink } from "@/lib/useRowLink";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { useConfirm } from "@/lib/useConfirm";

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  // Edit popup: null = closed, otherwise the project being edited
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const handleRowClick = useRowLink();
  const [confirm, confirmDialog] = useConfirm();

  useEffect(() => {
    let ignore = false;
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    async function load() {
      // Name of a just-created project, passed from /projects/new as ?created=...
      const createdName = new URLSearchParams(window.location.search).get(
        "created",
      );
      const hasCreated = (list) => list.some((p) => p.name === createdName);

      try {
        let list = toList(await api.get("/projects"));

        // The API saves in the background (202 Accepted), so the new project
        // may not be in the list yet. Check again, once a second, up to 5 times.
        let tries = 0;
        while (createdName && !hasCreated(list) && tries < 5 && !ignore) {
          setProjects(list);
          setLoading(false);
          setNotice(
            `Creating "${createdName}"... it may take a moment to appear.`,
          );
          await wait(1000);
          tries += 1;
          list = toList(await api.get("/projects"));
        }

        if (ignore) return;
        setProjects(list);

        if (createdName) {
          setNotice(
            hasCreated(list)
              ? `"${createdName}" was created.`
              : `"${createdName}" is still being processed. Refresh the page in a moment.`,
          );
          // Remove ?created=... so a refresh doesn't show the message again
          window.history.replaceState(null, "", "/projects");
        }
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
    const confirmed = await confirm({
      title: "Delete project?",
      message: `"${project.name}" will be permanently deleted. This cannot be undone.`,
    });
    if (!confirmed) return;

    setDeletingId(project.id);
    setDeleteError("");
    setNotice("");
    try {
      await api.delete(`/projects/${project.id}`);
      // Remove it from the table without reloading the whole list
      // Functional update: start from the current list, not the one from before the popup
      setProjects((prev) => prev.filter((p) => p.id !== project.id));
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
    // The API saves in the background (202), so a refetch now would bring back
    // the OLD values. We know the new values, so update the row ourselves.
    setProjects((prev) =>
      prev.map((p) => (p.id === editing.id ? { ...p, ...values } : p)),
    );
    setEditing(null);
    setNotice(`"${values.name}" was updated.`);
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
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col" className="hidden sm:table-cell">
                  Description
                </th>
                <th scope="col" className="hidden md:table-cell">
                  Created
                </th>
                <th scope="col" className="text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {projects.map((project) => (
                <tr
                  key={project.id}
                  onClick={(e) => handleRowClick(e, `/projects/${project.id}`)}
                  className="cursor-pointer"
                >
                  <td>
                    <Link href={`/projects/${project.id}`} className="row-link">
                      {project.name}
                    </Link>
                    {/* On phones the Created column is hidden, so show it under the name */}
                    <p className="mt-1 text-xs text-muted md:hidden">
                      Created {project.created?.human}
                    </p>
                  </td>
                  <td className="hidden max-w-xs text-muted sm:table-cell">
                    <p className="truncate">
                      {project.description || "No description"}
                    </p>
                  </td>
                  <td className="hidden whitespace-nowrap text-muted md:table-cell">
                    {project.created?.human}
                  </td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(project)}
                        className="icon-btn"
                        aria-haspopup="dialog"
                        aria-label={`Edit ${project.name}`}
                        title="Edit"
                      >
                        <Pencil size={18} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(project)}
                        disabled={deletingId === project.id}
                        className="icon-btn-danger"
                        aria-label={`Delete ${project.name}`}
                        title="Delete"
                      >
                        {deletingId === project.id ? (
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

      {confirmDialog}
    </div>
  );
}
