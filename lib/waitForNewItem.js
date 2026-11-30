// Pause for a moment without freezing the page
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// After a create, the API answers 202 Accepted (it saves in the background)
// and doesn't return the new item. This fetches the list until an item that
// wasn't there before (not in knownIds) and matches isMatch() appears.
//
// Returns the new item, or null if it hasn't appeared after `tries` attempts.
//   const task = await waitForNewItem({
//     fetchList: async () => toList(await api.get("/tasks")),
//     knownIds: new Set(tasks.map((t) => t.id)),
//     isMatch: (t) => t.name === values.name,
//     isAlive: () => aliveRef.current, // stop if the user leaves the page
//   });
export async function waitForNewItem({
  fetchList,
  knownIds,
  isMatch,
  tries = 6,
  delay = 1000,
  isAlive = () => true,
}) {
  for (let attempt = 0; attempt < tries && isAlive(); attempt++) {
    if (attempt > 0) await wait(delay);
    try {
      const list = await fetchList();
      const found = list.find(
        (item) => !knownIds.has(item.id) && isMatch(item),
      );
      if (found) return found;
    } catch {
      // Network hiccup: try again next round
    }
  }
  return null;
}
