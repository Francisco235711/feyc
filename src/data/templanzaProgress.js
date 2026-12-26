export const TEMPLANZA_VIRTUD_ID = 4; // "Isla de la Templanza" en src/data/virtudes.js
export const TEMPLANZA_PROGRESS_KEY = "templanza-progreso";
export const VIRTUDES_KEY = "virtudes-completadas";
export const TEMPLANZA_LEVEL_IDS = [1, 2, 3];

function safeParseArray(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getTemplanzaCompletedLevels(
  storage = typeof localStorage !== "undefined" ? localStorage : null
) {
  if (!storage) return [];
  try {
    const raw = storage.getItem(TEMPLANZA_PROGRESS_KEY);
    const parsed = safeParseArray(raw);
    const valid = parsed.filter(
      (id) => typeof id === "number" && TEMPLANZA_LEVEL_IDS.includes(id)
    );
    return Array.from(new Set(valid)).sort((a, b) => a - b);
  } catch {
    return [];
  }
}

export function markTemplanzaLevelCompleted(
  levelId,
  storage = typeof localStorage !== "undefined" ? localStorage : null
) {
  if (!TEMPLANZA_LEVEL_IDS.includes(levelId) || !storage) {
    return { completed: [], islaCompletada: false };
  }

  const completed = getTemplanzaCompletedLevels(storage);
  if (!completed.includes(levelId)) {
    completed.push(levelId);
    completed.sort((a, b) => a - b);
    storage.setItem(TEMPLANZA_PROGRESS_KEY, JSON.stringify(completed));
  }

  const islaCompletada = TEMPLANZA_LEVEL_IDS.every((id) => completed.includes(id));

  if (islaCompletada) {
    const virtudes = Array.from(
      new Set(
        safeParseArray(storage.getItem(VIRTUDES_KEY)).filter(
          (id) => typeof id === "number"
        )
      )
    );
    if (!virtudes.includes(TEMPLANZA_VIRTUD_ID)) {
      virtudes.push(TEMPLANZA_VIRTUD_ID);
      storage.setItem(VIRTUDES_KEY, JSON.stringify(virtudes));
    }
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("storage"));
  }

  return { completed, islaCompletada };
}
