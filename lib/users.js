import { api, toList } from "@/lib/api";

// Safety limit: never loop forever if the API keeps saying "more pages"
const MAX_PAGES = 20;

// GET /users is paginated ({ data, meta: { has_more_pages } }, 50 per page),
// unlike the other lists. This fetches every page and returns one array.
export async function fetchAllUsers() {
  const all = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const json = await api.get(`/users?page=${page}`);
    all.push(...toList(json));
    if (!json?.meta?.has_more_pages) break;
  }
  return all;
}
