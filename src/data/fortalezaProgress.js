export const FORTALEZA_VIRTUD_ID = 1; // "Isla de la Fortaleza" en src/data/virtudes.js
export const FORTALEZA_PROGRESS_KEY = "fortaleza-progreso";
export const VIRTUDES_KEY = "virtudes-completadas";
export const FORTALEZA_LEVEL_IDS = [1, 2, 3];

function safeParseArray(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getFortalezaCompletedLevels(
  storage = typeof localStorage !== "undefined" ? localStorage : null
) {
  if (!storage) return [];
  try {
    const raw = storage.getItem(FORTALEZA_PROGRESS_KEY);
    const parsed = safeParseArray(raw);
    const valid = parsed.filter(
      (id) => typeof id === "number" && FORTALEZA_LEVEL_IDS.includes(id)
    );
    return Array.from(new Set(valid)).sort((a, b) => a - b);
  } catch {
    return [];
  }
}

export function markFortalezaLevelCompleted(
  levelId,
  storage = typeof localStorage !== "undefined" ? localStorage : null
) {
  if (!FORTALEZA_LEVEL_IDS.includes(levelId) || !storage) {
    return { completed: [], islaCompletada: false };
  }

  const completed = getFortalezaCompletedLevels(storage);
  if (!completed.includes(levelId)) {
    completed.push(levelId);
    completed.sort((a, b) => a - b);
    storage.setItem(FORTALEZA_PROGRESS_KEY, JSON.stringify(completed));
  }

  const islaCompletada = FORTALEZA_LEVEL_IDS.every((id) => completed.includes(id));

  if (islaCompletada) {
    const virtudes = Array.from(
      new Set(
        safeParseArray(storage.getItem(VIRTUDES_KEY)).filter(
          (id) => typeof id === "number"
        )
      )
    );
    if (!virtudes.includes(FORTALEZA_VIRTUD_ID)) {
      virtudes.push(FORTALEZA_VIRTUD_ID);
      storage.setItem(VIRTUDES_KEY, JSON.stringify(virtudes));
    }
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("storage"));
  }

  return { completed, islaCompletada };
}
