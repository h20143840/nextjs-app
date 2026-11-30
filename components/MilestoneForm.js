"use client";

import { useState } from "react";
import { firstErrors } from "@/lib/api";

const EMPTY = { title: "", description: "", due_date: "" };

// Turn a milestone from the API into form values ("" instead of null,
// and only the YYYY-MM-DD part of the due date for the date input)
export function milestoneToFormValues(milestone) {
  return {
    title: milestone.title ?? "",
    description: milestone.description ?? "",
    due_date: milestone.due_date ? milestone.due_date.slice(0, 10) : "",
  };
}

// Add/edit form for a milestone, shown inside <Modal>.
// onSubmit(values) should throw on error (422 errors are shown under the fields).
export default function MilestoneForm({
  initialValues = EMPTY,
  onSubmit,
  onCancel,
  submitLabel,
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
    if (!form.title.trim()) {
      newErrors.title = "Milestone title is required.";
    } else if (form.title.trim().length > 255) {
      newErrors.title = "Title must be 255 characters or fewer.";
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
        title: form.title.trim(),
        description: form.description.trim(),
        due_date: form.due_date || null, // empty -> null (no due date)
      });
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

  // Accessibility attributes for a field, based on whether it has an error
  function a11y(field) {
    return {
      "aria-invalid": errors[field] ? "true" : "false",
      "aria-describedby": errors[field]
        ? `milestone-${field}-error`
        : undefined,
    };
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {message ? (
        <p className="alert-error" role="alert">
          {message}
        </p>
      ) : null}

      <div>
        <label htmlFor="milestone-title" className="label">
          Title <span className="text-danger">*</span>
        </label>
        <input
          id="milestone-title"
          name="title"
          type="text"
          className="input"
          value={form.title}
          onChange={handleChange}
          {...a11y("title")}
        />
        {errors.title ? (
          <p id="milestone-title-error" className="error-text">
            {errors.title}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="milestone-description" className="label">
          Description
        </label>
        <textarea
          id="milestone-description"
          name="description"
          rows={3}
          className="input"
          value={form.description}
          onChange={handleChange}
          {...a11y("description")}
        />
        {errors.description ? (
          <p id="milestone-description-error" className="error-text">
            {errors.description}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="milestone-due_date" className="label">
          Due date
        </label>
        <input
          id="milestone-due_date"
          name="due_date"
          type="date"
          className="input"
          value={form.due_date}
          onChange={handleChange}
          {...a11y("due_date")}
        />
        {errors.due_date ? (
          <p id="milestone-due_date-error" className="error-text">
            {errors.due_date}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? "Saving..." : submitLabel}
        </button>
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
