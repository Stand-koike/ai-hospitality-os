"use client";

import { useEffect, useMemo, useState } from "react";
import { memoCaptureHints } from "@/lib/dietary/registration-hint";
import type { MemoCaptureHints } from "@/lib/dietary/registration-hint";
import {
  clearPersistedCaptureHints,
  loadPersistedCaptureHints,
  savePersistedCaptureHints,
} from "@/lib/capture/hint-persistence";

export function useLiveCaptureHints(guestId: string, draftText: string) {
  const [persisted, setPersisted] = useState<MemoCaptureHints | null>(null);

  useEffect(() => {
    setPersisted(loadPersistedCaptureHints(guestId));
  }, [guestId]);

  const live = useMemo(() => {
    const t = draftText.trim();
    if (t.length < 2) return null;
    const h = memoCaptureHints(t);
    if (!h.allergy && !h.dietary) return null;
    return h;
  }, [draftText]);

  const active = live ?? persisted;

  useEffect(() => {
    if (live) savePersistedCaptureHints(guestId, live);
  }, [guestId, live]);

  function clear() {
    clearPersistedCaptureHints(guestId);
    setPersisted(null);
  }

  function absorbServerHints(hints: MemoCaptureHints | null | undefined) {
    if (hints?.allergy || hints?.dietary) {
      savePersistedCaptureHints(guestId, hints);
      setPersisted(hints);
    }
  }

  return { hints: active, clear, absorbServerHints };
}