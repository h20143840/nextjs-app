"use client";

import { ChevronDown } from "lucide-react";
import { api } from "@/lib/api";
import { STATUS_OPTIONS } from "@/lib/taskStatus";
import { taskToFormValues } from "@/components/TaskForm";

// Save a new status for a task.
// PUT /tasks/:id expects the whole task, so we send its current values
// with only the status changed ("" -> null for the optional fields).
export async function saveTaskStatus(task, status) {
  const values = taskToFormValues(task);
  await api.put(`/tasks/${task.id}`, {
    ...values,
    status,
    due_date: values.due_date || null,
    assigned_to: values.assigned_to || null,
  });
}

// A status badge you can click to change the status.
// It's a real <select> (works with keyboard and screen readers),
// styled with the same .badge colours as <StatusBadge>.
//   <StatusSelect task={task} onChange={(status) => ...} disabled={saving} />
export default function StatusSelect({ task, onChange, disabled = false }) {
  return (
    <span className="relative inline-flex">
      <select
        value={task.status}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-label={`Status of ${task.name}`}
        title="Change status"
        className={`badge badge-${task.status} cursor-pointer appearance-none py-1 pr-6 disabled:cursor-wait disabled:opacity-60`}
      >
        {STATUS_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {/* The little arrow that shows it's a dropdown */}
      <ChevronDown
        size={12}
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2"
      />
    </span>
  );
}
