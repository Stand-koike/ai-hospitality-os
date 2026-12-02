"use client";

import { Suspense } from "react";
import { ResolutionUndoToast } from "./resolution-undo-toast";

export function ResolutionClientShell() {
  return (
    <Suspense fallback={null}>
      <ResolutionUndoToast />
    </Suspense>
  );
}