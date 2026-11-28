"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, toList } from "@/lib/api";

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="page-title mb-0">Projects</h1>
        <Link href="/projects/new" className="btn-primary">
          + New project
        </Link>
      </div>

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
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <li key={project.id}>
              <Link
                href={`/projects/${project.id}`}
                className="card block h-full motion-safe:transition hover:border-accent hover:shadow-md"
              >
                <h2 className="mb-2 text-lg font-semibold text-heading">
                  {project.name}
                </h2>
                <p className="line-clamp-3 text-sm text-muted">
                  {project.description || "No description"}
                </p>
                <p className="mt-4 text-xs text-muted">
                  Created {project.created?.human}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
