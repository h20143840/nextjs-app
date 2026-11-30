// Small helpers for user data from the API

// The API gives email as { address, verified }; accept a plain string too.
// Returned lowercase, so comparisons ignore case.
export function emailOf(user) {
  const email = user?.email;
  return (
    typeof email === "string" ? email : (email?.address ?? "")
  ).toLowerCase();
}

// "Ms. Monique Ritchie" -> "MR" (titles like "Ms." and "Dr." are skipped)
export function initials(name = "") {
  return (
    name
      .split(" ")
      .filter((word) => /^[A-Za-z]/.test(word) && !word.endsWith("."))
      .slice(0, 2)
      .map((word) => word[0].toUpperCase())
      .join("") || "?"
  );
}
