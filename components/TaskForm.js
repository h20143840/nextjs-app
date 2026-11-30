"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, toList, firstErrors } from "@/lib/api";
import { STATUS_OPTIONS } from "@/lib/taskStatus";

// Blank form values; spread this and override, e.g. { ...EMPTY_TASK, project_id }
export const EMPTY_TASK = {
  project_id: "",
  name: "",
  description: "",
  status: "todo",
  due_date: "",
  assigned_to: "",
};

// Turn a task from the API into the shape the form needs.
// The API gives nested objects (project, assigned_to) but the form
// <select>s need plain ids, and inputs need "" instead of null.
export function taskToFormValues(task) {
  return {
    project_id: task.project_id ?? task.project?.id ?? "",
    name: task.name ?? "",
    description: task.description ?? "",
    status: task.status ?? "todo",
    due_date: task.due_date ? task.due_date.slice(0, 10) : "", // YYYY-MM-DD
    assigned_to: task.assigned_to?.id ?? "",
  };
}

// After a successful PUT, build the updated task for the screen ourselves.
// The API saves in the background (202), so fetching straight away would
// return the OLD task. `chosen` holds the project/user objects picked in the
// form, so the page can show their names without asking the API.
export function applyTaskUpdate(task, values, chosen = {}) {
  return {
    ...task,
    name: values.name,
    description: values.description,
    status: values.status,
    due_date: values.due_date,
    project_id: values.project_id,
    project: chosen.project
      ? { ...task.project, id: chosen.project.id, name: chosen.project.name }
      : task.project,
    assigned_to: chosen.assignee
      ? {
          id: chosen.assignee.id,
          name: chosen.assignee.name,
          email: chosen.assignee.email,
        }
      : null,
  };
}

// Label + input + error message, so each field isn't repeated in full
function Field({ id, label, required, error, children }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
        {required ? <span className="text-danger"> *</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="error-text">
          {error}
        </p>
      ) : null}
    </div>
  );
}

// Used on its own page (new/edit routes) and inside <Modal>.
// Page:  pass cancelHref        -> Cancel is a link, form has its own card
// Modal: pass inModal + onCancel -> Cancel is a button, no extra card
export default function TaskForm({
  initialValues = EMPTY_TASK,
  onSubmit,
  submitLabel,
  cancelHref,
  onCancel,
  inModal = false,
}) {
  const [form, setForm] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Dropdown options from the API
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [optionsError, setOptionsError] = useState("");

  useEffect(() => {
    let ignore = false;

    async function loadOptions() {
      try {
        // Run both requests at the same time
        const [projectsJson, usersJson] = await Promise.all([
          api.get("/projects"),
          api.get("/users"),
        ]);
        if (!ignore) {
          setProjects(toList(projectsJson));
          setUsers(toList(usersJson));
        }
      } catch (err) {
        if (!ignore)
          setOptionsError(`Could not load projects and users: ${err.message}`);
      }
    }

    loadOptions();
    return () => {
      ignore = true;
    };
  }, []);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    setErrors({ ...errors, [name]: undefined });
  }

  // Accessibility attributes for a field, based on whether it has an error
  function a11y(field) {
    return {
      "aria-invalid": errors[field] ? "true" : "false",
      "aria-describedby": errors[field] ? `${field}-error` : undefined,
    };
  }

  function validate() {
    const newErrors = {};
    if (!form.project_id) newErrors.project_id = "Choose a project.";
    if (!form.name.trim()) {
      newErrors.name = "Task name is required.";
    } else if (form.name.trim().length > 255) {
      newErrors.name = "Task name must be 255 characters or fewer.";
    }
    if (!form.status) newErrors.status = "Choose a status.";
    return newErrors;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage("");

    const newErrors = validate();
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) {
      setMessage("Please fix the errors below.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          project_id: form.project_id,
          name: form.name.trim(),
          description: form.description.trim(),
          status: form.status,
          due_date: form.due_date || null, // empty -> null (no due date)
          assigned_to: form.assigned_to || null, // empty -> null (unassigned)
        },
        // Extra info for the page: the chosen project and user objects
        {
          project: projects.find((p) => p.id === form.project_id) ?? null,
          assignee: users.find((u) => u.id === form.assigned_to) ?? null,
        },
      );
    } catch (err) {
      if (err.status === 422) {
        setErrors(firstErrors(err.errors));
        setMessage("Please fix the errors below.");
      } else {
        setMessage(err.message);
      }
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={inModal ? "space-y-5" : "card space-y-5"}
    >
      {message ? (
        <p className="alert-error" role="alert">
          {message}
        </p>
      ) : null}
      {optionsError ? (
        <p className="alert-error" role="alert">
          {optionsError}
        </p>
      ) : null}

      <Field id="name" label="Task name" required error={errors.name}>
        <input
          id="name"
          name="name"
          type="text"
          className="input"
          value={form.name}
          onChange={handleChange}
          {...a11y("name")}
        />
      </Field>

      <Field id="description" label="Description" error={errors.description}>
        <textarea
          id="description"
          name="description"
          rows={4}
          className="input"
          value={form.description}
          onChange={handleChange}
          {...a11y("description")}
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          id="project_id"
          label="Project"
          required
          error={errors.project_id}
        >
          <select
            id="project_id"
            name="project_id"
            className="input"
            value={form.project_id}
            onChange={handleChange}
            {...a11y("project_id")}
          >
            <option value="">Select a project...</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </Field>

        <Field id="status" label="Status" required error={errors.status}>
          <select
            id="status"
            name="status"
            className="input"
            value={form.status}
            onChange={handleChange}
            {...a11y("status")}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>

        <Field id="assigned_to" label="Assigned to" error={errors.assigned_to}>
          <select
            id="assigned_to"
            name="assigned_to"
            className="input"
            value={form.assigned_to}
            onChange={handleChange}
            {...a11y("assigned_to")}
          >
            <option value="">Unassigned</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </select>
        </Field>

        <Field id="due_date" label="Due date" error={errors.due_date}>
          <input
            id="due_date"
            name="due_date"
            type="date"
            className="input"
            value={form.due_date}
            onChange={handleChange}
            {...a11y("due_date")}
          />
        </Field>
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? "Saving..." : submitLabel}
        </button>
        {inModal ? (
          <button type="button" className="btn-secondary" onClick={onCancel}>
            Cancel
          </button>
        ) : (
          <Link href={cancelHref} className="btn-secondary">
            Cancel
          </Link>
        )}
      </div>
    </form>
  );
}
