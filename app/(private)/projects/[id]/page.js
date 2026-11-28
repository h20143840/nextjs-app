"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { api, toItem } from "@/lib/api";
import { usePageTitle } from "@/lib/usePageTitle";

export default function ProjectDetailPage() {
  const { id } = useParams();
  const router = useRouter();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  usePageTitle(project?.name);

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

  async function handleDelete() {
    const confirmed = window.confirm(
      `Delete "${project.name}"? This cannot be undone.`,
    );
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

  return (
    <div className="space-y-6">
      <Link href="/projects" className="text-sm text-primary hover:underline">
        &larr; All projects
      </Link>

      {deleteError ? (
        <p className="alert-error" role="alert">
          {deleteError}
        </p>
      ) : null}

      <section className="card">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
          <h1 className="page-title mb-0">{project.name}</h1>
          <div className="flex gap-2">
            <Link href={`/projects/${id}/edit`} className="btn-secondary">
              Edit
            </Link>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="btn-danger"
            >
              {deleting ? "Deleting..." : "Delete"}
            </button>
          </div>
        </div>

        <p className="whitespace-pre-line text-body">
          {project.description || (
            <span className="text-muted">No description</span>
          )}
        </p>

        <dl className="mt-6 grid gap-4 border-t border-border pt-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Created</dt>
            <dd className="font-medium text-heading">
              {project.created?.human}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Workspace</dt>
            <dd className="font-medium text-heading">
              {project.workspace?.name ?? "Unknown"}
            </dd>
          </div>
        </dl>
      </section>

      {/* Step 6: TaskList, MilestoneSection and CommentSection go here */}
    </div>
  );
}
