export const FAVORITES_STORAGE_KEY = "cincai_favorite_recipes_v1";
export const FAVORITES_CHANGED_EVENT = "cincai-favorites-changed";

export function getFavoriteRecipeIds(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((id): id is number => typeof id === "number");
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export function toggleFavoriteRecipeId(recipeId: number): { ids: number[]; isFavorite: boolean } {
  const current = getFavoriteRecipeIds();
  const exists = current.includes(recipeId);
  const next = exists ? current.filter((id) => id !== recipeId) : [recipeId, ...current];
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(FAVORITES_CHANGED_EVENT, { detail: next }));
    } catch {
      // ignore storage errors
    }
  }
  return { ids: next, isFavorite: !exists };
}
