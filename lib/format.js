export function formatDate(dateString) {
  if (!dateString) return "";
  const [year, month, day] = dateString.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Today as "YYYY-MM-DD" in the user's own time zone
export function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

// Overdue = has a due date, isn't done, and the date is before today
export function isOverdue(task) {
  return (
    Boolean(task.due_date) &&
    task.status !== "done" &&
    task.due_date.slice(0, 10) < todayString()
  );
}
