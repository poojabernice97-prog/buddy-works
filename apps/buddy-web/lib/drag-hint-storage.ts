const DRAG_HINT_DISMISSED_KEY = "buddy-web-drag-hint-dismissed-v1";
const DRAG_HINT_DRAGGED_KEY = "buddy-web-drag-hint-dragged-v1";

export function loadDragHintDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(DRAG_HINT_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveDragHintDismissed(): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(DRAG_HINT_DISMISSED_KEY, "1");
}

export function loadUserHasDraggedBot(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(DRAG_HINT_DRAGGED_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveUserHasDraggedBot(): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(DRAG_HINT_DRAGGED_KEY, "1");
}