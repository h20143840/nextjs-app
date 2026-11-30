"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { api, toItem } from "@/lib/api";
import { usePageTitle } from "@/lib/usePageTitle";
import { useConfirm } from "@/lib/useConfirm";
import Breadcrumbs from "@/components/Breadcrumbs";
import Modal from "@/components/Modal";
import ProjectForm from "@/components/ProjectForm";

// Shares the loaded project with the tab pages, so they don't fetch it again
const ProjectContext = createContext(null);

export function useProject() {
  return useContext(ProjectContext);
}

// The part of every project page that stays the same: breadcrumb, name,
// edit/delete and the tab bar. Used by app/(private)/projects/[id]/layout.js,
// so it stays on screen while only the tab content ({children}) changes.
// The edit popup is open whenever the URL ends in /edit.
export default function ProjectShell({ children }) {
  const { id } = useParams();
  const router = useRouter();
  const pathname = usePathname();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [notice, setNotice] = useState("");

  // The URL is the "state" for the popup
  const editOpen = pathname.endsWith("/edit");
  // true if we added /edit ourselves (Edit button), false if the page loaded at /edit
  const openedHere = useRef(false);

  // Styled confirm popup (hooks must be above the early returns below)
  const [confirm, confirmDialog] = useConfirm();

  usePageTitle(
    project ? (editOpen ? `Edit ${project.name}` : project.name) : null,
  );

  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        const json = await api.get(`/projects/${id}`);
        if (!ignore) setProject(toItem(json));
      } catch (err) {
        if (!ignore) setError(err);
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, [id]);

  function openEdit() {
    setNotice("");
    openedHere.current = true;
    // Change the URL without leaving the page (Next.js keeps usePathname in sync)
    window.history.pushState(null, "", `/projects/${id}/edit`);
  }

  function closeEdit() {
    if (!editOpen) return; // already closed (e.g. browser Back was pressed)
    if (openedHere.current) {
      // Undo our pushState, so Back/Forward history stays tidy
      openedHere.current = false;
      window.history.back();
    } else {
      // Page was loaded at /edit: swap the URL, don't leave the site
      window.history.replaceState(null, "", `/projects/${id}`);
    }
  }

  async function handleDelete() {
    const confirmed = await confirm({
      title: "Delete project?",
      message: `"${project.name}" will be permanently deleted. This cannot be undone.`,
    });
    if (!confirmed) return;

    setDeleting(true);
    setDeleteError("");
    try {
      await api.delete(`/projects/${id}`);
      router.push("/projects");
    } catch (err) {
      setDeleteError(err.message);
      setDeleting(false);
    }
  }

  // If this throws (e.g. 422), ProjectForm shows the errors and the popup stays open
  async function handleUpdate(values) {
    await api.put(`/projects/${id}`, values);
    // The API saves in the background (202), so a refetch now would bring back
    // the OLD values. We know the new values, so show them ourselves.
    setProject((prev) => ({ ...prev, ...values }));
    closeEdit();
    setNotice("Project updated.");
  }

  if (loading) {
    return (
      <p className="text-muted" role="status">
        Loading project...
      </p>
    );
  }

  if (error) {
    return error.status === 404 ? (
      <div className="card mx-auto max-w-md text-center">
        <h1 className="page-title">Project not found</h1>
        <p className="mb-6 text-muted">
          It may have been deleted, or the link is wrong.
        </p>
        <Link href="/projects" className="btn-primary">
          Back to projects
        </Link>
      </div>
    ) : (
      <p className="alert-error" role="alert">
        {error.message}
      </p>
    );
  }

  // Tabs: each one is its own route under /projects/[id]
  const base = `/projects/${id}`;
  const tabs = [
    { label: "Overview", href: base },
    { label: "Tasks", href: `${base}/tasks` },
    { label: "Milestones", href: `${base}/milestones` },
  ];
  // /projects/[id]/edit shows the Overview, so treat it as the Overview tab
  const currentPath = pathname.replace(/\/edit$/, "");

  return (
    <ProjectContext.Provider value={{ project }}>
      <div className="space-y-6">
        <Breadcrumbs
          items={[
            { label: "Projects", href: "/projects" },
            { label: project.name },
          ]}
        />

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

        <header>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <h1 className="page-title mb-0 min-w-0 break-words">
              {project.name}
            </h1>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={openEdit}
                className="icon-btn"
                aria-haspopup="dialog"
                aria-label={`Edit ${project.name}`}
                title="Edit"
              >
                <Pencil size={20} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="icon-btn-danger"
                aria-label={`Delete ${project.name}`}
                title="Delete"
              >
                {deleting ? (
                  <Loader2
                    size={20}
                    aria-hidden="true"
                    className="motion-safe:animate-spin"
                  />
                ) : (
                  <Trash2 size={20} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Tab bar: real links, so each tab has its own URL */}
          <nav aria-label="Project sections" className="mt-4">
            <ul className="flex overflow-x-auto border-b border-border">
              {tabs.map((tab) => (
                <li key={tab.href}>
                  <Link
                    href={tab.href}
                    className="tab-link"
                    aria-current={currentPath === tab.href ? "page" : undefined}
                  >
                    {tab.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </header>

        {/* The current tab's page */}
        {children}

        <Modal open={editOpen} title="Edit project" onClose={closeEdit}>
          <ProjectForm
            inModal
            initialValues={{
              name: project.name ?? "",
              description: project.description ?? "",
            }}
            onSubmit={handleUpdate}
            onCancel={closeEdit}
            submitLabel="Save changes"
          />
        </Modal>

        {confirmDialog}
      </div>
    </ProjectContext.Provider>
  );
}
