export const COOKED_HISTORY_KEY = "cincai_cooked_history_v1";
export const COOKED_HISTORY_EVENT = "cincai-cooked-history-changed";

export interface CookedDishRecord {
  id: number;
  name: string;
  cuisineLabel: string;
  cookedAt: number;
  count: number;
}

export function getCookedHistory(): CookedDishRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(COOKED_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // ignore storage errors
  }
  return [];
}

export function recordCookedDish(dish: {
  id: number;
  name: string;
  cuisineLabel: string;
}): CookedDishRecord[] {
  const current = getCookedHistory();
  const existing = current.find((item) => item.id === dish.id);
  const nextRecord: CookedDishRecord = {
    id: dish.id,
    name: dish.name,
    cuisineLabel: dish.cuisineLabel,
    cookedAt: Date.now(),
    count: existing ? existing.count + 1 : 1,
  };
  const next = [nextRecord, ...current.filter((item) => item.id !== dish.id)].slice(0, 50);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(COOKED_HISTORY_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(COOKED_HISTORY_EVENT, { detail: next }));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}
