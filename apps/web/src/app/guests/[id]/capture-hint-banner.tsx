"use client";

import Link from "next/link";
import type { AllergyRegistrationHint } from "@/lib/allergies/registration-hint";
import type { DietaryRegistrationHint } from "@/lib/dietary/registration-hint";

type Props = {
  guestId: string;
  allergy: AllergyRegistrationHint | null;
  dietary: DietaryRegistrationHint | null;
};

export function CaptureHintBanner({ guestId, allergy, dietary }: Props) {
  if (!allergy && !dietary) return null;
  return (
    <div className="mt-2 space-y-2">
      {allergy && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          <span>{allergy.message}</span>
          <Link
            href={`/guests/${guestId}?${new URLSearchParams({
              ...(allergy.guessedCode ? { allergen: allergy.guessedCode } : {}),
              severity: allergy.guessedSeverity ?? "unknown",
            }).toString()}#guest-allergies`}
            className="min-h-11 inline-flex items-center rounded-lg bg-amber-800 px-3 py-2 text-xs font-medium text-white touch-manipulation"
          >
            アレルギー欄を開く
          </Link>
        </div>
      )}
      {dietary && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-950">
          <span>{dietary.message}</span>
          <Link
            href={`/guests/${guestId}?${new URLSearchParams({
              ...(dietary.guessedCode
                ? { dietary: dietary.guessedCode }
                : {}),
            }).toString()}#guest-dietary`}
            className="min-h-11 inline-flex items-center rounded-lg bg-emerald-800 px-3 py-2 text-xs font-medium text-white touch-manipulation"
          >
            食事の制限を開く
          </Link>
        </div>
      )}
    </div>
  );
}