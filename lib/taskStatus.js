export const STATUS_OPTIONS = [
  { value: "todo", label: "To do" },
  { value: "in_progress", label: "In progress" },
  { value: "done", label: "Done" },
];

export function statusLabel(value) {
  return (
    STATUS_OPTIONS.find((option) => option.value === value)?.label ?? value
  );
}
