"use client";

import { useState } from "react";
import Link from "next/link";

export default function ProjectForm({
  initialValues = { name: "", description: "" },
  onSubmit,
  submitLabel,
  cancelHref,
}) {
  const [form, setForm] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    setErrors({ ...errors, [name]: undefined });
  }

  function validate() {
    const newErrors = {};
    if (!form.name.trim()) {
      newErrors.name = "Project name is required.";
    } else if (form.name.trim().length > 255) {
      newErrors.name = "Project name must be 255 characters or fewer.";
    }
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
      await onSubmit({
        name: form.name.trim(),
        description: form.description.trim(),
      });
    } catch (err) {
      if (err.status === 422) {
        setErrors({
          name: err.errors.name?.[0],
          description: err.errors.description?.[0],
        });
        setMessage("Please fix the errors below.");
      } else {
        setMessage(err.message);
      }
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="card space-y-5">
      {message ? (
        <p className="alert-error" role="alert">
          {message}
        </p>
      ) : null}

      <div>
        <label htmlFor="name" className="label">
          Project name <span className="text-danger">*</span>
        </label>
        <input
          id="name"
          name="name"
          type="text"
          className="input"
          value={form.name}
          onChange={handleChange}
          aria-invalid={errors.name ? "true" : "false"}
          aria-describedby={errors.name ? "name-error" : undefined}
        />
        {errors.name ? (
          <p id="name-error" className="error-text">
            {errors.name}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="description" className="label">
          Description
        </label>
        <textarea
          id="description"
          name="description"
          rows={5}
          className="input"
          value={form.description}
          onChange={handleChange}
          aria-invalid={errors.description ? "true" : "false"}
          aria-describedby={
            errors.description ? "description-error" : undefined
          }
        />
        {errors.description ? (
          <p id="description-error" className="error-text">
            {errors.description}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? "Saving..." : submitLabel}
        </button>
        <Link href={cancelHref} className="btn-secondary">
          Cancel
        </Link>
      </div>
    </form>
  );
}
