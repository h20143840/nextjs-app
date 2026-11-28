"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import ProjectForm from "@/components/ProjectForm";
import { api, toItem } from "@/lib/api";
import { usePageTitle } from "@/lib/usePageTitle";

export default function EditProjectPage() {
  const { id } = useParams();
  const router = useRouter();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  usePageTitle(project ? `Edit ${project.name}` : null);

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

  async function handleUpdate(values) {
    await api.put(`/projects/${id}`, values);
    router.push(`/projects/${id}`);
  }

  if (loading) {
    return (
      <p className="text-muted" role="status">
        Loading project...
      </p>
    );
  }

  if (error) {
    return (
      <div className="card mx-auto max-w-md text-center">
        <p className="alert-error" role="alert">
          {error.status === 404 ? "Project not found." : error.message}
        </p>
        <Link href="/projects" className="btn-primary">
          Back to projects
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="page-title">Edit project</h1>
      <ProjectForm
        initialValues={{
          name: project.name ?? "",
          description: project.description ?? "",
        }}
        onSubmit={handleUpdate}
        submitLabel="Save changes"
        cancelHref={`/projects/${id}`}
      />
    </div>
  );
}
