import type { MemoCaptureHints } from "@/lib/dietary/registration-hint";

const PREFIX = "capture-hint:";

export function loadPersistedCaptureHints(
  guestId: string,
): MemoCaptureHints | null {
  if (typeof sessionStorage === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(`${PREFIX}${guestId}`);
    if (!raw) return null;
    return JSON.parse(raw) as MemoCaptureHints;
  } catch {
    return null;
  }
}

export function savePersistedCaptureHints(
  guestId: string,
  hints: MemoCaptureHints | null,
): void {
  if (typeof sessionStorage === "undefined") return;
  const key = `${PREFIX}${guestId}`;
  if (!hints || (!hints.allergy && !hints.dietary)) {
    sessionStorage.removeItem(key);
    return;
  }
  sessionStorage.setItem(key, JSON.stringify(hints));
}

export function clearPersistedCaptureHints(guestId: string): void {
  if (typeof sessionStorage === "undefined") return;
  sessionStorage.removeItem(`${PREFIX}${guestId}`);
}