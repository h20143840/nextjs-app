"use client";

import { useRouter } from "next/navigation";
import ProjectForm from "@/components/ProjectForm";
import { api } from "@/lib/api";
import { usePageTitle } from "@/lib/usePageTitle";

export default function NewProjectPage() {
  const router = useRouter();

  usePageTitle("New project");

  async function handleCreate(values) {
    // API returns 202 { message } only, not the new project, so go back to the list
    await api.post("/projects", values);
    router.push(`/projects?created=${encodeURIComponent(values.name)}`);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="page-title">New project</h1>
      <ProjectForm
        onSubmit={handleCreate}
        submitLabel="Create project"
        cancelHref="/projects"
      />
    </div>
  );
}
