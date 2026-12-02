"use client";

import { Suspense } from "react";
import { GuestUndoToast } from "./guest-undo-toast";

export function GuestClientShell() {
  return (
    <Suspense fallback={null}>
      <GuestUndoToast />
    </Suspense>
  );
}