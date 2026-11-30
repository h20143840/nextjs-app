"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, toList } from "@/lib/api";
import Modal from "@/components/Modal";
import ProjectForm from "@/components/ProjectForm";
import { useRowLink } from "@/lib/useRowLink";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useConfirm } from "@/lib/useConfirm";
import { waitForNewItem } from "@/lib/waitForNewItem";

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  // Popup: null = closed, "new" = creating, otherwise the project being edited
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const handleRowClick = useRowLink();
  const [confirm, confirmDialog] = useConfirm();

  // Stops "waiting for the new project" after leaving the page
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
        const list = toList(await api.get("/projects"));
        if (!ignore) setProjects(list);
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

  // ---------- Create (in a popup) ----------
  // If this throws (e.g. 422), ProjectForm shows the errors and the popup stays open
  async function handleCreate(values) {
    const knownIds = new Set(projects.map((p) => p.id));
    await api.post("/projects", values);
    setEditing(null);
    setNotice(`Creating "${values.name}"... it may take a moment to appear.`);

    // The API saves in the background (202) and doesn't return the new project
    const found = await waitForNewItem({
      fetchList: async () => toList(await api.get("/projects")),
      knownIds,
      isMatch: (p) => p.name === values.name,
      isAlive: () => aliveRef.current,
    });
    if (!aliveRef.current) return;

    if (found) {
      setProjects((prev) => [...prev, found]);
      setNotice(`"${values.name}" was created.`);
    } else {
      setNotice(
        `"${values.name}" was saved. Refresh the page in a moment to see it.`,
      );
    }
  }

  function openCreate() {
    setNotice("");
    setEditing("new");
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
        <button
          type="button"
          className="btn-primary"
          onClick={openCreate}
          aria-haspopup="dialog"
        >
          <Plus size={16} aria-hidden="true" />
          New project
        </button>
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
          <button
            type="button"
            className="btn-primary"
            onClick={openCreate}
            aria-haspopup="dialog"
          >
            Create your first project
          </button>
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

      {/* Create / edit popup */}
      <Modal
        open={editing !== null}
        title={editing === "new" ? "New project" : "Edit project"}
        onClose={() => setEditing(null)}
      >
        {editing === "new" ? (
          <ProjectForm
            inModal
            onSubmit={handleCreate}
            onCancel={() => setEditing(null)}
            submitLabel="Create project"
          />
        ) : editing ? (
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
